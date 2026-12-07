import { ReportQuerySchema, type ReportSummary } from '@korzen/contracts';
import { orderNumber } from '@korzen/orders';
import { addDays, isoWeekday, localDateOf, zonedToUtc } from '@korzen/time';
import type { AppContext } from '../context';

const COUNTED = [
  'paid',
  'accepted',
  'in_preparation',
  'ready',
  'out_for_delivery',
  'completed',
] as const;

function periodKey(date: string, groupBy: 'day' | 'week' | 'month'): string {
  if (groupBy === 'month') return date.slice(0, 7);
  if (groupBy === 'week') return addDays(date, 1 - isoWeekday(date)); // Monday of the week
  return date;
}

async function load(ctx: AppContext, query: unknown) {
  const q = ReportQuerySchema.parse(query);
  const from = zonedToUtc(q.from, 0);
  const to = zonedToUtc(addDays(q.to, 1), 0);
  const orders = await ctx.db.order.findMany({
    where: { status: { in: [...COUNTED] }, paidAt: { gte: from, lt: to } },
    include: { items: true },
    orderBy: { paidAt: 'asc' },
  });
  return { q, from, to, orders };
}

export async function buildReport(ctx: AppContext, query: unknown): Promise<ReportSummary> {
  const { q, from, to, orders } = await load(ctx, query);
  // Order value = everything the guest spent on food/fees; tips are reported separately.
  const value = (o: (typeof orders)[number]) => o.total - o.tip;
  const totalValue = orders.reduce((a, o) => a + value(o), 0);

  const series = new Map<string, { count: number; value: number }>();
  for (let d = q.from; d <= q.to; d = addDays(d, 1)) {
    const k = periodKey(d, q.groupBy);
    if (!series.has(k)) series.set(k, { count: 0, value: 0 });
  }
  for (const o of orders) {
    const k = periodKey(localDateOf(o.paidAt!), q.groupBy);
    const s = series.get(k) ?? { count: 0, value: 0 };
    s.count++;
    s.value += value(o);
    series.set(k, s);
  }

  const items = new Map<string, { name: string; quantity: number; value: number }>();
  for (const it of orders.flatMap((o) => o.items)) {
    const cur = items.get(it.menuItemId) ?? { name: it.nameSnapshot, quantity: 0, value: 0 };
    cur.quantity += it.quantity;
    cur.value += it.lineTotal;
    items.set(it.menuItemId, cur);
  }

  const sold = await ctx.db.voucherTransaction.aggregate({
    where: { type: 'purchase', createdAt: { gte: from, lt: to } },
    _sum: { amount: true },
    _count: { _all: true },
  });
  const redeemedOnSite = await ctx.db.voucherTransaction.aggregate({
    where: { type: 'redeem', createdAt: { gte: from, lt: to } },
    _sum: { amount: true },
  });
  const redeemedOnline = orders.reduce((a, o) => a + o.voucherAmount, 0);
  const open = await ctx.db.voucherTransaction.aggregate({
    where: { voucher: { status: { in: ['active'] } } },
    _sum: { amount: true },
  });

  return {
    from: q.from,
    to: q.to,
    orders: {
      count: orders.length,
      value: totalValue,
      averageBasket: orders.length ? Math.round(totalValue / orders.length) : 0,
      pickup: orders.filter((o) => o.type === 'pickup').length,
      delivery: orders.filter((o) => o.type === 'delivery').length,
      tips: orders.reduce((a, o) => a + o.tip, 0),
    },
    series: [...series.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([period, s]) => ({ period, ...s })),
    topItems: [...items.values()]
      .sort((a, b) => b.quantity - a.quantity || b.value - a.value)
      .slice(0, 10),
    vouchers: {
      soldCount: sold._count._all,
      soldValue: sold._sum.amount ?? 0,
      redeemedValue: -(redeemedOnSite._sum.amount ?? 0) + redeemedOnline,
      openBalance: open._sum.amount ?? 0,
    },
  };
}

const csvCell = (v: string | number) => {
  const s = String(v);
  // Quote and neutralise spreadsheet formulas (CSV injection).
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",;\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
const zl = (g: number) => (g / 100).toFixed(2).replace('.', ',');

export async function reportCsv(ctx: AppContext, query: unknown) {
  const { q, orders } = await load(ctx, query);
  const header = [
    'Numer',
    'Data opłacenia',
    'Typ',
    'Status',
    'Pozycje',
    'Wartość (zł)',
    'Rabat (zł)',
    'Napiwek (zł)',
    'Voucher (zł)',
    'Zapłacono online (zł)',
    'Zwrócono (zł)',
  ];
  const rows = orders.map((o) => [
    orderNumber(o.seq),
    o.paidAt!.toISOString(),
    o.type === 'pickup' ? 'odbiór' : 'dowóz',
    o.status,
    o.items.map((i) => `${i.quantity}x ${i.nameSnapshot}`).join(' | '),
    zl(o.total - o.tip),
    zl(o.promoDiscount),
    zl(o.tip),
    zl(o.voucherAmount),
    zl(o.amountToPay),
    zl(o.refundedAmount),
  ]);
  const csv = [header, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n');
  return { filename: `korzen-raport-${q.from}_${q.to}.csv`, csv };
}
