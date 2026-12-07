import { formatMoney } from '@korzen/money';
import { localDateOf, localTimeOf } from '@korzen/time';

export type Lang = 'pl' | 'en';

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function fmtDateTime(d: Date, lang: Lang): string {
  const [y, m, day] = localDateOf(d).split('-');
  const date = lang === 'pl' ? `${day}.${m}.${y}` : `${day}/${m}/${y}`;
  return `${date} ${localTimeOf(d)}`;
}

export interface Rendered {
  subject: string;
  html: string;
  text: string;
}

interface Section {
  heading: string;
  paragraphs: string[];
  rows?: [string, string][];
  cta?: { label: string; href: string };
  footnote?: string;
}

/** Simple, inline-styled HTML layout compatible with mail clients. Every value is escaped. */
export function layout(subject: string, s: Section, lang: Lang): Rendered {
  const rowsHtml = s.rows?.length
    ? `<table role="presentation" style="width:100%;border-collapse:collapse;margin:16px 0">${s.rows
        .map(
          ([k, v]) =>
            `<tr><td style="padding:6px 0;color:#55534e;border-bottom:1px solid #e7e0d2">${escapeHtml(k)}</td><td style="padding:6px 0;text-align:right;border-bottom:1px solid #e7e0d2;font-weight:600">${escapeHtml(v)}</td></tr>`,
        )
        .join('')}</table>`
    : '';
  const cta = s.cta
    ? `<p style="margin:24px 0"><a href="${escapeHtml(s.cta.href)}" style="background:#C4623A;color:#fff;text-decoration:none;padding:12px 20px;border-radius:12px;display:inline-block;font-weight:600">${escapeHtml(s.cta.label)}</a></p>`
    : '';
  const html = `<!doctype html><html lang="${lang}"><body style="margin:0;background:#F6F1E7;font-family:Inter,Arial,sans-serif;color:#1E1E1C">
<div style="max-width:560px;margin:0 auto;padding:24px">
<p style="font-family:Georgia,serif;font-size:22px;color:#1F3B2D;margin:0 0 16px">Korzeń</p>
<div style="background:#fff;border-radius:16px;padding:24px">
<h1 style="font-family:Georgia,serif;font-size:22px;color:#1F3B2D;margin:0 0 12px">${escapeHtml(s.heading)}</h1>
${s.paragraphs.map((p) => `<p style="line-height:1.5;margin:0 0 12px">${escapeHtml(p)}</p>`).join('')}
${rowsHtml}${cta}
${s.footnote ? `<p style="font-size:13px;color:#55534e;margin:16px 0 0">${escapeHtml(s.footnote)}</p>` : ''}
</div>
<p style="font-size:12px;color:#55534e;text-align:center;margin-top:16px">Korzeń — kuchnia roślinna · ul. Przykładowa 12, 02-512 Warszawa · ${lang === 'pl' ? 'restauracja fikcyjna (demo)' : 'fictional restaurant (demo)'}</p>
</div></body></html>`;
  const text = [
    s.heading,
    '',
    ...s.paragraphs,
    '',
    ...(s.rows ?? []).map(([k, v]) => `${k}: ${v}`),
    ...(s.cta ? ['', `${s.cta.label}: ${s.cta.href}`] : []),
    ...(s.footnote ? ['', s.footnote] : []),
    '',
    '— Korzeń, ul. Przykładowa 12, 02-512 Warszawa',
  ].join('\n');
  return { subject, html, text };
}

export interface OrderSummary {
  number: string;
  publicId: string;
  type: 'pickup' | 'delivery';
  customerName: string;
  lines: { name: string; quantity: number; lineTotal: number; options: string[] }[];
  itemsSubtotal: number;
  promoDiscount: number;
  packagingFee: number;
  deliveryFee: number;
  tip: number;
  voucherAmount: number;
  amountToPay: number;
  total: number;
  isAsap: boolean;
  scheduledFor: Date | null;
  etaAt: Date | null;
}

