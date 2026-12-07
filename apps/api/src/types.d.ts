import type { StaffRole } from '@korzen/contracts';

declare global {
  namespace Express {
    interface Request {
      /** anonymous browser session used to route demo outbox messages */
      demoSid: string;
      staff?: { id: string; email: string; role: StaffRole; sessionId: string; csrfToken: string };
    }
  }
}

export {};
