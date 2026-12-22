import express from 'express';
import { createServer } from 'node:http';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Server } from 'socket.io';

const sessionPattern = /^[a-f0-9]{32}$/;

export function createChatServer({ token, chatId, webhookSecret, publicUrl, telegramFetch = fetch }) {
  if (!token || !/^-?\d+$/.test(String(chatId)) || !/^[A-Za-z0-9_-]{32,256}$/.test(webhookSecret || '')) {
    throw new Error('Set TELEGRAM_TOKEN, TELEGRAM_CHAT_ID, and TELEGRAM_WEBHOOK_SECRET (32+ characters).');
  }
  const app = express();
  const http = createServer(app);
  const io = new Server(http, { maxHttpBufferSize: 8192 });
  const limits = new Map();
  const updates = new Set();
  let botId;
  let ready = false;

  async function telegram(method, data = {}) {
    try {
      const response = await telegramFetch(`https://api.telegram.org/bot${token}/${method}`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(data), signal: AbortSignal.timeout(15000)
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error();
      return result.result;
    } catch {
      // Never log a fetch error: it can contain the bot token in its URL.
      throw new Error(`Telegram ${method} failed`);
    }
  }

  const cleanup = setInterval(() => {
    for (const [ip, limit] of limits) if (Date.now() - limit.start > 60000) limits.delete(ip);
  }, 60000).unref();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.get('/healthz', (req, res) => res.status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'starting' }));
  app.get('/config', (req, res) => res.set('Cache-Control', 'no-store').json({ title: 'Chat dengan Fadhz', ready }));
  app.post('/hook', (req, res, next) => {
    if (req.get('X-Telegram-Bot-Api-Secret-Token') !== webhookSecret) return res.sendStatus(403);
    next();
  }, express.json({ limit: '32kb' }), async (req, res) => {
    const update = req.body;
    const message = update?.message;
    if (!Number.isSafeInteger(update?.update_id)) return res.sendStatus(400);
    if (!message || String(message.chat?.id) !== String(chatId) || String(message.from?.id) !== String(chatId)) {
      return res.sendStatus(200);
    }
    if (updates.has(update.update_id)) return res.sendStatus(200);
    try {
      const text = typeof message.text === 'string' ? message.text : '';
      if (/^\/start(?:@\w+)?(?:\s|$)/.test(text)) {
        await telegram('sendMessage', { chat_id: chatId, text: 'Bot pribadi Fadhz siap. Buka halaman chat, lalu gunakan Reply pada pesan pengunjung untuk membalas.' });
      } else if (text) {
        const reply = message.reply_to_message;
        const session = /^\[visitor:([a-f0-9]{32})\]/.exec(reply?.text || '')?.[1];
        if (session && String(reply.from?.id) === String(botId)) {
          const room = `visitor:${session}`;
          if (io.sockets.adapter.rooms.has(room)) {
            io.to(room).emit('chat-message', { from: 'admin', text, time: Date.now() });
          } else {
            await telegram('sendMessage', { chat_id: chatId, text: 'Pengunjung sedang tidak terhubung. Balasan belum terkirim; minta pengunjung membuka kembali halaman chat.' });
          }
        } else {
          await telegram('sendMessage', { chat_id: chatId, text: 'Gunakan Reply pada pesan pengunjung yang diawali [visitor:...]. Pesan biasa tidak disiarkan ke pengunjung lain.' });
        }
      }
      updates.add(update.update_id);
      if (updates.size > 1000) updates.delete(updates.values().next().value);
      res.sendStatus(200);
    } catch {
      res.sendStatus(502); // Telegram retries updates that could not be handled.
    }
  });
  app.use(express.static(fileURLToPath(new URL('./public/', import.meta.url))));

  io.use((socket, next) => {
    const session = socket.handshake.auth?.session;
    if (!sessionPattern.test(session || '')) return next(new Error('Sesi tidak valid.'));
    socket.data.session = session;
    next();
  });
  io.on('connection', socket => {
    socket.join(`visitor:${socket.data.session}`);
    let sending = false;
    socket.on('visitor-message', async (payload, acknowledge) => {
      if (typeof acknowledge !== 'function') return;
      if (!ready) return acknowledge({ ok: false, error: 'Server sedang disiapkan. Coba lagi sebentar.' });
      const text = typeof payload?.text === 'string' ? payload.text.trim() : '';
      if (!text || text.length > 3000) return acknowledge({ ok: false, error: 'Pesan harus berisi 1–3000 karakter.' });
      if (sending) return acknowledge({ ok: false, error: 'Tunggu pesan sebelumnya selesai dikirim.' });
      // Render terminates the public connection at its proxy.
      const ip = socket.request.headers['x-forwarded-for']?.split(',').at(-1).trim() || socket.handshake.address;
      const now = Date.now();
      const limit = limits.get(ip) || { start: now, count: 0 };
      if (now - limit.start > 60000) { limit.start = now; limit.count = 0; }
      if (limit.count >= 15) return acknowledge({ ok: false, error: 'Terlalu banyak pesan. Tunggu satu menit.' });
      limit.count++;
      limits.set(ip, limit);
      sending = true;
      try {
        await telegram('sendMessage', { chat_id: chatId, text: `[visitor:${socket.data.session}]\n${text}` });
        io.to(`visitor:${socket.data.session}`).emit('chat-message', { from: 'visitor', text, time: Date.now() });
        acknowledge({ ok: true });
      } catch {
        acknowledge({ ok: false, error: 'Pesan belum terkirim ke Telegram. Silakan coba lagi.' });
      } finally { sending = false; }
    });
  });

  async function initialize() {
    const me = await telegram('getMe');
    botId = me.id;
    if (publicUrl) {
      const url = new URL('/hook', publicUrl);
      if (url.protocol !== 'https:') throw new Error('PUBLIC_URL must use HTTPS');
      const current = await telegram('getWebhookInfo');
      if (current.url && current.url !== url.href) {
        throw new Error('This bot already has a webhook for another app. Use a dedicated bot or remove its old webhook first.');
      }
      await telegram('setWebhook', { url: url.href, secret_token: webhookSecret, allowed_updates: ['message'] });
    }
    ready = true;
  }
  async function close() {
    clearInterval(cleanup);
    await new Promise(resolve => io.close(resolve));
  }
  return { app, http, io, initialize, close };
}

export async function startChatServer() {
    const server = createChatServer({
      token: process.env.TELEGRAM_TOKEN,
      chatId: process.env.TELEGRAM_CHAT_ID,
      webhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET,
      publicUrl: process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL
    });
    if (!process.env.PUBLIC_URL && !process.env.RENDER_EXTERNAL_URL) throw new Error('Set PUBLIC_URL to your HTTPS server address.');
    await server.initialize();
    server.http.listen(Number(process.env.PORT) || 3000, '0.0.0.0', () => console.log('Private Intergram is ready'));
    process.on('SIGTERM', async () => { await server.close(); process.exit(0); });
    return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await startChatServer();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
