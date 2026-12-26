import { z } from 'zod';
import { ApiError, errorResponse, getIp, ok, parseBody } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { serverEnv } from '@/lib/env';
import { creditWallet, debitWallet } from '@/lib/credits';
import { enforceRateLimit } from '@/lib/ratelimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const schema = z.object({
  prompt: z.string().trim().min(2, 'Prompt likho').max(1000),
  size: z.enum(['1024x1024', '512x512']).optional(),
});

type ImageResult = { image: string }; // data URL or https URL

/** Kaunsa provider configured hai (server-side keys only, client ko kabhi nahi). */
function providerConfigured(): boolean {
  const p = serverEnv.imageProvider;
  if (p === 'cloudflare') return Boolean(serverEnv.cfAccountId && serverEnv.cfApiToken);
  if (p === 'fal') return Boolean(serverEnv.falKey);
  if (p === 'together') return Boolean(serverEnv.togetherKey);
  return false;
}

async function generateWithCloudflare(prompt: string): Promise<ImageResult> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${serverEnv.cfAccountId}/ai/run/@cf/black-forest-labs/flux-1-schnell`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${serverEnv.cfApiToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!res.ok) throw new Error(`cloudflare ${res.status}`);
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    const data = (await res.json()) as { result?: { image?: string } };
    const b64 = data.result?.image;
    if (!b64) throw new Error('cloudflare: no image in response');
    return { image: b64.startsWith('data:') ? b64 : `data:image/png;base64,${b64}` };
  }
  const buf = Buffer.from(await res.arrayBuffer());
  return { image: `data:image/png;base64,${buf.toString('base64')}` };
}

async function generateWithFal(prompt: string, size: string): Promise<ImageResult> {
  const res = await fetch('https://fal.run/fal-ai/flux/schnell', {
    method: 'POST',
    headers: { Authorization: `Key ${serverEnv.falKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, image_size: size }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!res.ok) throw new Error(`fal ${res.status}`);
  const data = (await res.json()) as { images?: { url?: string }[] };
  const url = data.images?.[0]?.url;
  if (!url) throw new Error('fal: no image in response');
  return { image: url };
}

async function generateWithTogether(prompt: string, size: string): Promise<ImageResult> {
  const res = await fetch('https://api.together.xyz/v1/images/generations', {
    method: 'POST',
    headers: { Authorization: `Bearer ${serverEnv.togetherKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'black-forest-labs/FLUX.1-schnell',
      prompt,
      width: size === '512x512' ? 512 : 1024,
      height: size === '512x512' ? 512 : 1024,
      steps: 4,
      n: 1,
      response_format: 'url',
    }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!res.ok) throw new Error(`together ${res.status}`);
  const data = (await res.json()) as { data?: { url?: string }[] };
  const url = data.data?.[0]?.url;
  if (!url) throw new Error('together: no image in response');
  return { image: url };
}

export async function POST(req: Request) {
  let charged = 0;
  let userId = '';
  try {
    const user = await requireUser();
    userId = user.id;
    enforceRateLimit(`image:${getIp(req)}`, 10, 60_000);
    enforceRateLimit(`image:u:${user.id}`, 10, 60_000);

    const body = await parseBody(req, schema);

    if (!providerConfigured()) {
      // friendly message, koi credits nahi kate
      return ok({ comingSoon: true, message: 'Image generation is coming soon.' });
    }

    const cost = serverEnv.imageCreditsCost;
    const balanceAfter = await debitWallet(user.id, cost, 'chat_spend', { note: `image: ${body.prompt.slice(0, 60)}` });
    charged = cost;

    const size = body.size ?? '1024x1024';
    let result: ImageResult;
    try {
      const p = serverEnv.imageProvider;
      result =
        p === 'cloudflare'
          ? await generateWithCloudflare(body.prompt)
          : p === 'fal'
            ? await generateWithFal(body.prompt, size)
            : await generateWithTogether(body.prompt, size);
    } catch (e) {
      // upstream fail — credits wapas
      await creditWallet(user.id, cost, 'refund', { note: 'image generation failed — refund' }).catch(() => undefined);
      charged = 0;
      console.error('[image] provider failed', e);
      throw new ApiError(502, 'Image generate nahi hua — credits wapas kar diye. Thodi der me try karein.');
    }

    return ok({ image: result.image, provider: serverEnv.imageProvider, credits: cost, balance: balanceAfter });
  } catch (e) {
    if (charged > 0 && userId) {
      await creditWallet(userId, charged, 'refund', { note: 'image generation failed — refund' }).catch(() => undefined);
    }
    return errorResponse(e);
  }
}
