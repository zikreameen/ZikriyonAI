/**
 * Server-only environment access. Values are read lazily so that `next build`
 * never fails on a missing secret: only the code path that needs a value throws.
 */
export class MissingEnvError extends Error {
  constructor(name: string) {
    super(
      `Missing required environment variable ${name}. ` +
        `Copy .env.example to .env and fill it in (see README).`,
    );
    this.name = 'MissingEnvError';
  }
}

function required(name: string): string {
  const v = process.env[name];
  if (!v || !v.trim()) throw new MissingEnvError(name);
  return v.trim();
}

export const serverEnv = {
  get sessionSecret(): string {
    const s = required('SESSION_SECRET');
    if (s.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters.');
    return s;
  },
  get apiUrl(): string {
    return (process.env.ZIKRIYON_API_URL || 'https://api.zikriyonai.zeaipc.in.net').replace(/\/+$/, '');
  },
  get masterKey(): string {
    return required('ZIKRIYON_MASTER_KEY');
  },
  get adminToken(): string {
    return required('ZIKRIYON_ADMIN_TOKEN');
  },
  get firebaseProjectId(): string {
    return process.env.FIREBASE_PROJECT_ID || 'zikriyon-ai';
  },
  get model(): string {
    return process.env.ZIKRIYON_MODEL || 'zikriyonai-7b';
  },
  get upiId(): string {
    return process.env.UPI_ID || 'zikreameen@okhdfcbank';
  },
  get upiName(): string {
    return process.env.UPI_NAME || 'Zikriyon AI';
  },
  get guestDailyMessages(): number {
    return Number(process.env.GUEST_DAILY_MESSAGES || 3);
  },
  get signupBonus(): number {
    return Number(process.env.SIGNUP_BONUS_CREDITS || 500);
  },
  get dailyReward(): number {
    return Number(process.env.DAILY_LOGIN_REWARD_CREDITS || 25);
  },
  get referralInviter(): number {
    return Number(process.env.REFERRAL_INVITER_CREDITS || 200);
  },
  get referralInvitee(): number {
    return Number(process.env.REFERRAL_INVITEE_CREDITS || 100);
  },
};
