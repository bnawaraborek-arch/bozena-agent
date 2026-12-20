import { createAuthClient } from '../../../../lib/auth-client';
import { privateHeaders, sameOrigin } from '../../../../lib/session';

export async function POST(request: Request) {
  if (!sameOrigin(request)) return new Response('Brak dostępu.', { status: 403, headers: privateHeaders });
  try {
    const client = await createAuthClient();
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) throw error;
    return new Response(null, { status: 204, headers: privateHeaders });
  } catch { return new Response('Nie udało się wylogować. Spróbuj ponownie.', { status: 503, headers: privateHeaders }); }
}
