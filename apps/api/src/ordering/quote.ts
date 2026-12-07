import {
  type Locale,
  type MenuItem,
  type PricedOption,
  type QuoteIssue,
  type QuoteLine,
  type QuoteRequest,
  type QuoteResponse,
} from '@korzen/contracts';
import { formatMoney } from '@korzen/money';
import {
  type PricedLine,
  type Zone,
  calculatePricing,
  evaluatePromo,
  findZone,
  resolveOptions,
} from '@korzen/pricing';
import { isWithinWindows, localDateOf } from '@korzen/time';
import { VoucherLedgerError, assertUsable } from '@korzen/vouchers';
import type { AppContext } from '../context';
import type { ContentBundle } from '../content/content-source';
import type { PromoCode, Voucher } from '../generated/prisma/client';
import { findVoucherByCode, snapshot, voucherBalance } from '../vouchers/service';
import { acceptingState, orderingSlots } from './slots';

type Msg = { pl: string; en: string };
const M = {
  ORDERING_CLOSED_PAUSED: {
    pl: 'Chwilowo nie przyjmujemy zamówień online. Spróbuj za kilka minut.',
    en: 'We are not accepting online orders right now. Please try again in a few minutes.',
  },
  ORDERING_CLOSED: {
    pl: 'Zamówienia online są teraz zamknięte. Wybierz termin na później.',
    en: 'Online ordering is closed now. Please choose a later time.',
  },
  EMPTY_CART: { pl: 'Koszyk jest pusty.', en: 'Your cart is empty.' },
  ITEM_NOT_FOUND: {
    pl: 'Pozycja nie jest już dostępna w menu.',
    en: 'This item is no longer on the menu.',
  },
  ITEM_UNAVAILABLE: {
    pl: 'Pozycja jest chwilowo niedostępna.',
    en: 'This item is temporarily unavailable.',
  },
  ITEM_DINE_IN: {
    pl: 'Ta pozycja jest dostępna tylko na miejscu.',
    en: 'This item is available for dine-in only.',
  },
  ITEM_TIME: {
    pl: 'Ta pozycja nie jest dostępna w wybranym terminie (lunch pn–pt 12–16, brunch sob–nd).',
    en: 'Not available at the chosen time (lunch Mon–Fri 12–4 pm, brunch Sat–Sun).',
  },
  OPTIONS_INVALID: { pl: 'Wybierz wymagane opcje.', en: 'Please choose the required options.' },
  SLOT_UNAVAILABLE: {
    pl: 'Wybrany termin jest niedostępny — wybierz inny.',
    en: 'The chosen time slot is not available — please pick another.',
  },
  POSTCODE_REQUIRED: { pl: 'Podaj kod pocztowy dostawy.', en: 'Please enter your postcode.' },
  POSTCODE_INVALID: {
    pl: 'Kod pocztowy musi mieć format NN-NNN.',
    en: 'Postcode must look like NN-NNN.',
  },
  POSTCODE_OUT_OF_ZONE: {
    pl: 'Niestety nie dowozimy pod ten adres. Możesz odebrać zamówienie osobiście.',
    en: "Sorry, we don't deliver to this postcode. You can pick up your order instead.",
  },
  PROMO_INVALID: { pl: 'Nieprawidłowy kod promocyjny.', en: 'Invalid promo code.' },
  PROMO_EXPIRED: { pl: 'Kod promocyjny wygasł.', en: 'This promo code has expired.' },
  PROMO_EXHAUSTED: {
    pl: 'Limit użyć kodu został wyczerpany.',
    en: 'This promo code has been used up.',
  },
  VOUCHER_INVALID: { pl: 'Nieprawidłowy kod vouchera.', en: 'Invalid voucher code.' },
  VOUCHER_EXPIRED: { pl: 'Voucher wygasł.', en: 'This voucher has expired.' },
  VOUCHER_EMPTY: { pl: 'Saldo vouchera wynosi 0 zł.', en: 'The voucher balance is zero.' },
} satisfies Record<string, Msg>;

export interface QuoteInternals {
  bundle: ContentBundle;
  pricedLines: (PricedLine & {
    item: MenuItem;
    options: PricedOption[];
    notes: string;
    name: string;
  })[];
  zone: Zone | null;
  promo: PromoCode | null;
  promoError: string | null;
  voucher: Voucher | null;
  voucherError: string | null;
  scheduledFor: Date | null;
  isAsap: boolean;
}

