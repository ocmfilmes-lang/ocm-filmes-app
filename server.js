// Servidor local para testar o app (no Mac e no iPhone pela mesma rede Wi-Fi).
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 8080;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm',
  '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.woff2': 'font/woff2',
};

http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(ROOT, path.normalize(p));
  if (!file.startsWith(ROOT) || path.basename(file).startsWith('.')) { res.writeHead(403); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('Não encontrado'); }
    const cab = { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'Accept-Ranges': 'bytes' };
    // O Safari (Mac e iPhone) só toca vídeo se o servidor entregar por pedaços (Range → 206).
    const r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    let ini = 0, fim = st.size - 1, cod = 200;
    if (r && (r[1] || r[2])) {
      if (r[1]) { ini = Number(r[1]); if (r[2]) fim = Math.min(Number(r[2]), fim); }
      else ini = Math.max(0, st.size - Number(r[2]));
      if (ini > fim) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
      cod = 206; cab['Content-Range'] = `bytes ${ini}-${fim}/${st.size}`;
    }
    cab['Content-Length'] = fim - ini + 1;
    res.writeHead(cod, cab);
    if (req.method === 'HEAD' || st.size === 0) return res.end();
    fs.createReadStream(file, { start: ini, end: fim }).pipe(res);
  });
}).listen(PORT, '0.0.0.0', () => console.log(`OCM Filmes rodando em http://localhost:${PORT}`));
