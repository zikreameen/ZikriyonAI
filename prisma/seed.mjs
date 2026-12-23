/**
 * Creates (or promotes) the owner account from ADMIN_EMAIL / ADMIN_PASSWORD.
 * Plain Node ESM on purpose — no extra tooling needed to run it.
 *   npm run db:seed
 */
import { readFileSync, existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

function loadDotEnv() {
  const file = path.join(process.cwd(), '.env');
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadDotEnv();

const prisma = new PrismaClient();

async function main() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const name = process.env.ADMIN_NAME || 'Owner';

  if (!email || !password) {
    console.log('[seed] ADMIN_EMAIL / ADMIN_PASSWORD not set — no admin account created.');
    return;
  }
  if (password.length < 8) throw new Error('[seed] ADMIN_PASSWORD must be at least 8 characters.');

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.role !== 'ADMIN') {
      await prisma.user.update({ where: { id: existing.id }, data: { role: 'ADMIN' } });
      console.log(`[seed] Promoted existing account ${email} to ADMIN.`);
    } else {
      console.log(`[seed] Admin account ${email} already exists.`);
    }
    return;
  }

  const passwordHash = await bcrypt.hash(password, 11);
  const bonus = Number(process.env.SIGNUP_BONUS_CREDITS || 500);
  const user = await prisma.user.create({
    data: {
      email,
      name,
      passwordHash,
      role: 'ADMIN',
      referralCode: 'ZEA' + randomBytes(3).toString('hex').toUpperCase(),
      wallet: { create: { balanceCredits: bonus, lifetimeCredits: bonus } },
    },
  });
  if (bonus > 0) {
    await prisma.creditTransaction.create({
      data: { userId: user.id, delta: bonus, balanceAfter: bonus, kind: 'signup_bonus', note: 'Owner account seed' },
    });
  }
  console.log(`[seed] Created admin ${email} (${user.id}) with ${bonus} credits.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
