'use client';
import { useEffect, useState } from 'react';
import { MessageText } from './message-text';

type Row = { id: number; role: string; content: string };
type Item = { id: number; title: string | null };
function display(content: string) {
  try { const value = JSON.parse(content); if (Array.isArray(value.parts)) return value.parts.filter((part: { type: string }) => part.type === 'text').map((part: { text: string }) => part.text).join('\n'); } catch { /* wcześniejsze wiadomości tekstowe */ }
  return content;
}
export function PrivateConversation({ userId }: { userId: string }) {
  const [items, setItems] = useState<Item[]>([]), [rows, setRows] = useState<Row[]>([]);
  const [id, setId] = useState<number | null>(null), [text, setText] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  async function refresh() { const r = await fetch('/api/private-conversations', { cache: 'no-store' }); if (!r.ok) throw new Error(); setItems((await r.json()).conversations); }
  async function select(value: number) { const r = await fetch(`/api/private-conversations?id=${value}`, { cache: 'no-store' }); if (!r.ok) throw new Error(); setRows((await r.json()).messages); setId(value); }
  useEffect(() => { let active = true; fetch('/api/private-conversations', { cache: 'no-store' }).then(async r => { if (!r.ok) throw new Error(); const result = await r.json(); if (active) setItems(result.conversations); }).catch(() => { if (active) setError('Nie udało się odczytać historii.'); }); return () => { active = false; }; }, []);
  return <>
    <button className="logout" disabled={busy} onClick={() => { setId(null); setRows([]); setError(''); }}>Nowa rozmowa</button>
    <section className="history-list"><h2>Zapisane rozmowy</h2><ul>{items.map(item => <li key={item.id}><button disabled={busy} onClick={() => void select(item.id).catch(() => setError('Nie udało się odczytać rozmowy.'))}>{item.title || 'Nowa rozmowa'}</button></li>)}</ul></section>
    <section className="conversation" aria-live="polite">{!rows.length && <p>Napisz wiadomość, aby rozpocząć rozmowę.</p>}{rows.map(row => <article key={row.id} className={`message ${row.role}`}><strong>{row.role === 'user' ? 'Ty' : 'BONA.AI'}</strong>{row.role === 'assistant' ? <MessageText text={display(row.content)} /> : <p>{display(row.content)}</p>}</article>)}</section>
    {error && <p role="alert">{error}</p>}
    <form className="composer" onSubmit={async event => { event.preventDefault(); if (busy || !text.trim()) return; setBusy(true); setError(''); try { const r = await fetch('/api/private-chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, text, sessionUserId: userId }) }); if (!r.ok) throw new Error(); const result = await r.json(); setText(''); await select(result.id); await refresh(); } catch { setError('Nie udało się ukończyć rozmowy. Sprawdź historię przed ponowieniem.'); await refresh().catch(() => {}); } finally { setBusy(false); } }}>
      <label htmlFor="private-message">Twoja wiadomość</label><div className="message-row"><input id="private-message" maxLength={12000} disabled={busy} value={text} onChange={event => setText(event.target.value)} /><button disabled={busy || !text.trim()}>{busy ? 'Chwileczkę…' : 'Wyślij'}</button></div>
    </form>
  </>;
}
