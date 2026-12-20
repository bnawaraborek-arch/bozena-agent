import { createAuthClient } from '../../../../lib/auth-client';
import { privateHeaders, sameOrigin } from '../../../../lib/session';

export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response('Brak dostępu.', { status: 403, headers: privateHeaders });
  let email: string, password: string;
  try {
    const body = await request.json();
    if (typeof body.email !== 'string' || !body.email.trim() || body.email.length > 320 || typeof body.password !== 'string' || !body.password || body.password.length > 1024) throw new Error();
    email = body.email.trim(); password = body.password;
  } catch { return new Response('Podaj adres e-mail i hasło.', { status: 400, headers: privateHeaders }); }
  try {
    const client = await createAuthClient();
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) return new Response('Nie udało się zalogować. Sprawdź e-mail i hasło.', { status: 401, headers: privateHeaders });
    return new Response(null, { status: 204, headers: privateHeaders });
  } catch { return new Response('Logowanie jest obecnie niedostępne. Spróbuj ponownie.', { status: 503, headers: privateHeaders }); }
}
