'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

declare global {
  interface Window {
    loadPyodide?: (opts?: { indexURL?: string }) => Promise<PyodideAPI>;
  }
}

type PyodideAPI = {
  runPythonAsync: (code: string) => Promise<unknown>;
  setStdout: (opts: { batched: (s: string) => void }) => void;
  setStderr: (opts: { batched: (s: string) => void }) => void;
};

const PYODIDE_VERSION = '0.26.4';
const PYODIDE_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

let pyodidePromise: Promise<PyodideAPI> | null = null;

/** Pyodide sirf pehli baar "Run Python" dabane par load hota hai (lazy, browser me). */
function loadPyodideOnce(): Promise<PyodideAPI> {
  if (pyodidePromise) return pyodidePromise;
  pyodidePromise = new Promise<PyodideAPI>((resolve, reject) => {
    const boot = () => {
      if (!window.loadPyodide) {
        reject(new Error('Pyodide script load nahi hua'));
        return;
      }
      window.loadPyodide({ indexURL: PYODIDE_BASE }).then(resolve).catch(reject);
    };
    if (window.loadPyodide) {
      boot();
      return;
    }
    const s = document.createElement('script');
    s.src = `${PYODIDE_BASE}pyodide.js`;
    s.async = true;
    s.onload = boot;
    s.onerror = () => reject(new Error('Pyodide download nahi hua — internet check karo'));
    document.head.appendChild(s);
  }).catch((e) => {
    pyodidePromise = null;
    throw e;
  });
  return pyodidePromise;
}

export default function PythonRunner({ code, runSignal = 0 }: { code: string; runSignal?: number }) {
  const [state, setState] = useState<'idle' | 'loading' | 'running' | 'done' | 'error'>('idle');
  const [output, setOutput] = useState('');
  const [stderr, setStderr] = useState('');
  const [ms, setMs] = useState<number | null>(null);
  const outRef = useRef('');

  const run = useCallback(async () => {
    setState('loading');
    setOutput('');
    setStderr('');
    setMs(null);
    outRef.current = '';

    try {
      const py = await loadPyodideOnce();
      setState('running');

      let out = '';
      let err = '';
      py.setStdout({ batched: (s: string) => { out += s + '\n'; setOutput(out); } });
      py.setStderr({ batched: (s: string) => { err += s + '\n'; setStderr(err); } });

      const t0 = performance.now();
      try {
        await py.runPythonAsync(code);
      } catch (e) {
        err += (e instanceof Error ? e.message : String(e)) + '\n';
        setStderr(err);
      }
      setMs(Math.round(performance.now() - t0));
      setState('done');
    } catch (e) {
      setStderr(e instanceof Error ? e.message : String(e));
      setState('error');
    }
  }, [code]);

  // header ke "Run Python" button se trigger
  useEffect(() => {
    if (runSignal > 0) void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runSignal]);

  const clear = () => {
    setOutput('');
    setStderr('');
    setMs(null);
    setState('idle');
  };

  const busy = state === 'loading' || state === 'running';

  // Run button sirf code-block header me hai (compact). Yahan sirf output, Clear aur time.
  const hasSomething = state !== 'idle' || Boolean(output) || Boolean(stderr) || ms !== null;

  return (
    <div className="py-runner">
      {hasSomething && (
        <div className="py-runner-bar">
          {busy && <span className="py-runner-status" style={{ marginTop: 0 }}>{state === 'loading' ? 'Loading Python runtime…' : 'Running…'}</span>}
          {(output || stderr || state === 'done') && (
            <button className="btn btn-ghost btn-sm" onClick={clear} disabled={state === 'loading'}>
              <span className="material-symbols-rounded" style={{ fontSize: 16 }}>
                backspace
              </span>{' '}
              Clear
            </button>
          )}
          {ms !== null && <span className="tiny">⏱ {ms} ms</span>}
        </div>
      )}

      {state === 'loading' && <div className="py-runner-status">Loading Python runtime… (pehli baar thoda time lagta hai)</div>}

      {(output || stderr) && (
        <div className="py-runner-out">
          {output && (
            <div>
              <div className="py-runner-label">stdout</div>
              <pre className="py-runner-pre">{output}</pre>
            </div>
          )}
          {stderr && (
            <div>
              <div className="py-runner-label" style={{ color: 'var(--err)' }}>
                stderr
              </div>
              <pre className="py-runner-pre" style={{ color: 'var(--err)' }}>
                {stderr}
              </pre>
            </div>
          )}
        </div>
      )}
      {state === 'done' && !output && !stderr && <div className="py-runner-status">Program chal gaya — koi output nahi.</div>}
    </div>
  );
}
