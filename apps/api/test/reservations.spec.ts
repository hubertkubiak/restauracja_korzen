import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, resetDb } from './helpers';
import { autoConfirmReservations, sendReservationReminders } from '../src/reservations/service';

const { http, ctx, clock } = createTestApp();
afterAll(() => ctx.db.$disconnect());
beforeEach(async () => {
  await resetDb(ctx);
  clock.set('2026-12-07T12:00:00Z');
});

const guest = {
  name: 'Jan Gość',
  phone: '+48 600 200 300',
  email: 'jan@example.com',
  consents: { terms: true },
};
const book = (startsAt: string, guests: number) =>
  http()
    .post('/api/v1/reservations')
    .send({ ...guest, startsAt, guests });

describe('reservations', () => {
  it('lists slots 12:00–20:30 for a Tuesday', async () => {
    const res = await http().get('/api/v1/reservations/availability?date=2026-12-08&guests=2');
    expect(res.status).toBe(200);
    expect(res.body.slots[0].at).toBe('2026-12-08T11:00:00.000Z');
    expect(res.body.slots.at(-1).at).toBe('2026-12-08T19:30:00.000Z');
  });

  it('rejects dates beyond 30 days and party > 8', async () => {
    expect(
      (await http().get('/api/v1/reservations/availability?date=2027-02-01&guests=2')).status,
    ).toBe(400);
    expect(
      (await http().get('/api/v1/reservations/availability?date=2026-12-08&guests=9')).status,
    ).toBe(400);
  });

  it('E2E-7: books, shows token info and cancels', async () => {
    const res = await book('2026-12-08T17:00:00.000Z', 4);
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('pending');
    const r = await ctx.db.reservation.findFirstOrThrow();
    expect(r.cancelToken.length).toBeGreaterThanOrEqual(16);
    expect(
      (await http().get(`/api/v1/reservations/by-token/${r.cancelToken}`)).body.cancellable,
    ).toBe(true);
    const cancel = await http().post('/api/v1/reservations/cancel').send({ token: r.cancelToken });
    expect(cancel.body.status).toBe('cancelled');
    expect(
      (await http().post('/api/v1/reservations/cancel').send({ token: r.cancelToken })).status,
    ).toBe(409);
    expect(await ctx.db.demoOutbox.count({ where: { to: 'jan@example.com' } })).toBe(2);
  });

  it('enforces 16 guests per slot and hides full slots', async () => {
    await book('2026-12-08T17:00:00.000Z', 8);
    await book('2026-12-08T17:00:00.000Z', 8);
    expect((await book('2026-12-08T17:00:00.000Z', 1)).status).toBe(409);
    const av = await http().get('/api/v1/reservations/availability?date=2026-12-08&guests=1');
    expect(
      av.body.slots.find((s: { at: string }) => s.at === '2026-12-08T17:00:00.000Z').available,
    ).toBe(false);
  });

  it('rejects times that are not slots', async () => {
    expect((await book('2026-12-08T17:05:00.000Z', 2)).status).toBe(409);
    expect((await book('2026-12-08T21:00:00.000Z', 2)).status).toBe(409); // 22:00 local, after last slot
  });

  it('auto-confirms in demo after 30 s and sends reminders 24 h before', async () => {
    await book('2026-12-09T17:00:00.000Z', 2);
    clock.advance(31_000);
    expect(await autoConfirmReservations(ctx)).toBe(1);
    clock.set('2026-12-08T17:30:00Z');
    expect(await sendReservationReminders(ctx)).toBe(1);
    expect(await sendReservationReminders(ctx)).toBe(0);
  });
});

describe('event inquiries', () => {
  it('stores the inquiry and notifies the manager', async () => {
    const res = await http().post('/api/v1/event-inquiries').send({
      kind: 'company',
      date: '2027-01-20',
      guests: 30,
      budget: 600000,
      message: 'Kolacja firmowa dla zespołu, poproszę o menu degustacyjne.',
      name: 'Ewa Firma',
      email: 'ewa@example.com',
      phone: '+48 600 300 400',
    });
    expect(res.status).toBe(201);
    expect(await ctx.db.eventInquiry.count()).toBe(1);
    expect(await ctx.db.demoOutbox.count({ where: { to: 'manager@demo.korzen.test' } })).toBe(1);
  });
});
