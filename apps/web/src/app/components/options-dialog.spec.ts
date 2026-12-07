import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { TestBed } from '@angular/core/testing';
import { provideI18n } from '../core/i18n/i18n';
import type { MenuItem } from '@korzen/contracts';
import { OptionsDialog, groupError } from './options-dialog';

const bowl = {
  id: 'bowl',
  name: { pl: 'Bowl', en: 'Bowl' },
  description: { pl: 'opis', en: 'desc' },
  price: 4200,
  optionGroups: [
    {
      id: 'bialko',
      name: { pl: 'Białko', en: 'Protein' },
      type: 'single',
      required: true,
      min: 1,
      max: 1,
      options: [
        { id: 'tempeh', name: { pl: 'Tempeh', en: 'Tempeh' }, priceDelta: 0 },
        { id: 'tofu', name: { pl: 'Tofu', en: 'Tofu' }, priceDelta: 300 },
      ],
    },
    {
      id: 'extra',
      name: { pl: 'Dodatki', en: 'Extras' },
      type: 'multiple',
      required: false,
      min: 0,
      max: 2,
      options: [
        { id: 'a', name: { pl: 'A', en: 'A' }, priceDelta: 100 },
        { id: 'b', name: { pl: 'B', en: 'B' }, priceDelta: 200 },
        { id: 'c', name: { pl: 'C', en: 'C' }, priceDelta: 400 },
      ],
    },
  ],
} as unknown as MenuItem;

describe('groupError', () => {
  it('validates required and max like the API', () => {
    expect(groupError(bowl.optionGroups[0]!, [])).toBe('required');
    expect(groupError(bowl.optionGroups[0]!, ['tempeh'])).toBeNull();
    expect(groupError(bowl.optionGroups[1]!, ['a', 'b', 'c'])).toBe('max');
  });
});

describe('OptionsDialog', () => {
  let closed: unknown;
  beforeEach(() => {
    closed = undefined;
    TestBed.configureTestingModule({
      providers: [
        provideI18n(),
        { provide: DIALOG_DATA, useValue: { item: bowl } },
        { provide: DialogRef, useValue: { close: (v: unknown) => (closed = v) } },
      ],
    });
  });

  it('preselects the first option of a required single group and prices extras', () => {
    const f = TestBed.createComponent(OptionsDialog);
    f.detectChanges();
    const inputs = f.nativeElement.querySelectorAll(
      'input[type=radio], input[type=checkbox]',
    ) as NodeListOf<HTMLInputElement>;
    expect(inputs[0]!.checked).toBe(true);
    inputs[1]!.click(); // tofu +3 zł
    inputs[2]!.click(); // extra A +1 zł
    f.detectChanges();
    (f.nativeElement.querySelector('footer .btn') as HTMLButtonElement).click();
    expect(closed).toMatchObject({
      menuItemId: 'bowl',
      unitPrice: 4600,
      quantity: 1,
      options: [
        { groupId: 'bialko', optionIds: ['tofu'] },
        { groupId: 'extra', optionIds: ['a'] },
      ],
    });
  });

  it('blocks adding when more than max options are chosen', () => {
    const f = TestBed.createComponent(OptionsDialog);
    f.detectChanges();
    const boxes = f.nativeElement.querySelectorAll(
      'input[type=checkbox]',
    ) as NodeListOf<HTMLInputElement>;
    boxes.forEach((b) => b.click());
    f.detectChanges();
    (f.nativeElement.querySelector('footer .btn') as HTMLButtonElement).click();
    f.detectChanges();
    expect(closed).toBeUndefined();
    expect(f.nativeElement.querySelector('[role=alert]')).not.toBeNull();
  });
});
