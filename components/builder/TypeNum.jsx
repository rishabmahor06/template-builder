import { useEffect, useState } from 'react';

export default function TypeNum({ value, min = 0, max = 100, step = 1, unit = '', onChange }) {
  const num = Number(value) || 0;
  const [text, setText] = useState(String(num));
  useEffect(() => { setText(String(Number(value) || 0)); }, [value]);
  const clamp = (n) => Math.min(max, Math.max(min, Math.round(n * 100) / 100));
  const commit = (raw) => {
    const n = Number(String(raw).trim().replace(',', '.'));
    if (!Number.isFinite(n) || String(raw).trim() === '') return setText(String(num));
    const v = clamp(n);
    setText(String(v));
    if (v !== num) onChange(v);
  };
  const bump = (d) => commit(clamp(num + d));
  return (
    <span className="tnum">
      <input
        value={text}
        inputMode="decimal"
        onChange={(e) => setText(e.target.value.replace(/[^0-9.,-]/g, ''))}
        onBlur={(e) => commit(e.target.value)}
        onFocus={(e) => e.target.select()}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'ArrowUp') { e.preventDefault(); bump(step); }
          if (e.key === 'ArrowDown') { e.preventDefault(); bump(-step); }
        }}
      />
      {unit && <i>{unit}</i>}
    </span>
  );
}
