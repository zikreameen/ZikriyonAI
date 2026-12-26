import { notFound } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '@/lib/db';
import Markdown from '@/components/legacy/Markdown';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Shared chat · Zikriyon AI' };

export default async function SharedChat({ params }: { params: { token: string } }) {
  const conv = await prisma.conversation.findFirst({
    where: { shareToken: params.token },
    select: { id: true, title: true, createdAt: true },
  });
  if (!conv) notFound();

  const messages = await prisma.message.findMany({
    where: { conversationId: conv.id, role: { in: ['user', 'assistant'] } },
    orderBy: { createdAt: 'asc' },
    select: { id: true, role: true, content: true },
  });

  return (
    <main className="container" id="container" style={{ maxWidth: 820, margin: '0 auto' }}>
      <div className="zik-hero" style={{ marginBottom: 14 }}>
        <small>Shared chat</small>
        <div className="big" style={{ fontSize: '1.4rem' }}>
          {conv.title}
        </div>
        <small style={{ textTransform: 'none', letterSpacing: 0 }}>
          Read-only · {new Date(conv.createdAt).toLocaleDateString('en-IN')} · Zikriyon AI
        </small>
      </div>

      <div className="chats-container" id="chats-container">
        {messages.map((m) =>
          m.role === 'user' ? (
            <div className="message user-message" key={m.id}>
              <div className="msg-bubble">
                <div className="msg-content" style={{ whiteSpace: 'pre-wrap' }}>
                  {m.content}
                </div>
              </div>
            </div>
          ) : (
            <div className="message bot-message" key={m.id}>
              <img className="avatar zikriyon-logo" src="/zikriyon.png" alt="Zikriyon" />
              <div className="bot-wrap">
                <div className="msg-bubble">
                  <div className="msg-content">
                    <Markdown>{m.content ?? ''}</Markdown>
                  </div>
                </div>
              </div>
            </div>
          ),
        )}
      </div>

      <div style={{ margin: '22px 0 30px', textAlign: 'center' }}>
        <p className="muted" style={{ marginBottom: 10 }}>
          Ye chat Zikriyon AI par share ki gayi hai — read-only.
        </p>
        <Link className="btn btn-primary" href="/">
          <span className="material-symbols-rounded">auto_awesome</span> Try ZikriyonAI
        </Link>
      </div>
    </main>
  );
}
