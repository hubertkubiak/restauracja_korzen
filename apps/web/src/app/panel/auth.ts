import { Injectable, inject, signal } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import type { StaffMe, StaffRole } from '@korzen/contracts';
import { Api } from '../core/api';

@Injectable({ providedIn: 'root' })
export class PanelAuth {
  private readonly api = inject(Api);
  readonly me = signal<StaffMe | null>(null);
  private checked = false;

  async load(): Promise<StaffMe | null> {
    if (this.checked) return this.me();
    try {
      this.set(await this.api.me());
    } catch {
      this.me.set(null);
    }
    this.checked = true;
    return this.me();
  }

  async login(email: string, password: string): Promise<StaffMe> {
    const me = await this.api.login(email, password);
    this.set(me);
    this.checked = true;
    return me;
  }

  async logout(): Promise<void> {
    await this.api.logout().catch(() => undefined);
    this.me.set(null);
    this.api.setCsrf('');
  }

  can(...roles: StaffRole[]): boolean {
    const role = this.me()?.role;
    return !!role && (role === 'owner' || roles.includes(role));
  }

  homeFor(role: StaffRole): string {
    return role === 'floor' ? '/panel/rezerwacje' : '/panel/kuchnia';
  }

  private set(me: StaffMe) {
    this.me.set(me);
    this.api.setCsrf(me.csrfToken);
  }
}

export const staffGuard: CanActivateFn = async () => {
  const auth = inject(PanelAuth);
  const me = await auth.load();
  return me ? true : inject(Router).parseUrl('/panel/logowanie');
};

export const roleGuard =
  (...roles: StaffRole[]): CanActivateFn =>
  () => {
    const auth = inject(PanelAuth);
    return auth.can(...roles) ? true : inject(Router).parseUrl(auth.homeFor(auth.me()!.role));
  };
