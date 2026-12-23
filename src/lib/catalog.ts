/* Typed façade over the original `zikriyon-catalog.js` shipped in public.zip.
   The catalog stays the single source of truth for plans, packs, pricing and rewards. */
// eslint-disable-next-line @typescript-eslint/no-var-requires
import raw from './catalog-data.js';

export type Entitlement = {
  models: string[];
  ctx: number;
  research: number;
  files: number;
  prio: number;
  api: number;
  deepQuota?: number;
  [k: string]: unknown;
};

export type Plan = {
  id: string;
  sku: string;
  name: string;
  group: string;
  kind: string;
  type: string;
  price: number | null;
  period?: string;
  credits?: number;
  bonus?: number;
  dailyCredits?: number;
  validityDays?: number | null;
  phase?: number;
  ent?: Entitlement;
  ctxText?: string;
  modeText?: string;
  purpose?: string;
  badge?: string;
  studentOnly?: boolean;
  rateLimitPerMin?: number;
};

export type Group = { id: string; label: string; icon: string };

const C = raw as unknown as {
  CREDIT_INR: number;
  MIN_RECHARGE_INR: number;
  MAX_RECHARGE_INR: number;
  MAX_BALANCE_CREDITS: number;
  inrToCredits: (inr: number) => number;
  MODELS: Record<string, { id: string; label: string; rank: number; blurb: string }>;
  ALL_MODELS: string[];
  PRICING: {
    modelBase: Record<string, number>;
    inPer1kChars: number;
    outPer1kChars: number;
    chat: Record<string, [number, number]>;
  };
  GROUPS: Group[];
  PLANS: Plan[];
  REWARDS: {
    referral: { inviter: number; invitee: number; maxReferrals: number };
    daily: number[];
    streak: Record<string, number>;
    cashback: { minInr: number; pct: number }[];
  };
  LOANS: unknown;
  fmtInr: (n: number) => string;
  fmtCredits: (n: number) => string;
  plan: (id: string) => Plan | undefined;
  bySku: (sku: string) => Plan | undefined;
};

export const CREDIT_INR = C.CREDIT_INR;
export const GROUPS = C.GROUPS;
export const PLANS = C.PLANS;
export const REWARDS = C.REWARDS;
export const PRICING = C.PRICING;
export const MODELS = C.MODELS;
export const fmtInr = C.fmtInr;
export const fmtCredits = C.fmtCredits;
export const planById = (id: string) => C.plan(id);
export const planBySku = (sku: string) => C.bySku(sku);

/** Credits granted for one purchase of a plan (base credits + launch bonus). */
export function planCredits(p: Plan): number {
  return Math.max(0, (p.credits || 0) + (p.bonus || 0));
}

/** Plans a customer can actually check out with UPI right now. */
export function purchasable(): Plan[] {
  return PLANS.filter((p) => typeof p.price === 'number' && (p.price as number) > 0 && planCredits(p) > 0);
}

/** Plans with a price but no credit grant (passes sold through support). */
export function supportOnly(): Plan[] {
  return PLANS.filter((p) => typeof p.price === 'number' && (p.price as number) > 0 && planCredits(p) === 0);
}

export function contactOnly(): Plan[] {
  return PLANS.filter((p) => p.price === null || p.price === undefined);
}

/** ZIK Credits charged for one chat turn. Mirrors PRICING §5 of the plan document. */
export function chatCost(model: string, promptChars: number, completionChars: number): number {
  const tier = model.toLowerCase().includes('1b')
    ? 'zit-1b'
    : model.toLowerCase().includes('small')
      ? 'zit-small'
      : model.toLowerCase().includes('tiny')
        ? 'zit-tiny'
        : 'zit-base';
  const base = PRICING.modelBase[tier] ?? PRICING.modelBase['zit-base'] ?? 16;
  const inCost = Math.ceil(promptChars / 1000) * PRICING.inPer1kChars;
  const outCost = Math.ceil(completionChars / 1000) * PRICING.outPer1kChars;
  return Math.max(1, base + inCost + outCost);
}
