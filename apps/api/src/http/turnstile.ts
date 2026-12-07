import { ErrorCode } from '@korzen/contracts';
import { AppError } from './errors';

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
/** Cloudflare's documented always-pass test secret. */
const TEST_SECRET = '1x0000000000000000000000000000000AA';

/**
 * Verifies a Turnstile token. Disabled when no secret is configured; with the official test
 * secret it passes without a network call (CI/E2E).
 */
export async function verifyTurnstile(
  secret: string,
  token: string | undefined,
  ip?: string,
): Promise<void> {
  if (!secret || secret === TEST_SECRET) return;
  if (!token)
    throw new AppError(400, ErrorCode.TURNSTILE_FAILED, 'Weryfikacja antyspamowa nie powiodła się');
  const body = new URLSearchParams({ secret, response: token, ...(ip ? { remoteip: ip } : {}) });
  const res = await fetch(VERIFY_URL, { method: 'POST', body });
  const data = (await res.json()) as { success?: boolean };
  if (!data.success)
    throw new AppError(400, ErrorCode.TURNSTILE_FAILED, 'Weryfikacja antyspamowa nie powiodła się');
}
