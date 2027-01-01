// Tiny static server, no dependencies. Listens on this Mac only, unless started with --phone: then phones and everyone else
// on the same network can open the game (and nothing but the files the game needs) until it is stopped.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
const root = path.dirname(fileURLToPath(import.meta.url)),
  phone = process.argv.includes('--phone'),
  port = Number(process.env.PORT) || (phone ? 5179 : 5178),
  host = phone ? homeAddress() : '127.0.0.1';
const GAME = ['index.html', 'style.css', 'touch.css', 'src', 'vendor', 'assets']; // all that --phone hands out
/** This Mac's address on the home network: Wi-Fi or cable, not a VPN. */
function homeAddress() {
  for (const [name, list] of Object.entries(os.networkInterfaces()))
    for (const { family, address } of list)
      if (/^(en|eth|wl)/.test(name) && family === 'IPv4' && !address.startsWith('169.254.')) return address;
  console.log('Ev ağı bulunamadı. Bu Mac’i telefonla aynı Wi-Fi ağına bağla ve yeniden dene.');
  process.exit(1);
}
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.m4a': 'audio/mp4',
};
const server = http.createServer((req, res) => {
  let rel;
  try {
    rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  const file = path.join(root, rel === '/' ? 'index.html' : rel);
  if (!file.startsWith(root + path.sep)) {
    res.writeHead(403).end();
    return;
  }
  const parts = path.relative(root, file).split(path.sep),
    missing = () => res.writeHead(404).end('Not found');
  if (phone && (!GAME.includes(parts[0]) || parts.some((n) => n.startsWith('.')))) return void missing();
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return missing();
    // The browser asks every time, but an unchanged file is not sent again: the whole game is tens of megabytes
    const tag = `"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`,
      head = { 'Cache-Control': 'no-cache', ETag: tag };
    if (req.headers['if-none-match'] === tag) return res.writeHead(304, head).end();
    fs.readFile(file, (err, data) => {
      if (err) return missing();
      res.writeHead(200, { ...head, 'Content-Type': types[path.extname(file)] ?? 'application/octet-stream' }).end(data);
    });
  });
});
const url = `http://${phone ? host : 'localhost'}:${port}/`,
  open = () => process.argv.includes('--open') && execFile('open', [url]);
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.log(
      `${port} numaralı kapı dolu. Oyun zaten açıksa şu adrese git: ${url}\nDeğilse başka bir kapıyla başlat: PORT=${port + 10} npm ${phone ? 'run phone' : 'start'}`,
    );
    open();
  } else throw e;
});
server.listen(port, host, () => {
  console.log(
    phone
      ? `Telefonu bu Mac’le aynı Wi-Fi ağına bağla ve tarayıcısında şu adresi aç:\n\n  ${url}\n\nBu pencere açıkken aynı ağdaki herkes oyunu açabilir. Durdurmak için Ctrl+C.`
      : `Mahalle açık: ${url}\nDurdurmak için Ctrl+C.`,
  );
  open();
});
