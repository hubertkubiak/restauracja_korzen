import { Component } from '@angular/core';

/** Hand-made SVG illustration used as the hero "photo" (no stock photos of people, ~2 kB). */
@Component({
  selector: 'k-hero-art',
  template: `<svg
    viewBox="0 0 640 520"
    role="img"
    aria-label="Ilustracja: miska z sezonowymi warzywami, bochenek chleba na zakwasie i słoik kiszonek"
  >
    <rect width="640" height="520" rx="28" fill="#1F3B2D" />
    <circle cx="470" cy="120" r="70" fill="#C4623A" opacity=".9" />
    <path d="M0 400c120-40 260-50 380-20s180 40 260 10v130H0Z" fill="#2C5340" />
    <ellipse cx="300" cy="380" rx="200" ry="40" fill="#14281e" opacity=".5" />
    <path d="M110 300h380c0 90-80 130-190 130S110 390 110 300Z" fill="#F6F1E7" />
    <path d="M110 300h380" stroke="#E7DCC6" stroke-width="10" stroke-linecap="round" />
    <circle cx="210" cy="285" r="44" fill="#C4623A" />
    <circle cx="300" cy="270" r="50" fill="#8DB38B" />
    <circle cx="390" cy="285" r="40" fill="#E19A6B" />
    <path d="M270 250c20-60 70-90 120-80-10 50-60 80-120 80Z" fill="#A3B565" />
    <path d="M330 240c-10-50-50-80-100-80 0 50 40 80 100 80Z" fill="#3C6B4F" />
    <circle cx="232" cy="300" r="6" fill="#F6F1E7" />
    <circle cx="250" cy="290" r="5" fill="#F6F1E7" />
    <circle cx="360" cy="300" r="6" fill="#1F3B2D" />
    <rect x="500" y="250" width="80" height="120" rx="16" fill="#F6F1E7" opacity=".9" />
    <rect x="500" y="250" width="80" height="26" rx="8" fill="#C4623A" />
    <path
      d="M512 300h56M512 320h56M512 340h40"
      stroke="#3C6B4F"
      stroke-width="8"
      stroke-linecap="round"
    />
    <ellipse cx="80" cy="240" rx="70" ry="48" fill="#B88A55" />
    <path
      d="M40 230c20-14 60-14 80 0M50 252c20-12 40-12 60 0"
      stroke="#6B4E2E"
      stroke-width="6"
      fill="none"
      stroke-linecap="round"
    />
  </svg>`,
  host: { style: 'display:block' },
  styles: `
    svg {
      width: 100%;
      height: auto;
      display: block;
      border-radius: 28px;
    }
  `,
})
export class HeroArt {}
