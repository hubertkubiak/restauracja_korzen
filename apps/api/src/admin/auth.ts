import argon2 from 'argon2';
import { timingSafeEqual } from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import { ErrorCode, LoginRequestSchema, type StaffMe, type StaffRole } from '@korzen/contracts';
import type { AppContext } from '../context';
import { AppError, forbidden, unauthorized } from '../http/errors';
import type { Limiters } from '../http/rate-limit';
import { randomId } from '../lib/random';
import { pid } from '../http/params';

export const SESSION_COOKIE = 'korzen_session';
const SESSION_TTL_MS = 12 * 3600_000;
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, { type: argon2.argon2id });
}

let dummy: Promise<string> | null = null;
const dummyHash = () => (dummy ??= hashPassword('not-a-real-password'));

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

function cookieOptions(ctx: AppContext) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: ctx.config.isProd,
    path: '/',
    maxAge: SESSION_TTL_MS,
  };
}

/** Loads the staff session from the cookie and enforces CSRF on mutations. */
export function requireStaff(ctx: AppContext): RequestHandler {
  return async (req, _res, next) => {
    const id: unknown = req.cookies?.[SESSION_COOKIE];
    if (typeof id !== 'string' || id.length < 20) return next(unauthorized());
    const session = await ctx.db.session.findUnique({ where: { id }, include: { user: true } });
    if (!session || session.expiresAt <= ctx.clock() || !session.user.active)
      return next(unauthorized());
    if (!SAFE_METHODS.has(req.method)) {
      const token = req.get('x-csrf-token') ?? '';
      if (!safeEqual(token, session.csrfToken)) {
        return next(new AppError(403, ErrorCode.CSRF_INVALID, 'Invalid CSRF token'));
      }
    }
    req.staff = {
      id: session.user.id,
      email: session.user.email,
      role: session.user.role,
      sessionId: session.id,
      csrfToken: session.csrfToken,
    };
    next();
  };
}

/** Authorization is enforced here, in the API — the UI only hides controls. */
export function requireRole(...roles: StaffRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.staff) return next(unauthorized());
    if (req.staff.role !== 'owner' && !roles.includes(req.staff.role))
      return next(forbidden('Brak uprawnień'));
    next();
  };
}

function me(ctx: AppContext, s: NonNullable<Express.Request['staff']>): StaffMe {
  return {
    id: s.id,
    email: s.email,
    role: s.role,
    demo: ctx.config.DEMO_MODE,
    csrfToken: s.csrfToken,
  };
}

export function authRouter(ctx: AppContext, limiters: Limiters): Router {
  const r = Router();

  r.post('/admin/auth/login', limiters.login, async (req, res) => {
    const { email, password } = LoginRequestSchema.parse(req.body);
    const user = await ctx.db.staffUser.findUnique({ where: { email: email.toLowerCase() } });
    // Always run a hash verification to keep timing similar for unknown users.
    const ok = user
      ? await argon2.verify(user.passwordHash, password).catch(() => false)
      : await argon2.verify(await dummyHash(), password).then(() => false);
    if (!user || !ok || !user.active)
      throw new AppError(401, ErrorCode.UNAUTHORIZED, 'Nieprawidłowy e-mail lub hasło');

    // Session fixation protection: always a fresh id; drop the previous session if any.
    const previous: unknown = req.cookies?.[SESSION_COOKIE];
    if (typeof previous === 'string') await ctx.db.session.deleteMany({ where: { id: previous } });
    const session = await ctx.db.session.create({
      data: {
        id: randomId(24),
        userId: user.id,
        csrfToken: randomId(24),
        expiresAt: new Date(ctx.clock().getTime() + SESSION_TTL_MS),
      },
    });
    res.cookie(SESSION_COOKIE, session.id, cookieOptions(ctx));
    res.json(
      me(ctx, {
        id: user.id,
        email: user.email,
        role: user.role,
        sessionId: session.id,
        csrfToken: session.csrfToken,
      }),
    );
  });

  r.post('/admin/auth/logout', requireStaff(ctx), async (req, res) => {
    await ctx.db.session.deleteMany({ where: { id: req.staff!.sessionId } });
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  r.get('/admin/auth/me', requireStaff(ctx), (req, res) => {
    res.set('Cache-Control', 'no-store').json(me(ctx, req.staff!));
  });

  r.get('/admin/users', requireStaff(ctx), requireRole('owner'), async (_req, res) => {
    const users = await ctx.db.staffUser.findMany({
      orderBy: { email: 'asc' },
      select: { id: true, email: true, role: true, active: true, createdAt: true },
    });
    res.json(users);
  });

  /** Owner-only user management — blocked entirely in demo mode (spec §3). */
  const demoGuard: RequestHandler = (_req, _res, next) =>
    ctx.config.DEMO_MODE
      ? next(new AppError(403, ErrorCode.DEMO_RESTRICTED, 'W trybie demo nie można zmieniać kont'))
      : next();

  r.post(
    '/admin/users/:id/password',
    requireStaff(ctx),
    requireRole('owner'),
    demoGuard,
    async (req, res) => {
      const password = String((req.body as { password?: unknown }).password ?? '');
      if (password.length < 12)
        throw new AppError(400, ErrorCode.VALIDATION_ERROR, 'Hasło musi mieć min. 12 znaków');
      await ctx.db.staffUser.update({
        where: { id: pid(req) },
        data: { passwordHash: await hashPassword(password) },
      });
      await ctx.db.session.deleteMany({ where: { userId: pid(req) } });
      res.json({ ok: true });
    },
  );

  r.delete(
    '/admin/users/:id',
    requireStaff(ctx),
    requireRole('owner'),
    demoGuard,
    async (req, res) => {
      await ctx.db.staffUser.update({ where: { id: pid(req) }, data: { active: false } });
      await ctx.db.session.deleteMany({ where: { userId: pid(req) } });
      res.json({ ok: true });
    },
  );

  return r;
}

export const DEMO_STAFF: { email: string; role: StaffRole }[] = [
  { email: 'wlasciciel@demo.korzen.test', role: 'owner' },
  { email: 'manager@demo.korzen.test', role: 'manager' },
  { email: 'kuchnia@demo.korzen.test', role: 'kitchen' },
  { email: 'sala@demo.korzen.test', role: 'floor' },
];

/** Creates demo staff accounts (idempotent). */
export async function ensureDemoStaff(ctx: AppContext): Promise<void> {
  if (!ctx.config.DEMO_STAFF_PASSWORD) return;
  const hash = await hashPassword(ctx.config.DEMO_STAFF_PASSWORD);
  for (const s of DEMO_STAFF) {
    await ctx.db.staffUser.upsert({
      where: { email: s.email },
      create: { email: s.email, role: s.role, passwordHash: hash },
      update: {},
    });
  }
}
