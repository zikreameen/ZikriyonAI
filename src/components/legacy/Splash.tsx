'use client';

import { useEffect, useState } from 'react';

export default function Splash() {
  const [hide, setHide] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setHide(true), 900);
    return () => clearTimeout(t);
  }, []);

  return (
    <div id="splash" className={hide ? 'hide' : ''}>
      <img src="/zikriyon.png" className="zikriyon-logo" alt="Zikriyon AI" />
      <h1>Zikriyon AI</h1>
      <p>The Element of Intelligence</p>
    </div>
  );
}
