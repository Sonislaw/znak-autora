import { withSupabase } from 'npm:@supabase/server@1'

// The Nuxt server constructs all copy and links. Only the project's server key
// can reach this transport. Never log the body or forward provider errors.
export default {
  fetch: withSupabase({ auth: 'secret' }, async (request: Request) => {
    if (request.method !== 'POST') return new Response(null, { status: 405 })
    const key = Deno.env.get('RESEND_API_KEY')
    if (!key) return new Response(null, { status: 503 })
    const { email, subject, text, html, reference } = await request.json()
    if (typeof email !== 'string' || !/^[^\s@,;<>]+@[^\s@,;<>]+$/.test(email)
      || typeof subject !== 'string' || /[\r\n]/.test(subject)
      || typeof text !== 'string' || typeof html !== 'string' || !/^[a-f0-9]{64}$/.test(reference)) {
      return new Response(null, { status: 400 })
    }
    const result = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
        'Idempotency-Key': 'registry/' + reference,
      },
      body: JSON.stringify({ from: 'Znak Autora <no-replay@znakautora.pl>', to: [email], subject, text, html }),
      signal: AbortSignal.timeout(10000),
      redirect: 'error',
    })
    const accepted = result.ok && Boolean((await result.json()).id)
    return Response.json({ sent: accepted }, { status: accepted ? 200 : 502 })
  }),
}