const T = {
  pl: {
    pickup: 'odbiór osobisty',
    delivery: 'dowóz',
    subtotal: 'Pozycje',
    promo: 'Rabat',
    packaging: 'Opakowanie',
    deliveryFee: 'Dowóz',
    tip: 'Napiwek (100% dla zespołu)',
    voucher: 'Voucher',
    paid: 'Zapłacono online',
    track: 'Śledź zamówienie',
    asap: 'jak najszybciej',
  },
  en: {
    pickup: 'pickup',
    delivery: 'delivery',
    subtotal: 'Items',
    promo: 'Discount',
    packaging: 'Packaging',
    deliveryFee: 'Delivery',
    tip: 'Tip (100% to the team)',
    voucher: 'Voucher',
    paid: 'Paid online',
    track: 'Track your order',
    asap: 'as soon as possible',
  },
};

function orderRows(o: OrderSummary, lang: Lang): [string, string][] {
  const t = T[lang];
  const m = (v: number) => formatMoney(v, lang);
  const rows: [string, string][] = o.lines.map((l) => [
    `${l.quantity}× ${l.name}${l.options.length ? ` (${l.options.join(', ')})` : ''}`,
    m(l.lineTotal),
  ]);
  rows.push([t.subtotal, m(o.itemsSubtotal)]);
  if (o.promoDiscount) rows.push([t.promo, `−${m(o.promoDiscount)}`]);
  if (o.packagingFee) rows.push([t.packaging, m(o.packagingFee)]);
  if (o.type === 'delivery') rows.push([t.deliveryFee, m(o.deliveryFee)]);
  if (o.tip) rows.push([t.tip, m(o.tip)]);
  if (o.voucherAmount) rows.push([t.voucher, `−${m(o.voucherAmount)}`]);
  rows.push([t.paid, m(o.amountToPay)]);
  return rows;
}

