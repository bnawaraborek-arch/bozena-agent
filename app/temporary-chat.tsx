'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useEffect, useState } from 'react';
import { MessageText } from './message-text';
import { PrivateConversation } from './private-conversation';

const transport = new DefaultChatTransport({
  api: '/api/temporary-chat',
  prepareSendMessagesRequest: ({ messages, body }) => ({ body: { messages: messages.map(message => ({ ...message, parts: message.parts.filter(part => part.type === 'text') })), sessionUserId: body?.sessionUserId } }),
});

function Conversation({ userId }: { userId: string }) {
  const { messages, sendMessage, status, error, stop } = useChat({ transport });
  const [text, setText] = useState('');
  const busy = status === 'submitted' || status === 'streaming';
  useEffect(() => () => { void stop(); }, [stop]);
  return <>
    <p>Rozmowa jest tymczasowa i zniknie po odświeżeniu strony.</p>
    <section className="conversation" aria-label="Rozmowa" aria-live="polite" aria-busy={busy}>
      {messages.length === 0 && <p>Napisz wiadomość, aby rozpocząć rozmowę.</p>}
      {messages.map(message => <article className={`message ${message.role}`} key={message.id}>
        <strong>{message.role === 'user' ? 'Ty' : 'BONA.AI'}</strong>
        {message.parts.map((part, index) => part.type === 'text' ? (message.role === 'assistant'
          ? <MessageText key={index} text={part.text} /> : <p key={index}>{part.text}</p>) : null)}
      </article>)}
    </section>
    {busy && <p className="typing" role="status">BONA.AI pisze…</p>}
    {error && <p className="error" role="alert">Nie udało się uzyskać odpowiedzi. Sprawdź sesję i spróbuj ponownie.</p>}
    <form className="composer" onSubmit={event => {
      event.preventDefault();
      if (busy || !text.trim()) return;
      void sendMessage({ text: text.trim() }, { body: { sessionUserId: userId } });
      setText('');
    }}>
      <label htmlFor="temporary-message">Twoja wiadomość</label>
      <div className="message-row"><input id="temporary-message" value={text} maxLength={12000} onChange={event => setText(event.target.value)} disabled={busy} />
        <button disabled={busy || !text.trim()}>Wyślij</button></div>
    </form>
  </>;
}

export function TemporaryChat() {
  const [session, setSession] = useState<{ id: string; email: string | null; name: string | null; avatar: string | null } | null>(null);
  const [error, setError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  const [privateReady, setPrivateReady] = useState(false);
  useEffect(() => { let active = true; fetch('/api/private-conversations', { cache: 'no-store' }).then(response => { if (active) setPrivateReady(response.ok); }).catch(() => {}); return () => { active = false; }; }, []);
  useEffect(() => {
    let active = true;
    let sequence = 0;
    async function checkSession() {
      const current = ++sequence;
      try {
        const response = await fetch('/api/auth/session', { cache: 'no-store' });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (typeof data.id !== 'string') throw new Error();
        if (active && current === sequence) setSession({ id: data.id, email: typeof data.email === 'string' ? data.email : null, name: typeof data.name === 'string' ? data.name : null, avatar: typeof data.avatar === 'string' ? data.avatar : null });
      } catch { if (active && current === sequence) { setSession(null); setError('Nie udało się sprawdzić sesji. Zaloguj się ponownie.'); } }
    }
    function onFocus() { setSession(null); void checkSession(); }
    function onPageShow(event: PageTransitionEvent) { if (event.persisted) { setSession(null); void checkSession(); } }
    void checkSession();
    window.addEventListener('focus', onFocus);
    window.addEventListener('pageshow', onPageShow);
    return () => { active = false; window.removeEventListener('focus', onFocus); window.removeEventListener('pageshow', onPageShow); };
  }, []);
  async function logout() {
    setLoggingOut(true);
    setSession(null);
    setError('');
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (!response.ok) throw new Error();
      window.location.replace('/login');
    } catch { setLoggingOut(false); setError('Nie udało się wylogować. Odśwież stronę i spróbuj ponownie.'); }
  }
  return <main className="studio">
    <header className="studio-header"><div><span className="eyebrow">Twoja przestrzeń do pracy z AI</span><h1>BONA<span>.AI</span></h1><p>Twój osobisty asystent AI.</p></div>
      <div className="header-actions">{session?.avatar && <img src={session.avatar} alt="Zdjęcie profilowe" width={36} height={36} style={{ borderRadius: '50%' }} />}{(session?.name || session?.email) && <span>{session.name || session.email}</span>}<button className="logout" disabled={loggingOut} onClick={() => void logout()}>Wyloguj się</button></div></header>
    {error && <p role="alert">{error}</p>}
    {session && !loggingOut && (privateReady ? <PrivateConversation key={session.id} userId={session.id} /> : <Conversation key={session.id} userId={session.id} />)}
  </main>;
}
