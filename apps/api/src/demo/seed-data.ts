import { orderNumber } from '@korzen/orders';
import { addDays, localDateOf, zonedToUtc } from '@korzen/time';
import type { AppContext } from '../context';
import { ensureDemoStaff } from '../admin/auth';
import { publicOrderId, randomId } from '../lib/random';
import { hashVoucherCode } from '../vouchers/service';

/** Known voucher codes shown on /demo. */
export const DEMO_VOUCHERS = [
  { code: 'KORZ-TEST-AAAA', amount: 20000, expired: false },
  { code: 'KORZ-TEST-BBBB', amount: 5000, expired: false },
  { code: 'KORZ-TEST-CCCC', amount: 10000, expired: true },
];

const DEMO_TABLES = [
  'OrderEvent',
  'OrderItem',
  'VoucherTransaction',
  'Order',
  'Voucher',
  'PromoCode',
  'Reservation',
  'EventInquiry',
  'StripeEvent',
  'DemoOutbox',
];

/** Deletes visitor-generated data (staff accounts and settings stay). */
export async function wipeDemoData(ctx: AppContext) {
  await ctx.db.$executeRawUnsafe(`TRUNCATE ${DEMO_TABLES.map((t) => `"${t}"`).join(', ')} CASCADE`);
  await ctx.db.appSetting.deleteMany({ where: { key: 'ordering_open' } });
}

