// Cloudflare Worker: keeps the Gemini key private and passes the Professor's questions to Google.
// Add your key as a Secret named GEMINI_KEY. Never write it in this file.
const SITE = 'https://phantom0005.github.io';
const MODELS = ['gemini-flash-latest', 'gemini-flash-lite-latest']; // the second is used when the first is busy

export default {
  async fetch(request, env) {
    const cors = { 'access-control-allow-origin': SITE, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST' };
    const reply = (status, body) => new Response(body, { status, headers: { ...cors, 'content-type': 'application/json' } });
    // only your website may use it
    if (request.headers.get('origin') !== SITE) return reply(403, '{}');
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'POST') return reply(405, '{}');
    const text = await request.text();
    if (text.length > 8000) return reply(413, '{}');
    let body;
    try { body = JSON.parse(text); } catch { return reply(400, '{}'); }
    let res;
    for (const model of MODELS) {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY },
        body: JSON.stringify({ systemInstruction: body.systemInstruction, contents: body.contents }),
      });
      if (![429, 500, 503, 504].includes(res.status)) break;
    }
    return reply(res.status, await res.text());
  },
};
