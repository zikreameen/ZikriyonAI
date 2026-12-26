/**
 * Vercel build entry — `vercel.json` isi script ko chalata hai.
 *
 * 1) `prisma db push --skip-generate` — naye columns/tables DB me sync (schema change ke baad).
 *    Retry karta hai (Prisma Postgres free tier par kabhi "too many connections" aata hai).
 *    Agar push fail ho jaye to build FAIL nahi karta — app purane schema par chalta rehta hai
 *    aur log me warning dikhti hai.
 * 2) `npm run build` — prisma generate + next build.
 */
import { execSync } from 'node:child_process';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function dbPush() {
  if (!process.env.DATABASE_URL) {
    console.warn('[vercel-build] DATABASE_URL missing — schema push skip');
    return false;
  }
  const attempts = 4;
  for (let i = 1; i <= attempts; i++) {
    try {
      console.log(`[vercel-build] prisma db push (attempt ${i}/${attempts})`);
      execSync('npx prisma db push --skip-generate --accept-data-loss', { stdio: 'inherit' });
      console.log('[vercel-build] schema synced ✔');
      return true;
    } catch (e) {
      console.warn(`[vercel-build] db push attempt ${i} failed — retrying…`);
      if (i < attempts) await sleep(6000 * i);
    }
  }
  console.warn('[vercel-build] db push failed after retries — build continues (app purane schema par chalega)');
  return false;
}

await dbPush();
execSync('npm run build', { stdio: 'inherit' });