export async function buildQuote(
  ctx: AppContext,
  req: QuoteRequest,
): Promise<{ response: QuoteResponse; internals: QuoteInternals }> {
  const bundle = await ctx.content.get();
  const now = ctx.clock();
  const lang: Locale = req.locale;
  const issues: QuoteIssue[] = [];
  const issue = (code: keyof typeof M | string, msg: Msg, blocking: boolean, lineIndex?: number) =>
    issues.push({
      code,
      message: msg[lang],
      blocking,
      ...(lineIndex !== undefined ? { lineIndex } : {}),
    });

  // --- schedule ---
  const accepting = await acceptingState(ctx, bundle);
  const isAsap = req.scheduledFor === 'asap';
  let scheduledFor: Date | null = null;
  let target: Date;
  const lead =
    req.type === 'pickup' ? bundle.ordering.asapPickupMin : bundle.ordering.asapDeliveryMin;
  if (isAsap) {
    target = new Date(now.getTime() + lead * 60_000);
    if (!accepting.accepting) {
      const paused = accepting.reason === 'paused';
      issue('ORDERING_CLOSED', paused ? M.ORDERING_CLOSED_PAUSED : M.ORDERING_CLOSED, true);
    }
  } else {
    scheduledFor = new Date(req.scheduledFor);
    target = scheduledFor;
    const slots = await orderingSlots(ctx, bundle, req.type);
    const all = [...slots.today, ...slots.tomorrow];
    const slot = all.find((s) => s.at === scheduledFor!.toISOString());
    if (accepting.reason === 'paused') issue('ORDERING_CLOSED', M.ORDERING_CLOSED_PAUSED, true);
    else if (!slot || !slot.available) issue('SLOT_UNAVAILABLE', M.SLOT_UNAVAILABLE, true);
  }
  const targetDate = localDateOf(target);

  // --- lines ---
  const items = new Map(bundle.menu.items.map((i) => [i.id, i]));
  const categories = new Map(bundle.menu.categories.map((c) => [c.slug, c]));
  const pricedLines: QuoteInternals['pricedLines'] = [];
  const quoteLines: QuoteLine[] = [];
  if (req.lines.length === 0) issue('EMPTY_CART', M.EMPTY_CART, true);

  req.lines.forEach((line, index) => {
    const item = items.get(line.menuItemId);
    const category = item ? categories.get(item.category) : undefined;
    if (!item || !category || !category.visible || item.status === 'hidden') {
      issue('ITEM_NOT_FOUND', M.ITEM_NOT_FOUND, true, index);
      return;
    }
    const name = item.name[lang];
    if (item.channel === 'dine_in' || category.channel === 'dine_in')
      issue('ITEM_DINE_IN', M.ITEM_DINE_IN, true, index);
    else if (item.status === 'unavailable')
      issue('ITEM_UNAVAILABLE', M.ITEM_UNAVAILABLE, true, index);
    else if (!isWithinWindows(category.availability, target))
      issue('ITEM_TIME', M.ITEM_TIME, true, index);
    else if (
      category.slug === 'lunch' &&
      !bundle.menu.lunches.some((l) => l.date === targetDate && l.availableOnline)
    ) {
      issue('ITEM_TIME', M.ITEM_TIME, true, index);
    }

    const resolved = resolveOptions(item.optionGroups, line.options);
    let options: PricedOption[] = [];
    let optionsTotal = 0;
    if (!resolved.ok) {
      issue('OPTIONS_INVALID', M.OPTIONS_INVALID, true, index);
    } else {
      optionsTotal = resolved.optionsTotal;
      options = resolved.selected.map((s) => {
        const group = item.optionGroups.find((g) => g.id === s.groupId)!;
        const option = group.options.find((o) => o.id === s.optionId)!;
        return {
          groupId: s.groupId,
          optionId: s.optionId,
          name: option.name[lang],
          priceDelta: s.priceDelta,
        };
      });
    }
    const unitPrice = item.price + optionsTotal;
    pricedLines.push({
      unitPrice,
      quantity: line.quantity,
      hot: category.hot,
      item,
      options,
      notes: line.notes,
      name,
    });
    quoteLines.push({
      menuItemId: item.id,
      name,
      unitPrice,
      quantity: line.quantity,
      options,
      notes: line.notes,
      lineTotal: unitPrice * line.quantity,
    });
  });

  // --- delivery zone ---
  let zone: Zone | null = null;
  if (req.type === 'delivery') {
    if (!req.postcode) issue('POSTCODE_REQUIRED', M.POSTCODE_REQUIRED, true);
    else {
      const lookup = findZone(bundle.ordering.deliveryZones, req.postcode);
      if (!lookup.valid) issue('POSTCODE_INVALID', M.POSTCODE_INVALID, true);
      zone = lookup.zone;
    }
  }

  const itemsSubtotal = pricedLines.reduce((a, l) => a + l.unitPrice * l.quantity, 0);

  // --- promo ---
  let promo: PromoCode | null = null;
  let promoError: string | null = null;
  let promoDiscount = 0;
  if (req.promoCode) {
    promo = await ctx.db.promoCode.findUnique({ where: { code: req.promoCode } });
    if (!promo) promoError = 'PROMO_INVALID';
    else {
      const result = evaluatePromo(promo, itemsSubtotal, now);
      if (result.ok) promoDiscount = result.discount;
      else promoError = result.code;
    }
    if (promoError) {
      const msg =
        promoError === 'PROMO_MIN_ORDER'
          ? {
              pl: `Kod działa od ${formatMoney(promo!.minOrder, 'pl')} wartości pozycji.`,
              en: `This code requires at least ${formatMoney(promo!.minOrder, 'en')} of items.`,
            }
          : M[promoError as keyof typeof M];
      issue(promoError, msg, false);
      promo = null;
    }
  }

  // --- voucher ---
  let voucher: Voucher | null = null;
  let voucherError: string | null = null;
  let voucherBal = 0;
  if (req.voucherCode) {
    voucher = await findVoucherByCode(ctx.db, ctx.config.VOUCHER_PEPPER, req.voucherCode);
    if (!voucher) voucherError = 'VOUCHER_INVALID';
    else {
      voucherBal = await voucherBalance(ctx.db, voucher.id);
      try {
        assertUsable(snapshot(voucher, voucherBal), now);
      } catch (err) {
        voucherError = err instanceof VoucherLedgerError ? err.code : 'VOUCHER_INVALID';
        voucherBal = 0;
      }
    }
    if (voucherError) {
      issue(voucherError, M[voucherError as keyof typeof M] ?? M.VOUCHER_INVALID, false);
      voucher = null;
    }
  }

  // --- pricing (pure, §6.5) ---
  const { result, issues: pricingIssues } = calculatePricing({
    lines: pricedLines,
    type: req.type,
    delivery: zone,
    promoDiscount,
    tip: req.tip,
    packaging: bundle.ordering.packaging,
    voucherBalance: voucherBal,
  });
  for (const p of pricingIssues) {
    if (
      p.code === 'POSTCODE_OUT_OF_ZONE' &&
      req.postcode &&
      !issues.some((i) => i.code === 'POSTCODE_INVALID')
    ) {
      issue('POSTCODE_OUT_OF_ZONE', M.POSTCODE_OUT_OF_ZONE, true);
    }
    if (p.code === 'MIN_ORDER_NOT_MET') {
      issue(
        'MIN_ORDER_NOT_MET',
        {
          pl: `Minimalna wartość zamówienia z dowozem w tej strefie to ${formatMoney(p.minOrder, 'pl')}. Brakuje ${formatMoney(p.missing, 'pl')}.`,
          en: `Minimum delivery order in this zone is ${formatMoney(p.minOrder, 'en')}. Add ${formatMoney(p.missing, 'en')} more.`,
        },
        true,
      );
    }
  }

  const response: QuoteResponse = {
    lines: quoteLines,
    pricing: result,
    zone: zone
      ? {
          id: zone.id,
          name: zone.name,
          minOrder: zone.minOrder,
          fee: zone.fee,
          freeFrom: zone.freeFrom,
        }
      : null,
    promo: promo
      ? {
          code: promo.code,
          description:
            promo.kind === 'percent' ? `−${promo.value}%` : `−${formatMoney(promo.value, lang)}`,
        }
      : null,
    voucher: voucher
      ? {
          last4: voucher.codeLast4,
          balance: voucherBal,
          expiresAt: voucher.expiresAt.toISOString(),
        }
      : null,
    issues,
    canOrder: !issues.some((i) => i.blocking),
  };
  return {
    response,
    internals: {
      bundle,
      pricedLines,
      zone,
      promo,
      promoError,
      voucher,
      voucherError,
      scheduledFor,
      isAsap,
    },
  };
}
