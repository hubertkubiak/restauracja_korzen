import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Logo } from '@korzen/ui';
import { toApiError } from '../core/api';
import { Seo } from '../core/seo';
import { PanelAuth } from './auth';

@Component({
  selector: 'k-panel-login',
  imports: [FormsModule, RouterLink, Logo],
  template: `
    <main class="wrap" id="main">
      <form class="card box" (ngSubmit)="submit()">
        <k-logo />
        <h1>Panel obsługi</h1>
        <div class="field">
          <label for="email">E-mail</label>
          <input
            id="email"
            name="email"
            type="email"
            autocomplete="username"
            [(ngModel)]="email"
            required
          />
        </div>
        <div class="field">
          <label for="password">Hasło</label>
          <input
            id="password"
            name="password"
            type="password"
            autocomplete="current-password"
            [(ngModel)]="password"
            required
          />
        </div>
        @if (error()) {
          <p class="alert alert--error" role="alert">{{ error() }}</p>
        }
        <button class="btn btn--block btn--lg" type="submit" [disabled]="busy()">Zaloguj</button>
        <p class="muted small">
          Konta demo i hasło znajdziesz na stronie <a routerLink="/demo">Jak przetestować</a>.
        </p>
      </form>
    </main>
  `,
  styles: `
    .wrap {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      background: var(--c-green);
    }
    .box {
      width: 100%;
      max-width: 400px;
    }
    h1 {
      margin-top: 16px;
      font-size: 1.6rem;
    }
    .small {
      font-size: 0.85rem;
      margin-top: 12px;
    }
  `,
})
export class PanelLogin {
  private readonly auth = inject(PanelAuth);
  private readonly router = inject(Router);
  protected email = '';
  protected password = '';
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    inject(Seo).set({ title: 'Panel — logowanie', noindex: true });
  }

  protected async submit(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      const me = await this.auth.login(this.email.trim(), this.password);
      await this.router.navigateByUrl(this.auth.homeFor(me.role));
    } catch (err) {
      this.error.set(toApiError(err).message);
    } finally {
      this.busy.set(false);
    }
  }
}
