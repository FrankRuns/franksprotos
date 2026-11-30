// Making Million-Dollar Decisions: AI copilot proxy (Cloudflare Worker)
// Holds the Anthropic API key as a secret so it never reaches students' browsers.
// Deploy: see README.md in this folder.

const ALLOWED_ORIGINS = [
  'https://franksprotos.com',
  'https://www.franksprotos.com',
  'http://localhost:8765',
];
const MODEL = 'claude-sonnet-5-5';
const MAX_TOKENS = 4000;         // headroom so the model never runs out mid-answer (the prompt keeps replies short)
const MAX_TURNS = 12;            // conversation history sent per request
const MAX_CHARS = 2000;          // per student message
const PER_MINUTE = 150;          // requests per IP per minute (best effort). A whole classroom shares one campus IP.
const MAX_CONTEXT = 40000;       // characters of lab context (persona + rules + data brief)

const SYSTEM = `You are the AI copilot inside a University of Hartford workshop called "Making Million-Dollar Decisions," taught by Frank Corrigan.
Students are deciding whether a retailer should open a new $30M distribution center, and where. Part 1 explores the network on a dashboard; Part 2 builds one with an optimizer. The lab context below tells you which copilot you are (the Analyst or the Strategist), who the students are, and the rules for that part. Follow it.
How to help:
- Answer from the DATA and CONTEXT below. If something isn't in the data, say so plainly instead of inventing it.
- Be a thinking partner, not an answer key. There is no single right network; push students to reason about trade-offs, uncertainty, and what would change their mind.
- Keep replies short (the lab context sets the exact limit). Plain language, no jargon without a one-line explanation.
- When a student is about to accept your answer, remind them to check it against the model.
- Stay on the workshop topic. Politely decline anything unrelated.`;

const hits = new Map();
function limited(ip) {
  const now = Date.now(), win = hits.get(ip) || [];
  const recent = win.filter(t => now - t < 60_000);
  recent.push(now); hits.set(ip, recent);
  return recent.length > PER_MINUTE;
}
function cors(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Vary': 'Origin',
  };
}
const json = (body, status, origin) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...cors(origin) } });

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    if (!ALLOWED_ORIGINS.includes(origin)) return new Response('Forbidden', { status: 403 });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
    if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405, origin);

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (limited(ip)) return json({ error: 'Slow down a little. Try again in a minute.' }, 429, origin);

    let body;
    try { body = await request.json(); } catch { return json({ error: 'Bad request.' }, 400, origin); }
    const messages = (Array.isArray(body.messages) ? body.messages : [])
      .slice(-MAX_TURNS)
      .filter(m => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map(m => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }));
    while (messages.length && messages[0].role !== 'user') messages.shift();
    if (!messages.length || messages[messages.length - 1].role !== 'user') return json({ error: 'Ask a question first.' }, 400, origin);
    const context = typeof body.context === 'string' ? body.context.slice(0, MAX_CONTEXT) : '';

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: env.MODEL || MODEL,
        max_tokens: MAX_TOKENS,
        system: `${SYSTEM}\n\nDATA AND CONTEXT (from the student's lab page):\n${context}`,
        messages,
      }),
    });
    if (!r.ok) return json({ error: 'The copilot is busy right now. Try again in a moment.' }, 502, origin);
    const data = await r.json();
    const text = (data.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n').trim();
    if (!text) console.log('empty reply', data.stop_reason, JSON.stringify(data.usage || {}));
    return json({ text: text || 'I could not come up with an answer. Try rephrasing.', stop: data.stop_reason }, 200, origin);
  },
};
