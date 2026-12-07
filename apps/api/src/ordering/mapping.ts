import type { AdminOrder, PricedOption, PublicOrder, QuoteLine } from '@korzen/contracts';
import { orderNumber } from '@korzen/orders';
import type { Order, OrderEvent, OrderItem } from '../generated/prisma/client';
import type { OrderSummary } from '../notifications/templates';

export type FullOrder = Order & { items: OrderItem[]; events: OrderEvent[] };

export function toLines(items: OrderItem[]): QuoteLine[] {
  return items.map((i) => ({
    menuItemId: i.menuItemId,
    name: i.nameSnapshot,
    unitPrice: i.unitPrice,
    quantity: i.quantity,
    options: i.options as unknown as PricedOption[],
    notes: i.notes,
    lineTotal: i.lineTotal,
  }));
}

export function pricingOf(o: Order) {
  return {
    itemsSubtotal: o.itemsSubtotal,
    promoDiscount: o.promoDiscount,
    itemsAfterPromo: o.itemsSubtotal - o.promoDiscount,
    packagingFee: o.packagingFee,
    deliveryFee: o.deliveryFee,
    tip: o.tip,
    totalBeforeVoucher: o.total,
    voucherAmount: o.voucherAmount,
    amountToPay: o.amountToPay,
  };
}

export function toPublicOrder(o: FullOrder): PublicOrder {
  return {
    publicId: o.publicId,
    type: o.type,
    status: o.status,
    isAsap: o.isAsap,
    scheduledFor: o.scheduledFor?.toISOString() ?? null,
    etaAt: o.etaAt?.toISOString() ?? null,
    customerName: o.customerName.split(' ')[0] ?? o.customerName,
    lines: toLines(o.items),
    pricing: pricingOf(o),
    refundedAmount: o.refundedAmount,
    createdAt: o.createdAt.toISOString(),
    paidAt: o.paidAt?.toISOString() ?? null,
    timeline: [...o.events]
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((e) => ({ status: e.toStatus, at: e.createdAt.toISOString() })),
  };
}

export function toAdminOrder(o: FullOrder): AdminOrder {
  return {
    id: o.id,
    publicId: o.publicId,
    number: orderNumber(o.seq),
    type: o.type,
    status: o.status,
    isAsap: o.isAsap,
    scheduledFor: o.scheduledFor?.toISOString() ?? null,
    etaAt: o.etaAt?.toISOString() ?? null,
    customerName: o.customerName,
    phone: o.phone,
    email: o.email,
    address: (o.address as AdminOrder['address']) ?? null,
    notes: o.notes,
    cutlery: o.cutlery,
    invoice: o.invoice !== null,
    lines: toLines(o.items),
    pricing: pricingOf(o),
    refundedAmount: o.refundedAmount,
    posRegistered: o.posRegistered,
    paidAt: o.paidAt?.toISOString() ?? null,
    createdAt: o.createdAt.toISOString(),
  };
}

export function toSummary(o: FullOrder): OrderSummary {
  return {
    number: orderNumber(o.seq),
    publicId: o.publicId,
    type: o.type,
    customerName: o.customerName,
    lines: o.items.map((i) => ({
      name: i.nameSnapshot,
      quantity: i.quantity,
      lineTotal: i.lineTotal,
      options: (i.options as unknown as PricedOption[]).map((op) => op.name),
    })),
    itemsSubtotal: o.itemsSubtotal,
    promoDiscount: o.promoDiscount,
    packagingFee: o.packagingFee,
    deliveryFee: o.deliveryFee,
    tip: o.tip,
    voucherAmount: o.voucherAmount,
    amountToPay: o.amountToPay,
    total: o.total,
    isAsap: o.isAsap,
    scheduledFor: o.scheduledFor,
    etaAt: o.etaAt,
  };
}
