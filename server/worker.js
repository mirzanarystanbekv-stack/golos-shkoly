const headers = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
};

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path.startsWith('/api/')) return api(request, env);
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, {status:405});
    const found = Object.hasOwn(assets, path);
    const [content, contentType, binary] = found ? assets[path] : assets['/'];
    const validPage = ['/', '/status', '/status/', '/moderator', '/moderator/', '/help', '/help/'].includes(path);
    const body = binary ? Uint8Array.from(atob(content), character => character.charCodeAt(0)) : content;
    return new Response(request.method === 'HEAD' ? null : body, {
      status: found || validPage ? 200 : 404,
      headers: {...headers,'Content-Type':contentType,'Cache-Control': found && path !== '/' ? 'public, max-age=300' : 'no-cache'}
    });
  }
};
