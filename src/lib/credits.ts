import { prisma } from './db';
import { ApiError } from './api';

export async function ensureWallet(userId: string) {
  return prisma.wallet.upsert({ where: { userId }, update: {}, create: { userId, balanceCredits: 0 } });
}

export async function getBalance(userId: string): Promise<number> {
  const w = await prisma.wallet.findUnique({ where: { userId } });
  return w?.balanceCredits ?? 0;
}

export async function creditWallet(
  userId: string,
  amount: number,
  kind: string,
  opts: { refId?: string; note?: string } = {},
): Promise<number> {
  if (!Number.isFinite(amount) || amount <= 0) throw new ApiError(400, 'Credit amount must be positive.');
  return prisma.$transaction(async (tx) => {
    const w = await tx.wallet.upsert({
      where: { userId },
      update: {},
      create: { userId, balanceCredits: 0 },
    });
    const balanceAfter = w.balanceCredits + amount;
    await tx.wallet.update({
      where: { userId },
      data: { balanceCredits: balanceAfter, lifetimeCredits: { increment: amount } },
    });
    await tx.creditTransaction.create({
      data: { userId, delta: amount, balanceAfter, kind, refId: opts.refId ?? null, note: opts.note ?? null },
    });
    return balanceAfter;
  });
}

export async function debitWallet(
  userId: string,
  amount: number,
  kind: string,
  opts: { refId?: string; note?: string } = {},
): Promise<number> {
  if (!Number.isFinite(amount) || amount <= 0) throw new ApiError(400, 'Debit amount must be positive.');
  return prisma.$transaction(async (tx) => {
    const w = await tx.wallet.findUnique({ where: { userId } });
    if (!w) throw new ApiError(400, 'Wallet not found for this account.');
    if (w.balanceCredits < amount) {
      throw new ApiError(402, `Not enough ZIK Credits. This turn costs ${amount} credits, you have ${w.balanceCredits}.`, {
        required: amount,
        balance: w.balanceCredits,
      });
    }
    const balanceAfter = w.balanceCredits - amount;
    await tx.wallet.update({ where: { userId }, data: { balanceCredits: balanceAfter } });
    await tx.creditTransaction.create({
      data: { userId, delta: -amount, balanceAfter, kind, refId: opts.refId ?? null, note: opts.note ?? null },
    });
    return balanceAfter;
  });
}

/** Atomically approve an order and credit the buyer's wallet. Idempotent. */
export async function approveOrder(orderId: string, adminId: string) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) throw new ApiError(404, 'Order not found.');
    if (order.status === 'paid') return { alreadyPaid: true, order };
    if (order.status === 'rejected') throw new ApiError(409, 'This order was rejected. Ask the customer to place a new one.');

    const claimed = await tx.order.updateMany({
      where: { id: orderId, status: { in: ['pending', 'submitted'] } },
      data: { status: 'paid', approvedAt: new Date(), approvedById: adminId },
    });
    if (claimed.count === 0) throw new ApiError(409, 'Order was already processed. Reload the list.');

    const w = await tx.wallet.upsert({
      where: { userId: order.userId },
      update: {},
      create: { userId: order.userId, balanceCredits: 0 },
    });
    const balanceAfter = w.balanceCredits + order.credits;
    await tx.wallet.update({
      where: { userId: order.userId },
      data: { balanceCredits: balanceAfter, lifetimeCredits: { increment: order.credits } },
    });
    await tx.creditTransaction.create({
      data: {
        userId: order.userId,
        delta: order.credits,
        balanceAfter,
        kind: 'topup',
        refId: order.orderId,
        note: `${order.name} · UTR ${order.utr ?? '—'}`,
      },
    });
    return { alreadyPaid: false, order, balanceAfter };
  });
}
