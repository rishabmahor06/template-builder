import { useRef, useState } from 'react';

export async function readClipboard() {
  if (!navigator.clipboard?.readText) throw new Error('blocked');
  return navigator.clipboard.readText();
}

export async function writeClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
}

export function useFlash() {
  const [msg, setMsg] = useState(null);
  const t = useRef(null);
  const flash = (text, tone = 'ok') => {
    clearTimeout(t.current);
    setMsg({ text, tone });
    t.current = setTimeout(() => setMsg(null), 1800);
  };
  return [msg, flash];
}

export function CodeArea({ value, onChange, readOnly = false, height = 360, autoFocus = false, taRef }) {
  const gutter = useRef(null);
  const own = useRef(null);
  const ref = taRef || own;
  const lines = Math.max(1, String(value || '').split('\n').length);
  return (
    <div className="code-box-area" style={{ height }}>
      <div ref={gutter} className="code-box-gutter" aria-hidden="true">
        {Array.from({ length: lines }, (_, i) => <div key={i}>{i + 1}</div>)}
      </div>
      <textarea
        ref={ref}
        value={value}
        readOnly={readOnly}
        autoFocus={autoFocus}
        spellCheck={false}
        wrap="off"
        onChange={(e) => onChange?.(e.target.value)}
        onScroll={(e) => { if (gutter.current) gutter.current.scrollTop = e.target.scrollTop; }}
        onKeyDown={(e) => {
          if (e.key !== 'Tab' || readOnly) return;
          e.preventDefault();
          const el = e.target;
          const { selectionStart: a, selectionEnd: b } = el;
          const next = `${el.value.slice(0, a)}  ${el.value.slice(b)}`;
          onChange?.(next);
          requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = a + 2; });
        }}
      />
    </div>
  );
}

export default function CodeBox({ value, onChange, label = 'HTML code', height = 300 }) {
  const ta = useRef(null);
  const [msg, flash] = useFlash();

  const copy = async () => {
    await writeClipboard(value || '');
    flash('Copied');
  };
  const paste = async () => {
    try {
      const text = await readClipboard();
      if (!text) return flash('Clipboard is empty', 'err');
      onChange(text);
      flash('Pasted');
    } catch {
      ta.current?.focus();
      ta.current?.select();
      flash('Press Ctrl+V to paste', 'err');
    }
  };

  return (
    <div className="code-box">
      <div className="code-box-head">
        <span>{label}</span>
        <div className="code-box-actions">
          {msg && <em className={msg.tone}>{msg.text}</em>}
          <button onClick={copy} title="Copy code">Copy</button>
          <button onClick={paste} title="Replace with clipboard">Paste</button>
          <button onClick={() => { onChange(''); ta.current?.focus(); }} title="Clear">Clear</button>
        </div>
      </div>
      <CodeArea value={value} onChange={onChange} height={height} taRef={ta} />
    </div>
  );
}
