import { TestBed } from '@angular/core/testing';
import { CONSENT_KEY, ConsentBanner } from './consent-banner';

describe('ConsentBanner', () => {
  beforeEach(() => localStorage.clear());

  it('is hidden when nothing requires consent (default config)', () => {
    const f = TestBed.createComponent(ConsentBanner);
    f.detectChanges();
    expect(f.nativeElement.querySelector('.consent')).toBeNull();
  });

  it('asks for consent when required and stores the choice', () => {
    const f = TestBed.createComponent(ConsentBanner);
    f.componentRef.setInput('required', true);
    f.detectChanges();
    const buttons = f.nativeElement.querySelectorAll('button');
    expect(buttons).toHaveLength(2);
    (buttons[0] as HTMLButtonElement).click();
    f.detectChanges();
    expect(localStorage.getItem(CONSENT_KEY)).toBe('rejected');
    expect(f.nativeElement.querySelector('.consent')).toBeNull();
  });

  it('does not ask again after a decision', () => {
    localStorage.setItem(CONSENT_KEY, 'accepted');
    const f = TestBed.createComponent(ConsentBanner);
    f.componentRef.setInput('required', true);
    f.detectChanges();
    expect(f.nativeElement.querySelector('.consent')).toBeNull();
  });
});
