'use client';
import { useEffect, useState } from 'react';

export function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (new URLSearchParams(window.location.search).has('oauth_error')) setError('Logowanie przez Google nie powiodło się lub zostało anulowane. Spróbuj ponownie.'); }, []);
  const [message, setMessage] = useState('');
  const [register, setRegister] = useState(false);
  async function submit() {
    if (busy) return;
    if (password.length < 8) { setError('Hasło musi mieć co najmniej 8 znaków.'); return; }
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch(register ? '/api/auth/register' : '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      setPassword('');
      if (!response.ok) { setError(await response.text()); return; }
      if (register) setMessage((await response.json()).message);
      else window.location.assign('/');
    } catch { setError('Nie udało się połączyć z serwerem.'); }
    finally { setBusy(false); }
  }
  return <><div className="login-tabs" role="group" aria-label="Wybierz sposób logowania">
    <button type="button" aria-pressed={!register} disabled={busy} onClick={() => { setRegister(false); setError(''); setMessage(''); }}>Zaloguj się</button>
    <button type="button" aria-pressed={register} disabled={busy} onClick={() => { setRegister(true); setError(''); setMessage(''); }}>Załóż konto</button>
  </div><form noValidate onSubmit={event => { event.preventDefault(); if (!event.currentTarget.reportValidity()) return; void submit(); }}>
    <label htmlFor="email">E-mail</label><input id="email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} disabled={busy} />
    <label htmlFor="password">Hasło</label><input id="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required value={password} onChange={event => setPassword(event.target.value)} disabled={busy} />
    <button type="submit" disabled={busy}>{busy ? 'Chwileczkę…' : register ? 'Załóż konto' : 'Zaloguj się'}</button>
    {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
  </form><form action="/auth/google" method="post"><button type="submit" disabled={busy}>Zaloguj przez Google</button></form></>;
}
