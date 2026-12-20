import { createAuthClient } from '../../../lib/auth-client';
import { sameOrigin } from '../../../lib/session';

export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response('Brak dostępu.', { status: 403 });
  const origin = request.headers.get('origin')!;
  try {
    const client = await createAuthClient();
    const { data, error } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${origin}/auth/callback` } });
    if (!error && data.url) return Response.redirect(data.url, 303);
  } catch { /* Komunikat nie ujawnia szczegółów dostawcy. */ }
  return Response.redirect(`${origin}/login?oauth_error=1`, 303);
}
