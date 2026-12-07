import { Component } from '@angular/core';

/** Hand-made SVG still life for the dark hero (no stock photos of people, ~2 kB). */
@Component({
  selector: 'k-hero-art',
  template: `<svg
    viewBox="0 0 600 560"
    role="img"
    aria-label="Ilustracja: miska sezonowych warzyw, bochenek na zakwasie i słoik kiszonek"
  >
    <defs>
      <radialGradient id="glow" cx="50%" cy="45%" r="55%">
        <stop offset="0" stop-color="#3C6B4F" stop-opacity=".9" />
        <stop offset="1" stop-color="#1F3B2D" stop-opacity="0" />
      </radialGradient>
    </defs>
    <circle cx="300" cy="270" r="270" fill="url(#glow)" />
    <circle cx="455" cy="120" r="78" fill="#C4623A" />
    <circle
      cx="455"
      cy="120"
      r="104"
      fill="none"
      stroke="#E8956B"
      stroke-opacity=".35"
      stroke-width="2"
      stroke-dasharray="4 10"
    />
    <ellipse cx="290" cy="440" rx="230" ry="34" fill="#0f2219" opacity=".55" />
    <path d="M90 330h400c0 100-88 140-200 140S90 430 90 330Z" fill="#F6F1E7" />
    <path d="M90 330h400" stroke="#E7DCC6" stroke-width="12" stroke-linecap="round" />
    <circle cx="200" cy="312" r="50" fill="#C4623A" />
    <circle cx="300" cy="296" r="58" fill="#8DB38B" />
    <circle cx="398" cy="312" r="46" fill="#E19A6B" />
    <path d="M262 272c22-70 80-104 138-92-12 58-70 92-138 92Z" fill="#A3B565" />
    <path d="M330 262c-12-58-58-92-116-92 0 58 46 92 116 92Z" fill="#5E8C6A" />
    <path d="M300 268V196" stroke="#2C5340" stroke-width="5" stroke-linecap="round" />
    <circle cx="224" cy="326" r="7" fill="#F6F1E7" />
    <circle cx="244" cy="312" r="5" fill="#F6F1E7" />
    <circle cx="372" cy="326" r="7" fill="#1F3B2D" />
    <g transform="translate(470 250) rotate(6)">
      <rect width="88" height="132" rx="18" fill="#F6F1E7" />
      <rect width="88" height="28" rx="10" fill="#C4623A" />
      <path
        d="M14 58h60M14 80h60M14 102h42"
        stroke="#5E8C6A"
        stroke-width="9"
        stroke-linecap="round"
      />
    </g>
    <g transform="translate(40 230) rotate(-8)">
      <ellipse cx="70" cy="40" rx="78" ry="52" fill="#B88A55" />
      <path
        d="M24 30c24-16 70-16 94 0M36 56c22-13 44-13 66 0"
        stroke="#6B4E2E"
        stroke-width="7"
        fill="none"
        stroke-linecap="round"
      />
    </g>
  </svg>`,
  host: { style: 'display:block' },
  styles: `
    svg {
      width: 100%;
      height: auto;
      display: block;
    }
  `,
})
export class HeroArt {}
