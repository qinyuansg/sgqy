// A stand-in for GitHub's gist service, built from its public documentation. For tests only.
import { createHash, randomBytes } from 'node:crypto';

export function fakeGitHub({ token = 'github_pat_test' } = {}) {
  const gists = new Map();
  const hub = {
    gists, token, log: [], down: false, busy: false,
    async fetch(url, o = {}) {
      const { pathname } = new URL(url); const method = o.method || 'GET';
      if (hub.down) { hub.log.push(`${method} down`); throw new TypeError('Failed to fetch'); }
      const h = Object.fromEntries(Object.entries(o.headers || {}).map(([k, v]) => [k.toLowerCase(), v]));
      const say = (status, body, headers = {}) => { hub.log.push(`${method} ${status}`); return new Response(status === 304 ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-expose-headers': 'ETag, X-RateLimit-Remaining, X-RateLimit-Reset', ...headers } }); };
      const show = (g, status = 200) => {
        const body = { id: g.id, public: g.public, description: g.description, truncated: false, files: Object.fromEntries(Object.entries(g.files).map(([f, c]) => [f, { filename: f, type: 'text/plain', size: c.length, truncated: false, content: c }])) };
        const etag = `W/"${createHash('sha256').update(JSON.stringify(body)).digest('hex')}"`;
        return h['if-none-match'] === etag && method === 'GET' ? say(304) : say(status, body, { etag });
      };
      if (h.authorization !== `Bearer ${hub.token}`) return say(401, { message: 'Bad credentials' });
      if (hub.busy) return say(403, { message: 'You have exceeded a secondary rate limit.' }, { 'x-ratelimit-remaining': '4000', 'x-ratelimit-reset': String(Math.ceil(Date.now() / 1000) + 30) });
      const body = o.body ? JSON.parse(o.body) : null;
      if (pathname === '/gists' && method === 'POST') {
        const g = { id: randomBytes(16).toString('hex'), public: body.public === true, description: body.description, files: {} };
        for (const [f, v] of Object.entries(body.files)) g.files[f] = v.content;
        gists.set(g.id, g);
        return show(g, 201);
      }
      const g = gists.get(pathname.split('/')[2]);
      if (!g) return say(404, { message: 'Not Found' });
      if (method === 'DELETE') { gists.delete(g.id); hub.log.push('DELETE 204'); return new Response(null, { status: 204, headers: { 'access-control-allow-origin': '*' } }); }
      if (method === 'PATCH') {
        if (body.description) g.description = body.description;
        for (const [f, v] of Object.entries(body.files || {})) { if (v === null) delete g.files[f]; else if (!v.content) return say(422, { message: 'Validation Failed' }); else g.files[f] = v.content; }
      }
      return show(g);
    },
  };
  return hub;
}
