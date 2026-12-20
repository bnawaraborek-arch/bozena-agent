import { createAuthClient } from '../../../lib/auth-client';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  if (code) {
    try {
      const client = await createAuthClient();
      const flowId = url.searchParams.get('sb_flow_id');
      const { error } = await client.auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined);
      if (!error) return Response.redirect(new URL('/', url), 303);
    } catch { /* Przekieruj na stronę logowania. */ }
  }
  return Response.redirect(new URL('/login?oauth_error=1', url), 303);
}
