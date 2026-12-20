import { createAuthClient } from '../../../../lib/auth-client';
import { privateHeaders } from '../../../../lib/session';

export async function GET() {
  try {
    const client = await createAuthClient();
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) return new Response(null, { status: 401, headers: privateHeaders });
    return Response.json({ id: data.user.id, email: data.user.email ?? null }, { headers: privateHeaders });
  } catch { return new Response(null, { status: 401, headers: privateHeaders }); }
}