/** Deterministic pseudo-random generator so the seed looks the same every night. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

export async function seedDemoData(ctx: AppContext) {
  const now = ctx.clock();
  await ensureDemoStaff(ctx);

  const yearAgo = new Date(now.getTime() - 365 * 86400_000);
  const yearAhead = new Date(now.getTime() + 365 * 86400_000);
  await ctx.db.promoCode.createMany({
    data: [
      {
        code: 'WITAJ10',
        kind: 'percent',
        value: 10,
        minOrder: 6000,
        validFrom: yearAgo,
        validTo: yearAhead,
      },
      {
        code: 'ROWER5',
        kind: 'amount',
        value: 500,
        minOrder: 0,
        validFrom: yearAgo,
        validTo: yearAhead,
      },
      {
        code: 'WYGASLY',
        kind: 'percent',
        value: 20,
        minOrder: 0,
        validFrom: yearAgo,
        validTo: new Date(now.getTime() - 30 * 86400_000),
      },
    ],
    skipDuplicates: true,
  });

  for (const v of DEMO_VOUCHERS) {
    const created = new Date(now.getTime() - (v.expired ? 400 : 20) * 86400_000);
    const expiresAt = new Date(created.getTime() + 365 * 86400_000);
    const voucher = await ctx.db.voucher.create({
      data: {
        codeHash: hashVoucherCode(ctx.config.VOUCHER_PEPPER, v.code),
        codeLast4: v.code.slice(-4),
        initialAmount: v.amount,
        expiresAt,
        template: 'uniwersalny',
        buyer: { name: 'Konto demo', email: 'demo@korzen.example' },
        status: v.expired ? 'expired' : 'active',
        createdAt: created,
      },
    });
    await ctx.db.voucherTransaction.create({
      data: {
        voucherId: voucher.id,
        type: 'purchase',
        amount: v.amount,
        actor: 'seed',
        createdAt: created,
      },
    });
    if (v.expired) {
      await ctx.db.voucherTransaction.create({
        data: {
          voucherId: voucher.id,
          type: 'expire',
          amount: -v.amount,
          actor: 'system',
          createdAt: expiresAt,
        },
      });
    }
  }

  // Historical orders (last 14 days) so reports have data.
  const { menu } = await ctx.content.get();
  const onlineItems = menu.items.filter(
    (i) =>
      i.channel !== 'dine_in' && i.status === 'visible' && i.optionGroups.every((g) => !g.required),
  );
  const random = rng(42);
  const names = [
    'Anna K.',
    'Piotr W.',
    'Kasia M.',
    'Tomek Z.',
    'Ola B.',
    'Michał D.',
    'Zosia P.',
    'Bartek L.',
  ];
  const today = localDateOf(now);
  for (let day = 14; day >= 1; day--) {
    const date = addDays(today, -day);
    const count = 2 + Math.floor(random() * 4);
    for (let n = 0; n < count; n++) {
      const paidAt = zonedToUtc(date, 12 * 60 + Math.floor(random() * 540));
      const lines = Array.from({ length: 1 + Math.floor(random() * 3) }, () => {
        const item = onlineItems[Math.floor(random() * onlineItems.length)]!;
        return { item, quantity: 1 + Math.floor(random() * 2) };
      });
      const subtotal = lines.reduce((a, l) => a + l.item.price * l.quantity, 0);
      const delivery = random() > 0.55;
      const deliveryFee = delivery && subtotal < 12000 ? 700 : 0;
      const tip = random() > 0.5 ? Math.round(subtotal * 0.1) : 0;
      const total = subtotal + deliveryFee + tip;
      const order = await ctx.db.order.create({
        data: {
          publicId: publicOrderId(),
          type: delivery ? 'delivery' : 'pickup',
          status: 'completed',
          isAsap: true,
          customerName: names[Math.floor(random() * names.length)]!,
          phone: '+48 600 000 000',
          email: 'historia@korzen.example',
          address: delivery
            ? { street: 'ul. Przykładowa 1', postcode: '02-512', city: 'Warszawa' }
            : undefined,
          itemsSubtotal: subtotal,
          promoDiscount: 0,
          packagingFee: 0,
          deliveryFee,
          tip,
          voucherAmount: 0,
          amountToPay: total,
          total,
          paidAt,
          createdAt: paidAt,
          stripePaymentIntentId: `pi_seed_${randomId(8)}`,
          items: {
            create: lines.map((l) => ({
              menuItemId: l.item.id,
              nameSnapshot: l.item.name.pl,
              unitPrice: l.item.price,
              quantity: l.quantity,
              options: [],
              lineTotal: l.item.price * l.quantity,
            })),
          },
          events: {
            create: [
              { toStatus: 'pending_payment', actor: 'guest', createdAt: paidAt },
              {
                fromStatus: 'pending_payment',
                toStatus: 'paid',
                actor: 'payment',
                createdAt: paidAt,
              },
              {
                fromStatus: 'paid',
                toStatus: 'completed',
                actor: 'seed',
                createdAt: new Date(paidAt.getTime() + 3600_000),
              },
            ],
          },
        },
      });
      void orderNumber(order.seq);
    }
  }

  // A few upcoming reservations and an inquiry to make the panel look alive.
  const tomorrow = addDays(today, 1);
  await ctx.db.reservation.createMany({
    data: [
      {
        startsAt: zonedToUtc(tomorrow, '18:00'),
        guests: 4,
        name: 'Marta Nowak',
        phone: '+48 600 111 222',
        email: 'marta@example.com',
        status: 'confirmed',
        cancelToken: randomId(16),
      },
      {
        startsAt: zonedToUtc(tomorrow, '19:30'),
        guests: 2,
        name: 'Jan Kowalski',
        phone: '+48 600 333 444',
        email: 'jan@example.com',
        status: 'pending',
        cancelToken: randomId(16),
        notes: 'Rocznica — stolik przy oknie?',
      },
    ],
  });
  await ctx.db.eventInquiry.create({
    data: {
      kind: 'company',
      date: addDays(today, 21),
      guests: 25,
      budget: 500000,
      message:
        'Szukamy miejsca na firmową kolację świąteczną — całe menu roślinne, z parowaniem win.',
      name: 'Ewa z Firmy',
      email: 'ewa@example.com',
      phone: '+48 600 555 666',
    },
  });
}

const RESET_KEY = 'demo_reset_at';

/** True when the demo was never seeded or the last reset is more than 24 h old. */
export async function isDemoResetDue(ctx: AppContext): Promise<boolean> {
  const last = await ctx.db.appSetting.findUnique({ where: { key: RESET_KEY } });
  if (typeof last?.value !== 'string') return true;
  return ctx.clock().getTime() - Date.parse(last.value) > 86400_000;
}

/** Nightly demo reset (04:00 Europe/Warsaw). */
export async function resetDemo(ctx: AppContext) {
  await wipeDemoData(ctx);
  await seedDemoData(ctx);
  const value = ctx.clock().toISOString();
  await ctx.db.appSetting.upsert({
    where: { key: RESET_KEY },
    create: { key: RESET_KEY, value },
    update: { value },
  });
  ctx.log.info('Demo data reset');
}
