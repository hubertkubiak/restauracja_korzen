import { Component, computed, input } from '@angular/core';

const PALETTES = [
  ['#1F3B2D', '#3C6B4F', '#C4623A'],
  ['#C4623A', '#E19A6B', '#1F3B2D'],
  ['#6B4E2E', '#B88A55', '#F6F1E7'],
  ['#2C5340', '#8DB38B', '#F6F1E7'],
  ['#7A2E3A', '#C9707E', '#F6F1E7'],
  ['#3D4A2A', '#A3B565', '#F6F1E7'],
];

function hash(s: string): number {
  let h = 0;
  for (const ch of s) h = (Math.imul(31, h) + ch.charCodeAt(0)) | 0;
  return Math.abs(h);
}

/**
 * Generated placeholder "photo" for a dish: a warm gradient with organic shapes (spec §1.1 allows
 * generated gradients instead of stock photos). Decorative — the dish name is in the card text.
 */
@Component({
  selector: 'k-dish-art',
  template: `<svg
    viewBox="0 0 400 260"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
    focusable="false"
  >
    <defs>
      <linearGradient [attr.id]="gid()" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" [attr.stop-color]="palette()[0]" />
        <stop offset="1" [attr.stop-color]="palette()[1]" />
      </linearGradient>
    </defs>
    <rect width="400" height="260" [attr.fill]="'url(#' + gid() + ')'" />
    <circle [attr.cx]="cx()" cy="150" r="92" [attr.fill]="palette()[2]" opacity="0.18" />
    <circle
      [attr.cx]="cx()"
      cy="150"
      r="62"
      fill="none"
      [attr.stroke]="palette()[2]"
      stroke-width="3"
      opacity="0.5"
    />
    <path [attr.d]="leaf()" [attr.fill]="palette()[2]" opacity="0.35" />
    <text
      x="24"
      y="236"
      font-family="Fraunces Variable, Georgia, serif"
      font-size="30"
      [attr.fill]="palette()[2]"
      opacity="0.9"
    >
      {{ initials() }}
    </text>
  </svg>`,
  host: { style: 'display:block;line-height:0;overflow:hidden' },
  styles: `
    svg {
      width: 100%;
      height: 100%;
      display: block;
    }
  `,
})
export class DishArt {
  readonly name = input.required<string>();
  private readonly h = computed(() => hash(this.name()));
  protected readonly palette = computed(() => PALETTES[this.h() % PALETTES.length]!);
  protected readonly gid = computed(() => `g${this.h()}`);
  protected readonly cx = computed(() => 220 + (this.h() % 120));
  protected readonly leaf = computed(() => {
    const x = 40 + (this.h() % 140);
    return `M${x} 120c40-70 120-80 160-60-20 60-90 100-160 60Z`;
  });
  protected readonly initials = computed(() =>
    this.name()
      .replace(/[„”"()]/g, '')
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join(''),
  );
}
