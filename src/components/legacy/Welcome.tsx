'use client';

export const SUGGESTIONS = [
  { prompt: 'Explain quantum computing in simple terms with an analogy.', icon: 'lightbulb', title: 'Explain a concept', sub: 'Quantum computing, simplified' },
  { prompt: 'Write a Python function that sorts a list of dictionaries by a given key.', icon: 'code', title: 'Write some code', sub: 'Python sorting helper' },
  { prompt: 'Create a modern responsive landing page with HTML and CSS. Include a hero section and a feature grid.', icon: 'web', title: 'Build a web page', sub: 'Responsive landing page' },
  { prompt: 'Give me 5 creative ideas for a productivity app that uses AI.', icon: 'auto_awesome', title: 'Brainstorm ideas', sub: 'AI productivity concepts' },
];

export default function Welcome({ onPick }: { onPick: (prompt: string) => void }) {
  return (
    <section className="welcome" id="welcome">
      <div className="orb">
        <img src="/zikriyon.png" className="zikriyon-logo" alt="Zikriyon AI" />
      </div>
      <h1>Zikriyon AI</h1>
      <p className="sub">
        Your intelligent assistant for writing, coding, analysis and creative work. Ask anything — in any language.
      </p>
      <div className="badge">
        <span className="pulse" /> Online &amp; Ready
      </div>

      <div className="suggestions" id="suggestions">
        {SUGGESTIONS.map((s) => (
          <button key={s.title} className="suggestion" data-prompt={s.prompt} onClick={() => onPick(s.prompt)}>
            <div className="ico">
              <span className="material-symbols-rounded">{s.icon}</span>
            </div>
            <div>
              <b>{s.title}</b>
              <small>{s.sub}</small>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
