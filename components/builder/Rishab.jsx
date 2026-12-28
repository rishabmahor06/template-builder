'use client';

import { useEffect, useState } from 'react';
import Dashboard from './Dashboard.jsx';
import Editor from './Editor.jsx';
import * as store from './store.js';
import './styles.css';

const FONT_HREF = 'https://fonts.googleapis.com/css2?family=Public+Sans:wght@400;500;600;700;800&display=swap';

export default function Rishab() {
  const [route, setRoute] = useState({ page: 'list' });

  useEffect(() => {
    if (document.querySelector(`link[href="${FONT_HREF}"]`)) return;
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = FONT_HREF;
    document.head.appendChild(l);
  }, []);

  const back = () => setRoute({ page: 'list' });

  if (route.page === 'edit' && store.get(route.id)) {
    return (
      <div className="fixed inset-0 z-[70] bg-white">
        <div className="mc-root h-full">
          <Editor key={route.id} id={route.id} onBack={back} />
        </div>
      </div>
    );
  }

  return (
    <div className="mc-root min-h-dvh bg-[#fafbfc]">
      <Dashboard onOpen={(id) => setRoute({ page: 'edit', id })} />
    </div>
  );
}
