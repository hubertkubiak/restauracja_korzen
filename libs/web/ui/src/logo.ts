import { Component, input } from '@angular/core';

/** Korzeń mark (sprout with roots) + wordmark. */
@Component({
  selector: 'k-logo',
  template: `<svg viewBox="0 0 48 48" width="36" height="36" aria-hidden="true" focusable="false">
      <path
        d="M24 30V15m0 0c0-5 4-8 9-8 0 5-4 8-9 8Zm0 3c0-4-3-6-7-6 0 4 3 6 7 6Z"
        [attr.stroke]="color()"
        stroke-width="2.6"
        fill="none"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <path
        d="M24 30c-3 2.5-6 3-9 3m9-3c3 2.5 6 3 9 3m-9-3v9"
        stroke="#C4623A"
        stroke-width="2.6"
        fill="none"
        stroke-linecap="round"
      />
    </svg>
    <span class="word" [style.color]="color()">Korzeń</span>`,
  host: { style: 'display:inline-flex;align-items:center;gap:8px' },
  styles: `
    .word {
      font-family: var(--font-serif);
      font-size: 1.6rem;
      font-weight: 600;
      letter-spacing: -0.01em;
      line-height: 1;
    }
  `,
})
export class Logo {
  readonly color = input('#1F3B2D');
}
