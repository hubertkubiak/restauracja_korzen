import { Pipe, type PipeTransform } from '@angular/core';
import { formatMoney } from '@korzen/money';

/** Formats integer grosze as PLN for the current UI language. */
@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(value: number | null | undefined, lang: string = 'pl'): string {
    if (value === null || value === undefined) return '';
    return formatMoney(value, lang === 'en' ? 'en' : 'pl');
  }
}
