import { useEffect, useMemo, useRef, useState } from 'react';
import { MdArrowBack, MdClose, MdCloudUpload, MdCode, MdContentCopy, MdEditNote, MdInsertDriveFile, MdSpaceDashboard, MdCheckCircle, MdDesktopWindows, MdPhoneIphone } from 'react-icons/md';
import { templateHtml } from './render.js';
import { STARTERS } from './starters.js';
import * as store from './store.js';
import { createTemplate } from './model.js';
import { importHtml } from './htmlImport.js';

const METHODS = [
  { id: 'upload', title: 'Upload HTML', text: 'Upload your existing HTML file to start designing instantly.', Icon: MdCode },
  { id: 'paste', title: 'Paste in Code', text: 'Directly paste your custom HTML code and make quick edits.', Icon: MdContentCopy },
  { id: 'prebuilt', title: 'Use Prebuilt', text: 'Select a ready-made template to start quickly.', Icon: MdSpaceDashboard },
  { id: 'blank', title: 'Start Blank', text: 'Open an empty template and build it from scratch.', Icon: MdInsertDriveFile },
];

const nameFromFile = (n) => n.replace(/\.html?$/i, '').replace(/[-_]+/g, ' ').trim();

async function fromHtml(code, name, onProgress) {
  const t = createTemplate(name.trim() || 'Untitled template');
  const { settings, rows } = await importHtml(code, t.settings, { onProgress });
  Object.assign(t, { settings, rows });
  return t;
}

function useImport(onOpen) {
  const [busy, setBusy] = useState(false);
  const run = async (code, name) => {
    if (busy) return;
    setBusy('Converting HTML into blocks…');
    try {
      onOpen(await fromHtml(code, name, (text, pct) => setBusy(`${text} ${pct}%`)));
    } finally {
      setBusy(false);
    }
  };
  return [busy, run];
}

function freshCopy(t, name) {
  const copy = structuredClone(t);
  ['serverId', 'serverUpdatedAt', 'syncedAt', 'mcTemplateId', 'updatedAt'].forEach((k) => delete copy[k]);
  return { ...copy, id: Math.random().toString(36).slice(2, 10), name };
}

function BackBtn({ onClick }) {
  return (
    <button onClick={onClick} className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 text-[14px] font-medium text-zinc-800 hover:bg-zinc-50">
      <MdArrowBack size={16} /> Back
    </button>
  );
}

function OpenBtn({ disabled, busy, onClick }) {
  return (
    <button
      disabled={disabled || busy}
      onClick={onClick}
      className={`flex h-12 w-full items-center justify-center gap-2 rounded-lg text-[15px] font-semibold text-white transition-colors disabled:cursor-not-allowed ${busy ? 'bg-[#2ca437]' : 'bg-[#2ca437] hover:bg-[#25912f] disabled:bg-zinc-400'}`}
    >
      {busy ? (
        <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> {typeof busy === 'string' ? busy : 'Converting HTML into blocks…'}</>
      ) : (
        <><MdEditNote size={19} /> Open in editor</>
      )}
    </button>
  );
}

function NameInput({ value, onChange }) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Enter Template name"
      maxLength={255}
      className="h-12 w-full rounded-lg border border-zinc-200 bg-white px-4 text-[14px] outline-none placeholder:text-zinc-400 focus:border-[#2ca437]"
    />
  );
}

function UploadStep({ onBack, onOpen }) {
  const [file, setFile] = useState(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');
  const input = useRef(null);
  const [busy, run] = useImport(onOpen);

  const take = (f) => {
    if (!f) return;
    if (!/\.html?$/i.test(f.name) && f.type !== 'text/html') {
      setError('Only html files are allowed');
      return;
    }
    setError('');
    f.text().then((txt) => {
      setFile(f);
      setCode(txt);
      if (!name) setName(nameFromFile(f.name));
    });
  };

  return (
    <div className="mx-auto w-full max-w-[770px] px-5 py-12">
      <BackBtn onClick={onBack} />
      <h2 className="mt-8 text-[26px] font-extrabold text-zinc-900">Upload Template</h2>
      <p className="mt-2 text-[14px] text-zinc-500">Only html files are allowed</p>
      <div
        onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files?.[0]); }}
        className={`mt-6 flex h-[300px] cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border border-dashed transition-colors ${
          over ? 'border-[#2ca437] bg-green-50' : 'border-zinc-200 bg-zinc-100/70 hover:bg-zinc-100'
        }`}
      >
        {file ? (
          <>
            <MdCheckCircle size={38} className="text-[#2ca437]" />
            <p className="text-[15px] font-medium text-zinc-800">{file.name}</p>
            <p className="text-[12.5px] text-zinc-500">{(file.size / 1024).toFixed(1)} KB · click to choose another file</p>
          </>
        ) : (
          <>
            <MdCloudUpload size={38} className="text-zinc-400" />
            <p className="text-[16px] text-zinc-900">Drag your file or browse</p>
          </>
        )}
        <input ref={input} type="file" accept=".html,.htm,text/html" hidden onChange={(e) => take(e.target.files?.[0])} />
      </div>
      {error && <p className="mt-2 text-[13px] text-red-600">{error}</p>}
      <div className="mt-6 space-y-6">
        <NameInput value={name} onChange={setName} />
        <OpenBtn disabled={!code.trim() || !name.trim()} busy={busy} onClick={() => run(code, name)} />
      </div>
    </div>
  );
}

