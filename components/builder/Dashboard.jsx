import { useEffect, useState } from 'react';
import Icon, { Logo } from './icons.jsx';
import { templateHtml } from './render.js';
import * as store from './store.js';
import NewTemplate from './NewTemplate.jsx';
import { useConfirm } from './ConfirmDialog.jsx';

export default function Dashboard({ onOpen }) {
  const [list, setList] = useState(store.list);
  const [creating, setCreating] = useState(false);
  const refresh = () => setList(store.list());
  const [confirm, confirmDialog] = useConfirm();

  useEffect(() => {
    refresh();
    const off = store.onChange(() => refresh());
    return () => { off(); };
  }, []);

  const del = async (t) => {
    const ok = await confirm({
      tone: 'danger',
      title: 'Delete this template?',
      message: <><b className="text-zinc-800">{t.name}</b> will be deleted from this browser. This cannot be undone.</>,
      confirmLabel: 'Delete template',
      busyLabel: 'Deleting…',
      onConfirm: () => store.remove(t.id),
    });
    if (ok) refresh();
  };

  return (
    <div className="dash">
      <header className="header">
        <div className="h-left"><Logo /></div>
        <div className="h-right">
          <button className="btn export" onClick={() => setCreating(true)}><Icon name="plus" size={16} /> New template</button>
          
        </div>
      </header>
      {creating ? (
        <NewTemplate onCancel={() => setCreating(false)} onOpen={onOpen} />
      ) : (
      <main className="dash-main">
        <h1>
          My Templates
          <span className="dash-sync">Saved in this browser</span>
        </h1>
        {list.length === 0 && <p className="hint">No templates yet. Click “New template” to start.</p>}
        <div className="tpl-grid">
          {list.map((t) => (
            <div key={t.id} className="tpl-card">
              <div className="thumb" onClick={() => onOpen(t.id)}><iframe title={t.name} srcDoc={templateHtml(t)} tabIndex={-1} /></div>
              <div className="tpl-info">
                <div>
                  <b onClick={() => onOpen(t.id)}>{t.name}</b>
                  <span>Edited {new Date(t.updatedAt).toLocaleString()}</span>
                </div>
                <div className="tpl-actions">
                  <button title="Duplicate" onClick={() => { store.duplicate(t.id); refresh(); }}><Icon name="copy" size={16} /></button>
                  <button title="Delete" onClick={() => del(t)}><Icon name="trash" size={16} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>
      )}
      {confirmDialog}
    </div>
  );
}
