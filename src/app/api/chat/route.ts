import { createHash } from 'crypto';
import { prisma } from '@/lib/db';
import { ApiError, errorResponse, getIp, parseBody } from '@/lib/api';
import { chatSchema } from '@/lib/validation';
import { getCurrentUser } from '@/lib/auth';
import { chatCompletion, type ChatMessage } from '@/lib/zikriyon';
import { serverEnv } from '@/lib/env';
import { chatCost } from '@/lib/catalog';
import { debitWallet, getBalance } from '@/lib/credits';
import { mirrorChatToFirebase } from '@/lib/firebaseAdmin';
import { enforceRateLimit } from '@/lib/ratelimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Vercel: streaming answers need a long-lived function. 60s is the Hobby ceiling.
export const maxDuration = 60;

const MIN_CREDITS_TO_START = 5;

function sse(obj: unknown): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(obj)}\n\n`);
}

/** chars/4 ~ tokens. Naye messages pehle, phir agar jagah bachi to pehla user turn (goal) bhi. */
function packContext(all: { role: string; content: string }[], budgetTokens: number): ChatMessage[] {
  const est = (s: string) => Math.ceil(s.length / 4) + 4;
  const out: ChatMessage[] = [];
  let used = 0;
  // sabse naya message zaroor
  for (let i = all.length - 1; i >= 0; i--) {
    const m = all[i];
    const t = est(m.content);
    if (out.length > 0 && used + t > budgetTokens) break;
    out.unshift({ role: m.role as ChatMessage['role'], content: m.content });
    used += t;
  }
  // pehla user turn (original goal) — agar pehle se included nahi aur jagah hai
  const firstUserIdx = all.findIndex((m) => m.role === 'user');
  if (firstUserIdx >= 0) {
    const first = all[firstUserIdx];
    const included = out.some((m) => m.role === 'user' && m.content === first.content);
    if (!included) {
      const t = est(first.content);
      if (used + t <= budgetTokens) {
        out.unshift({ role: 'user', content: first.content });
        used += t;
      }
    }
  }
  return out;
}

/** Adhoora stream (timeout / stop) ho to bhi markdown na toote — khuli ``` fence band kar do. */
function closeFence(text: string): string {
  const fences = (text.match(/```/g) || []).length;
  return fences % 2 === 1 ? `${text}\n\`\`\`` : text;
}

export async function POST(req: Request) {
  let user: Awaited<ReturnType<typeof getCurrentUser>> = null;
  try {
    user = await getCurrentUser();
    const ip = getIp(req);

    if (user) enforceRateLimit(`chat:u:${user.id}`, 20, 60_000);
    else enforceRateLimit(`chat:g:${ip}`, 5, 60_000);

    const body = await parseBody(req, chatSchema);
    const model = body.model?.trim() || serverEnv.model;

    /* ---------- guest free quota (DB-backed, per IP+UA per UTC day) ---------- */
    let guestKey: string | null = null;
    let guestRemaining = 0;
    if (!user) {
      const ua = req.headers.get('user-agent') ?? 'unknown';
      guestKey = createHash('sha256').update(`${ip}|${ua}`).digest('hex').slice(0, 40);
      const day = new Date().toISOString().slice(0, 10);
      const limit = serverEnv.guestDailyMessages;
      const row = await prisma.guestQuota.findUnique({ where: { guestKey_day: { guestKey, day } } });
      if ((row?.count ?? 0) >= limit) {
        throw new ApiError(
          429,
          `You have used all ${limit} free guest messages for today. Create a free account to keep chatting — it comes with ${serverEnv.signupBonus} ZIK Credits.`,
          { code: 'guest_quota_exhausted', limit },
        );
      }
      await prisma.guestQuota.upsert({
        where: { guestKey_day: { guestKey, day } },
        update: { count: { increment: 1 } },
        create: { guestKey, day, count: 1 },
      });
      guestRemaining = Math.max(0, limit - ((row?.count ?? 0) + 1));
    } else {
      const balance = await getBalance(user.id);
      if (balance < MIN_CREDITS_TO_START) {
        throw new ApiError(402, `You need at least ${MIN_CREDITS_TO_START} ZIK Credits to chat. Your balance is ${balance}.`, {
          code: 'insufficient_credits',
          balance,
        });
      }
    }

    /* ---------- incognito: kuch bhi save nahi hota (na Postgres, na Firebase) ---------- */
    const incognito = body.incognito === true;

    /* ---------- conversation + history ---------- */
    let conversationId = incognito ? null : (body.conversationId ?? null);
    // Continue generating: naya message nahi — pichhle assistant message me hi append hoga
    let continueTarget: { id: string; content: string } | null = null;
    if (user && !incognito) {
      if (conversationId) {
        const existing = await prisma.conversation.findFirst({ where: { id: conversationId, userId: user.id } });
        if (!existing) throw new ApiError(404, 'Conversation not found.');
      } else {
        const title = body.message.replace(/\s+/g, ' ').slice(0, 60);
        let projectId: string | null = null;
        if (body.projectId) {
          const proj = await prisma.project.findFirst({ where: { id: body.projectId, userId: user.id } });
          projectId = proj?.id ?? null;
        }
        const created = await prisma.conversation.create({ data: { userId: user.id, title, model, projectId } });
        conversationId = created.id;
      }
      if (body.continue && conversationId) {
        const last = await prisma.message.findFirst({
          where: { conversationId, role: 'assistant' },
          orderBy: { createdAt: 'desc' },
          select: { id: true, content: true },
        });
        if (last) continueTarget = { id: last.id, content: last.content };
      }
      if (!continueTarget) {
        await prisma.message.create({
          data: { conversationId, userId: user.id, role: 'user', content: body.message },
        });
      }
    }

    /* ---------- context packing: token budget ke andar jitni chat fit ho ---------- */
    let priorMessages: ChatMessage[] = [{ role: 'user' as const, content: body.message }];
    if (incognito) {
      // Incognito me DB history nahi hai — client apne messages bhejta hai
      const hist = (body.history ?? []).map((m) => ({ role: m.role as ChatMessage['role'], content: m.content }));
      priorMessages = packContext([...hist, { role: 'user', content: body.message }], serverEnv.contextTokenBudget);
    } else if (conversationId && user) {
      const all = await prisma.message.findMany({
        where: { conversationId },
        orderBy: { createdAt: 'asc' },
        select: { role: true, content: true },
      });
      priorMessages = packContext(all as { role: string; content: string }[], serverEnv.contextTokenBudget);
      if (continueTarget) {
        priorMessages = [...priorMessages, { role: 'user', content: body.message }];
      }
    }

    // User ki custom instructions (Settings drawer) — system prompt me jud jaati hain
    const sysParts: string[] = [];
    if (body.system) sysParts.push(body.system);
    if (user?.customInstructions) sysParts.push(user.customInstructions);
    const messages: ChatMessage[] = sysParts.length
      ? [{ role: 'system', content: sysParts.join('\n\n') }, ...priorMessages]
      : priorMessages;

    const startedAt = Date.now();
    const upstreamAbort = new AbortController();
    const onClientAbort = () => upstreamAbort.abort();
    req.signal.addEventListener('abort', onClientAbort);

    let upstream: Response;
    try {
      upstream = await chatCompletion({
        model,
        messages,
        stream: true,
        max_tokens: serverEnv.maxOutputTokens,
        signal: upstreamAbort.signal,
      });
    } catch (e) {
      req.signal.removeEventListener('abort', onClientAbort);
      await logUsage({ userId: user?.id, conversationId, model, credits: 0, latencyMs: Date.now() - startedAt, status: 'upstream_error', error: e instanceof Error ? e.message : String(e) });
      return errorResponse(e);
    }

    if (!upstream.ok) {
      const text = await upstream.text().catch(() => '');
      let message = text.slice(0, 600) || upstream.statusText;
      try {
        const j = JSON.parse(text) as Record<string, unknown>;
        const m = j.error ?? j.detail ?? j.message;
        if (typeof m === 'string') message = m;
        else if (m) message = JSON.stringify(m);
      } catch {
        /* plain text error */
      }
      await logUsage({
        userId: user?.id,
        conversationId,
        model,
        credits: 0,
        latencyMs: Date.now() - startedAt,
        status: 'upstream_error',
        error: `${upstream.status} ${message.slice(0, 120)}`,
      });
      console.error('[chat] gateway replied', upstream.status, message);
      // User ko sirf saaf line — status/host details server log me rehti hain.
      const loadingModel = upstream.status === 503 && /loading\s+model/i.test(message);
      const friendly = loadingModel
        ? 'AI model is starting up — please try again in 30 seconds.'
        : upstream.status >= 500
          ? 'Server down — thodi der me dobara try karein.'
          : upstream.status === 429
            ? 'Abhi bahut load hai — thodi der baad try karein.'
            : 'AI service abhi jawab nahi de raha — thodi der baad try karein.';
      return Response.json({ error: friendly, code: 'upstream_error' }, { status: 502 });
    }

    const contentType = upstream.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let text = '';
        let promptTokens = 0;
        let completionTokens = 0;
        let aborted = false;
        const push = (o: unknown) => controller.enqueue(sse(o));

        // Stream ke bahar declare — finally block me bhi chahiye
        let assistantMsgId: string | null = null;
        // Continue mode me purana content bhi isi row me rehta hai — text sirf naya hissa hai
        const baseText = continueTarget?.content ?? '';
        let lastFlush = Date.now();
        let flushedLen = 0;
        let savedFinal = false;
        let finishReason: string | null = null;

        const flush = async (final = false) => {
          if (!assistantMsgId) return;
          if (!final && text.length === flushedLen) return;
          flushedLen = text.length;
          try {
            await prisma.message.update({
              where: { id: assistantMsgId },
              data: { content: closeFence(baseText + text) },
            });
          } catch (e) {
            console.error('[chat] flush failed', e);
          }
        };

        try {
          push({ type: 'meta', conversationId, model, guestRemaining: user ? undefined : guestRemaining });

          // Assistant row pehle hi bana dete hain — stream beech me toot jaye to bhi content save rahe.
          if (user && conversationId) {
            if (continueTarget) {
              assistantMsgId = continueTarget.id; // wahi row, aage append
            } else {
              try {
                const row = await prisma.message.create({
                  data: { conversationId, userId: user.id, role: 'assistant', content: '', model },
                });
                assistantMsgId = row.id;
              } catch (e) {
                console.error('[chat] assistant row create failed', e);
              }
            }
          }

          if (isJson) {
            const data = (await upstream.json()) as {
              choices?: { message?: { content?: string }; finish_reason?: string | null }[];
              usage?: { prompt_tokens?: number; completion_tokens?: number };
            };
            text = data.choices?.[0]?.message?.content ?? '';
            finishReason = data.choices?.[0]?.finish_reason ?? null;
            promptTokens = data.usage?.prompt_tokens ?? 0;
            completionTokens = data.usage?.completion_tokens ?? 0;
            if (text) push({ type: 'delta', text });
            await flush(true);
          } else if (upstream.body) {
            const reader = upstream.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';
            for (;;) {
              const { done, value } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });
              const parts = buffer.split('\n\n');
              buffer = parts.pop() ?? '';
              for (const part of parts) {
                for (const line of part.split('\n')) {
                  const trimmed = line.trim();
                  if (!trimmed.startsWith('data:')) continue;
                  const payload = trimmed.slice(5).trim();
                  if (!payload || payload === '[DONE]') continue;
                  try {
                    const chunk = JSON.parse(payload) as {
                      choices?: {
                        delta?: { content?: string };
                        message?: { content?: string };
                        finish_reason?: string | null;
                      }[];
                      usage?: { prompt_tokens?: number; completion_tokens?: number };
                    };
                    if (chunk.choices?.[0]?.finish_reason) finishReason = chunk.choices[0].finish_reason;
                    const delta = chunk.choices?.[0]?.delta?.content ?? chunk.choices?.[0]?.message?.content ?? '';
                    if (delta) {
                      text += delta;
                      push({ type: 'delta', text: delta });
                      if (assistantMsgId && Date.now() - lastFlush > 1800) {
                        lastFlush = Date.now();
                        await flush();
                      }
                    }
                    if (chunk.usage) {
                      promptTokens = chunk.usage.prompt_tokens ?? promptTokens;
                      completionTokens = chunk.usage.completion_tokens ?? completionTokens;
                    }
                  } catch {
                    /* keep-alive or partial frame — ignore */
                  }
                }
              }
            }
          }

          const promptChars = messages.reduce((n, m) => n + m.content.length, 0);
          const cost = chatCost(model, promptChars, text.length);
          if (!promptTokens) promptTokens = Math.ceil(promptChars / 4);
          if (!completionTokens) completionTokens = Math.ceil(text.length / 4);

          let charged = 0;
          let balance: number | null = null;
          if (user) {
            const current = await getBalance(user.id);
            charged = Math.min(cost, current);
            if (charged > 0) {
              balance = await debitWallet(user.id, charged, 'chat_spend', {
                refId: conversationId ?? undefined,
                note: `${model} · ${promptTokens}+${completionTokens} tokens`,
              });
            } else {
              balance = current;
            }
            if (conversationId) {
              const finalText = closeFence(baseText + text);
              if (assistantMsgId) {
                await prisma.message.update({
                  where: { id: assistantMsgId },
                  data: { content: finalText, promptTokens, completionTokens, credits: charged },
                });
              } else {
                await prisma.message.create({
                  data: {
                    conversationId,
                    userId: user.id,
                    role: 'assistant',
                    content: finalText,
                    model,
                    promptTokens,
                    completionTokens,
                    credits: charged,
                  },
                });
              }
              savedFinal = true;
              await prisma.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
            }
          }

          await logUsage({
            userId: user?.id,
            conversationId,
            model,
            promptTokens,
            completionTokens,
            credits: charged,
            latencyMs: Date.now() - startedAt,
            status: 'ok',
          });

          push({
            type: 'done',
            conversationId,
            model,
            credits: charged,
            balance,
            usage: { promptTokens, completionTokens },
            finishReason,
            guestRemaining: user ? undefined : guestRemaining,
          });
        } catch (e) {
          aborted = true;
          finishReason = finishReason ?? 'timeout';
          const message = e instanceof Error ? e.message : String(e);
          try {
            push({ type: 'error', message: abortedByClient(req) ? 'Stopped by you.' : message });
          } catch {
            /* controller already closed */
          }
          await logUsage({
            userId: user?.id,
            conversationId,
            model,
            credits: 0,
            latencyMs: Date.now() - startedAt,
            status: 'aborted',
            error: message,
          }).catch(() => undefined);
        } finally {
          // Stream timeout / stop / disconnect — jo bhi text aaya wo save karo (adhoora hi sahi)
          if (!savedFinal && assistantMsgId) {
            await flush(true).catch(() => undefined);
          }
          // Firebase mirror (Firestore + RTDB) — best-effort, har case me
          if (user && conversationId && assistantMsgId) {
            try {
              const conv = await prisma.conversation.findUnique({
                where: { id: conversationId },
                select: { id: true, title: true, model: true, updatedAt: true },
              });
              const allMsgs = await prisma.message.findMany({
                where: { conversationId },
                orderBy: { createdAt: 'asc' },
                select: { id: true, role: true, content: true, createdAt: true, credits: true },
              });
              if (conv) await mirrorChatToFirebase(user.id, conv, allMsgs).catch(() => undefined);
            } catch (err) {
              console.error('[chat] firebase mirror failed', err);
            }
          }
          req.signal.removeEventListener('abort', onClientAbort);
          try {
            controller.close();
          } catch {
            /* already closed */
          }
        }
      },
      cancel() {
        upstreamAbort.abort();
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch (e) {
    return errorResponse(e);
  }
}

function abortedByClient(req: Request): boolean {
  return req.signal.aborted;
}

async function logUsage(input: {
  userId?: string;
  conversationId?: string | null;
  model: string;
  promptTokens?: number;
  completionTokens?: number;
  credits: number;
  latencyMs: number;
  status: string;
  error?: string;
}) {
  try {
    await prisma.usageLog.create({
      data: {
        userId: input.userId ?? null,
        conversationId: input.conversationId ?? null,
        model: input.model,
        promptTokens: input.promptTokens ?? 0,
        completionTokens: input.completionTokens ?? 0,
        credits: input.credits,
        latencyMs: input.latencyMs,
        status: input.status,
        error: input.error?.slice(0, 500) ?? null,
      },
    });
  } catch (e) {
    console.error('[chat] usage log failed', e);
  }
}