export const templates = {
  orderPaid(o: OrderSummary, statusUrl: string, lang: Lang): Rendered {
    const when = o.isAsap || !o.scheduledFor ? T[lang].asap : fmtDateTime(o.scheduledFor, lang);
    return layout(
      lang === 'pl'
        ? `Dziękujemy! Zamówienie ${o.number} opłacone`
        : `Thank you! Order ${o.number} is paid`,
      {
        heading:
          lang === 'pl'
            ? `Zamówienie ${o.number} przyjęte do kuchni`
            : `Order ${o.number} sent to the kitchen`,
        paragraphs: [
          lang === 'pl'
            ? `Cześć ${o.customerName}! Twoje zamówienie (${T.pl[o.type]}, ${when}) czeka na potwierdzenie kuchni. Napiszemy, gdy je zaakceptujemy.`
            : `Hi ${o.customerName}! Your order (${T.en[o.type]}, ${when}) is waiting for the kitchen to confirm. We will let you know.`,
        ],
        rows: orderRows(o, lang),
        cta: { label: T[lang].track, href: statusUrl },
      },
      lang,
    );
  },
  orderAccepted(o: OrderSummary, statusUrl: string, lang: Lang): Rendered {
    const eta = o.etaAt ? localTimeOf(o.etaAt) : '—';
    return layout(
      lang === 'pl'
        ? `Zamówienie ${o.number} zaakceptowane — ok. ${eta}`
        : `Order ${o.number} accepted — approx. ${eta}`,
      {
        heading: lang === 'pl' ? 'Gotujemy!' : "We're cooking!",
        paragraphs: [
          lang === 'pl'
            ? o.type === 'pickup'
              ? `Zamówienie będzie gotowe do odbioru ok. ${eta}.`
              : `Kurier rowerowy powinien być u Ciebie ok. ${eta}.`
            : o.type === 'pickup'
              ? `Your order will be ready for pickup at about ${eta}.`
              : `Our bike courier should arrive at about ${eta}.`,
        ],
        cta: { label: T[lang].track, href: statusUrl },
      },
      lang,
    );
  },
  orderRefunded(o: OrderSummary, reason: string, refundAmount: number, lang: Lang): Rendered {
    return layout(
      lang === 'pl'
        ? `Zamówienie ${o.number} anulowane — zwrot środków`
        : `Order ${o.number} cancelled — refund`,
      {
        heading:
          lang === 'pl'
            ? 'Przepraszamy, nie zrealizujemy zamówienia'
            : "Sorry, we can't fulfil your order",
        paragraphs: [
          lang === 'pl' ? `Powód: ${reason}` : `Reason: ${reason}`,
          lang === 'pl'
            ? `Zwracamy ${formatMoney(refundAmount, 'pl')} tą samą metodą płatności (zwykle 1–5 dni roboczych).${o.voucherAmount ? ` Kwota ${formatMoney(o.voucherAmount, 'pl')} wraca na saldo vouchera.` : ''}`
            : `We are refunding ${formatMoney(refundAmount, 'en')} to your original payment method (usually 1–5 business days).${o.voucherAmount ? ` ${formatMoney(o.voucherAmount, 'en')} goes back to your voucher balance.` : ''}`,
        ],
      },
      lang,
    );
  },
  voucherPurchased(p: {
    code: string;
    amount: number;
    expiresAt: Date;
    recipientName: string | null;
    sendAt: Date | null;
    lang: Lang;
  }): Rendered {
    const { lang } = p;
    const exp = fmtDateTime(p.expiresAt, lang).split(' ')[0] ?? '';
    return layout(
      lang === 'pl' ? 'Twój voucher Korzeń' : 'Your Korzeń gift voucher',
      {
        heading:
          lang === 'pl' ? 'Dziękujemy za zakup vouchera!' : 'Thank you for buying a voucher!',
        paragraphs: [
          lang === 'pl'
            ? `Voucher na ${formatMoney(p.amount, 'pl')} jest w załączniku (PDF z kodem QR). Ważny do ${exp}.`
            : `Your ${formatMoney(p.amount, 'en')} voucher is attached (PDF with QR code). Valid until ${exp}.`,
          ...(p.recipientName && p.sendAt
            ? [
                lang === 'pl'
                  ? `Wyślemy go do ${p.recipientName} ${fmtDateTime(p.sendAt, 'pl')}.`
                  : `We will send it to ${p.recipientName} on ${fmtDateTime(p.sendAt, 'en')}.`,
              ]
            : p.recipientName
              ? [
                  lang === 'pl'
                    ? `Wysłaliśmy go też do ${p.recipientName}.`
                    : `We have also sent it to ${p.recipientName}.`,
                ]
              : []),
        ],
        rows: [[lang === 'pl' ? 'Kod' : 'Code', p.code]],
        footnote:
          lang === 'pl'
            ? 'Voucher można wykorzystać online i na miejscu, wielokrotnie, do wyczerpania salda. Nie podlega wymianie na gotówkę.'
            : 'Use it online or on site, multiple times until the balance runs out. Not exchangeable for cash.',
      },
      lang,
    );
  },
  voucherGift(p: {
    code: string;
    amount: number;
    expiresAt: Date;
    buyerName: string;
    dedication: string | null;
    lang: Lang;
  }): Rendered {
    const { lang } = p;
    return layout(
      lang === 'pl'
        ? `${p.buyerName} ma dla Ciebie voucher do Korzenia`
        : `${p.buyerName} sent you a Korzeń voucher`,
      {
        heading: lang === 'pl' ? 'Prezent dla Ciebie 🌱' : 'A gift for you 🌱',
        paragraphs: [
          ...(p.dedication ? [`„${p.dedication}”`] : []),
          lang === 'pl'
            ? `Voucher na ${formatMoney(p.amount, 'pl')} znajdziesz w załączniku. Ważny do ${fmtDateTime(p.expiresAt, 'pl').split(' ')[0]}.`
            : `Your ${formatMoney(p.amount, 'en')} voucher is attached. Valid until ${fmtDateTime(p.expiresAt, 'en').split(' ')[0]}.`,
        ],
        rows: [[lang === 'pl' ? 'Kod' : 'Code', p.code]],
      },
      lang,
    );
  },
  reservation(
    kind: 'received' | 'confirmed' | 'rejected' | 'cancelled' | 'reminder',
    r: { name: string; startsAt: Date; guests: number; cancelUrl: string },
    lang: Lang,
  ): Rendered {
    const when = fmtDateTime(r.startsAt, lang);
    const pl = {
      received: ['Otrzymaliśmy prośbę o rezerwację', 'Potwierdzimy ją wkrótce.'],
      confirmed: ['Rezerwacja potwierdzona', 'Do zobaczenia!'],
      rejected: ['Niestety nie mamy wolnego stolika', 'Spróbuj wybrać inną godzinę.'],
      cancelled: ['Rezerwacja anulowana', 'Mamy nadzieję, że zobaczymy się innym razem.'],
      reminder: ['Przypomnienie o rezerwacji', 'Czekamy na Ciebie jutro.'],
    }[kind];
    const en = {
      received: ['We received your booking request', 'We will confirm it shortly.'],
      confirmed: ['Booking confirmed', 'See you soon!'],
      rejected: ["Sorry, we don't have a free table", 'Please try another time.'],
      cancelled: ['Booking cancelled', 'We hope to see you another time.'],
      reminder: ['Booking reminder', 'We look forward to seeing you tomorrow.'],
    }[kind];
    const [heading, line] = lang === 'pl' ? pl : en;
    const active = kind === 'received' || kind === 'confirmed' || kind === 'reminder';
    return layout(
      `${heading} — ${when}`,
      {
        heading: heading!,
        paragraphs: [
          lang === 'pl'
            ? `${r.name}, ${r.guests} os., ${when}. ${line}`
            : `${r.name}, ${r.guests} guests, ${when}. ${line}`,
        ],
        ...(active
          ? {
              cta: {
                label: lang === 'pl' ? 'Anuluj rezerwację' : 'Cancel booking',
                href: r.cancelUrl,
              },
            }
          : {}),
      },
      lang,
    );
  },
  inquiry(i: {
    kind: string;
    date: string;
    guests: number;
    name: string;
    email: string;
    phone: string;
    message: string;
    budget: number | null;
  }): Rendered {
    return layout(
      `Nowe zapytanie o event: ${i.name} (${i.guests} os., ${i.date})`,
      {
        heading: 'Nowe zapytanie o wydarzenie',
        paragraphs: [i.message],
        rows: [
          ['Typ', i.kind],
          ['Data', i.date],
          ['Liczba osób', String(i.guests)],
          ['Budżet', i.budget ? formatMoney(i.budget, 'pl') : '—'],
          ['Kontakt', `${i.name}, ${i.email}, ${i.phone}`],
        ],
      },
      'pl',
    );
  },
};

export const sms = {
  accepted: (number: string, eta: Date | null, lang: Lang) =>
    lang === 'pl'
      ? `Korzen: zamowienie ${number} przyjete. Szacowany czas: ${eta ? localTimeOf(eta) : '-'}.`
      : `Korzen: order ${number} accepted. ETA: ${eta ? localTimeOf(eta) : '-'}.`,
  ready: (number: string, lang: Lang) =>
    lang === 'pl'
      ? `Korzen: zamowienie ${number} gotowe do odbioru. Smacznego!`
      : `Korzen: order ${number} is ready for pickup. Enjoy!`,
  outForDelivery: (number: string, lang: Lang) =>
    lang === 'pl'
      ? `Korzen: zamowienie ${number} jedzie do Ciebie rowerem.`
      : `Korzen: order ${number} is on its way by bike.`,
  managerAlert: (number: string) => `Korzen: zamowienie ${number} czeka na akceptacje ponad 5 min!`,
};
