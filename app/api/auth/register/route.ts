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
  if (password.length < 8) return new Response('Hasło musi mieć co najmniej 8 znaków.', { status: 400, headers: privateHeaders });
  try {
    const client = await createAuthClient();
    const { error } = await client.auth.signUp({ email, password });
    if (error?.code === 'user_already_exists' || error?.code === 'email_exists') return new Response('Konto z tym adresem e-mail już istnieje. Spróbuj się zalogować.', { status: 409, headers: privateHeaders });
    if (error) return new Response('Nie udało się zarejestrować. Sprawdź adres e-mail i wymagania dotyczące hasła.', { status: 400, headers: privateHeaders });
    return Response.json({ message: 'Jeśli rejestracja wymaga potwierdzenia, sprawdź pocztę.' }, { headers: privateHeaders });
  } catch { return new Response('Rejestracja jest obecnie niedostępna. Spróbuj ponownie.', { status: 503, headers: privateHeaders }); }
}
