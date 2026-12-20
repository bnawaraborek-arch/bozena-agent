import { createAuthClient } from '../../../../lib/auth-client';
import { privateHeaders } from '../../../../lib/session';

export async function GET() {
  try {
    const client = await createAuthClient();
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) return new Response(null, { status: 401, headers: privateHeaders });
    const metadata = data.user.user_metadata ?? {};
    const name = typeof metadata.full_name === 'string' ? metadata.full_name : typeof metadata.name === 'string' ? metadata.name : null;
    const avatar = typeof metadata.avatar_url === 'string' && /^https:\/\//i.test(metadata.avatar_url) ? metadata.avatar_url : null;
    return Response.json({ id: data.user.id, email: data.user.email ?? null, name, avatar }, { headers: privateHeaders });
  } catch { return new Response(null, { status: 401, headers: privateHeaders }); }
}