function Preview({ code }) {
  const [html, setHtml] = useState(code);
  const [device, setDevice] = useState('desktop');

  useEffect(() => {
    const t = setTimeout(() => setHtml(code), 300);
    return () => clearTimeout(t);
  }, [code]);

  const tab = (id, Icon, label) => (
    <button
      onClick={() => setDevice(id)}
      className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[12.5px] font-semibold transition-colors ${
        device === id ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-800'
      }`}
    >
      <Icon size={15} /> {label}
    </button>
  );

  return (
    <div className="flex h-[520px] flex-col overflow-hidden rounded-lg border border-zinc-200 bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-3 py-2">
        <span className="text-[13px] font-bold text-zinc-800">Preview</span>
        <div className="flex gap-1 rounded-lg bg-zinc-100 p-1">
          {tab('desktop', MdDesktopWindows, 'Desktop')}
          {tab('mobile', MdPhoneIphone, 'Mobile')}
        </div>
      </div>
      <div className="flex flex-1 justify-center overflow-hidden bg-zinc-100">
        {html.trim() ? (
          <iframe
            title="Preview"
            srcDoc={html}
            sandbox=""
            className="h-full border-0 bg-white transition-[width] duration-200"
            style={{ width: device === 'mobile' ? 375 : '100%' }}
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 text-zinc-400">
            <MdCode size={34} />
            <p className="text-[13px]">Paste HTML on the left to see the preview</p>
          </div>
        )}
      </div>
    </div>
  );
}

function PasteStep({ onBack, onOpen }) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const gutter = useRef(null);
  const [busy, run] = useImport(onOpen);
  const lines = Math.max(1, code.split('\n').length);

  return (
    <div className="mx-auto w-full max-w-[1320px] px-5 py-12">
      <BackBtn onClick={onBack} />
      <h2 className="mt-8 text-[26px] font-extrabold text-zinc-900">Paste in Code</h2>
      <p className="mt-2 text-[14px] text-zinc-500">Paste your HTML code on the left and check the preview on the right.</p>
      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
      <div className="flex h-[520px] overflow-hidden rounded-lg bg-[#282c34] font-mono text-[13px] leading-[20px]">
        <div ref={gutter} className="shrink-0 select-none overflow-hidden py-3 pl-3 pr-3 text-right text-[#636d83]">
          {Array.from({ length: lines }, (_, i) => <div key={i}>{i + 1}</div>)}
        </div>
        <textarea
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onScroll={(e) => { if (gutter.current) gutter.current.scrollTop = e.target.scrollTop; }}
          spellCheck={false}
          autoFocus
          wrap="off"
          className="h-full flex-1 resize-none bg-transparent py-3 pr-3 text-[#abb2bf] caret-white outline-none"
          style={{ color: '#abb2bf' }}
        />
      </div>
      <Preview code={code} />
      </div>
      <div className="mx-auto mt-6 max-w-[770px] space-y-6">
        <NameInput value={name} onChange={setName} />
        <OpenBtn disabled={!code.trim() || !name.trim()} busy={busy} onClick={() => run(code, name)} />
      </div>
    </div>
  );
}

function Thumb({ html, title }) {
  return (
    <div className="relative h-[470px] overflow-hidden rounded-2xl bg-zinc-200/70">
      <iframe
        title={title}
        srcDoc={html}
        tabIndex={-1}
        className="pointer-events-none absolute left-1/2 top-0 h-[1000px] w-[600px] border-0"
        style={{ transform: 'translateX(-50%) scale(0.5)', transformOrigin: 'top center' }}
      />
    </div>
  );
}

function Library({ onClose, onPick }) {
  const items = useMemo(() => {
    const starters = STARTERS.filter((s) => s.name !== 'Blank').map((s) => {
      const t = s.make();
      return { key: `starter:${s.name}`, name: s.name, tpl: t, html: templateHtml(t) };
    });
    const saved = store.list().map((t) => ({ key: t.id, name: t.name, tpl: t, html: templateHtml(t) }));
    return [...saved, ...starters];
  }, []);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-zinc-900/30 p-3 sm:p-8" onMouseDown={onClose}>
      <div className="flex h-full max-h-[760px] w-full max-w-[1340px] flex-col rounded-xl bg-white shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4 px-6 pb-4 pt-6">
          <div>
            <h3 className="text-[18px] font-extrabold text-zinc-900">Templates Library</h3>
            <p className="mt-1 text-[14px] text-zinc-500">Choose a template from the templates library and start editing instantly.</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-zinc-700 hover:bg-zinc-100"><MdClose size={22} /></button>
        </div>
        <div className="grid flex-1 grid-cols-1 gap-x-7 gap-y-6 overflow-y-auto px-6 pb-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((it) => (
            <button key={it.key} onClick={() => onPick(it)} className="group text-left">
              <div className="rounded-2xl ring-2 ring-transparent transition-all group-hover:ring-[#2ca437]">
                <Thumb html={it.html} title={it.name} />
              </div>
              <p className="mt-3 truncate text-center text-[14px] font-medium text-zinc-900">{it.name}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function NewTemplate({ onCancel, onOpen }) {
  const [method, setMethod] = useState('upload');
  const [step, setStep] = useState('choose');

  const open = (t) => onOpen(store.create(t).id);

  const proceed = () => {
    if (method === 'blank') return open(createTemplate('Untitled template'));
    setStep(method);
  };

  if (step === 'upload') return <UploadStep onBack={() => setStep('choose')} onOpen={open} />;
  if (step === 'paste') return <PasteStep onBack={() => setStep('choose')} onOpen={open} />;

  return (
    <div className="mx-auto w-full max-w-[1000px] px-5 py-12 text-center">
      <div className="mb-2 text-left">
        <BackBtn onClick={onCancel} />
      </div>
      <h2 className="text-[26px] font-extrabold text-zinc-950 sm:text-[30px]">Start your template using various methods</h2>
      <p className="mt-3 text-[14px] text-zinc-800">Upload your HTML, paste code, pick a prebuilt template or start from a blank canvas.</p>
      <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {METHODS.map(({ id, title, text, Icon }) => {
          const on = method === id;
          return (
            <button
              key={id}
              onClick={() => setMethod(id)}
              onDoubleClick={() => { setMethod(id); if (id === 'blank') open(createTemplate('Untitled template')); else setStep(id); }}
              className={`flex flex-col items-center rounded-xl border bg-white px-5 pb-7 pt-7 transition-all duration-200 ${on ? '-translate-y-1 border-[#2ca437] shadow-[0_14px_34px_-10px_rgba(16,24,40,0.28)] ring-1 ring-[#2ca437]/30' : 'border-zinc-200 hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-md'}`}
            >
              <span className={`flex h-[70px] w-[70px] items-center justify-center rounded-lg transition-colors ${on ? 'bg-green-50 text-[#2ca437]' : 'bg-zinc-100 text-zinc-500'}`}>
                <Icon size={34} />
              </span>
              <span className="mt-8 text-[19px] font-bold text-zinc-950">{title}</span>
              <span className="mt-3 min-h-[60px] text-[14px] leading-[20px] text-zinc-800">{text}</span>
              <span className={`mt-5 flex h-[17px] w-[17px] items-center justify-center rounded-full ${on ? 'bg-[#3aa776]' : 'border-[3px] border-zinc-400'}`} />
            </button>
          );
        })}
      </div>
      <button
        onClick={proceed}
        className="mx-auto mt-20 flex h-12 w-full max-w-[400px] items-center justify-center rounded-md bg-[#2ca437] text-[15px] font-semibold text-white transition-colors hover:bg-[#25912f]"
      >
        Continue
      </button>
      {step === 'prebuilt' && (
        <Library
          onClose={() => setStep('choose')}
          onPick={(it) => open(freshCopy(it.tpl, it.name))}
        />
      )}
    </div>
  );
}
