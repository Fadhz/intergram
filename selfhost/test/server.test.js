import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { io } from 'socket.io-client';
import { createChatServer } from '../server.js';

const secret = 'test_webhook_secret_for_private_chat_123';
const firstSession = 'a'.repeat(32);
const secondSession = 'b'.repeat(32);

async function fixture(t, { failSend = false, oldWebhook = '' } = {}) {
  const calls = [];
  const server = createChatServer({
    token: 'test-token-not-real', chatId: '130836744', webhookSecret: secret,
    publicUrl: 'https://private-chat.example',
    telegramFetch: async (url, options) => {
      const method = url.split('/').at(-1);
      const body = JSON.parse(options.body);
      calls.push({ method, body });
      return {
        ok: !(failSend && method === 'sendMessage'),
        json: async () => ({ ok: !(failSend && method === 'sendMessage'), result:
          method === 'getMe' ? { id: 888, username: 'private_test_bot' } :
          method === 'getWebhookInfo' ? { url: oldWebhook } : true })
      };
    }
  });
  server.http.listen(0, '127.0.0.1');
  await once(server.http, 'listening');
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.http.address().port}`;
  async function connect(session) {
    const socket = io(base, { auth: { session }, transports: ['websocket'], reconnection: false });
    t.after(() => socket.disconnect());
    await once(socket, 'connect');
    return socket;
  }
  async function hook(update, suppliedSecret = secret) {
    return fetch(base + '/hook', { method: 'POST', headers: {
      'content-type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': suppliedSecret
    }, body: JSON.stringify(update) });
  }
  return { server, calls, base, connect, hook };
}

function replyUpdate(id, text = 'Balasan pribadi') {
  return { update_id: id, message: {
    chat: { id: 130836744 }, from: { id: 130836744 }, text,
    reply_to_message: { from: { id: 888, is_bot: true }, text: `[visitor:${firstSession}]\nHalo` }
  } };
}

test('health waits for bot setup; webhook uses private URL and secret', async t => {
  const f = await fixture(t);
  assert.equal((await fetch(f.base + '/healthz')).status, 503);
  await f.server.initialize();
  assert.equal((await fetch(f.base + '/healthz')).status, 200);
  assert.deepEqual(f.calls.find(call => call.method === 'setWebhook').body, {
    url: 'https://private-chat.example/hook', secret_token: secret, allowed_updates: ['message']
  });
  const config = await (await fetch(f.base + '/config')).text();
  assert.ok(!config.includes('test-token-not-real'));
  assert.ok(!config.includes(secret));
});

test('visitor message reaches private bot, reply stays in its room, duplicate webhook ignored', async t => {
  const f = await fixture(t);
  await f.server.initialize();
  const a = await f.connect(firstSession);
  const b = await f.connect(secondSession);
  const unrelatedMessages = [];
  b.on('chat-message', message => unrelatedMessages.push(message));
  const echo = once(a, 'chat-message');
  const ack = await a.timeout(1000).emitWithAck('visitor-message', { text: 'Halo dari web' });
  assert.deepEqual(ack, { ok: true });
  assert.equal((await echo)[0].text, 'Halo dari web');
  assert.deepEqual(f.calls.find(call => call.method === 'sendMessage').body, {
    chat_id: '130836744', text: `[visitor:${firstSession}]\nHalo dari web`
  });
  const reply = once(a, 'chat-message');
  assert.equal((await f.hook(replyUpdate(1))).status, 200);
  assert.equal((await reply)[0].text, 'Balasan pribadi');
  const repeated = [];
  a.on('chat-message', message => repeated.push(message));
  await f.hook(replyUpdate(1));
  await f.hook({ update_id: 2, message: { chat: { id: 130836744 }, from: { id: 130836744 }, text: 'Bukan reply' } });
  assert.deepEqual(unrelatedMessages, []);
  assert.deepEqual(repeated, []);
});

test('webhook rejects missing secret and ignores other Telegram accounts', async t => {
  const f = await fixture(t);
  await f.server.initialize();
  const a = await f.connect(firstSession);
  const received = [];
  a.on('chat-message', message => received.push(message));
  assert.equal((await f.hook(replyUpdate(3), 'wrong-secret')).status, 403);
  const wrongAccount = replyUpdate(4);
  wrongAccount.message.from.id = 123;
  assert.equal((await f.hook(wrongAccount)).status, 200);
  assert.deepEqual(received, []);
  assert.equal((await f.hook({ update_id: 'invalid' })).status, 400);
});

test('Telegram failure reports failure and does not echo a successful visitor message', async t => {
  const f = await fixture(t, { failSend: true });
  await f.server.initialize();
  const a = await f.connect(firstSession);
  const received = [];
  a.on('chat-message', message => received.push(message));
  const ack = await a.timeout(1000).emitWithAck('visitor-message', { text: 'Jangan tandai terkirim' });
  assert.equal(ack.ok, false);
  assert.deepEqual(received, []);
});

test('invalid sessions and oversized visitor messages are rejected', async t => {
  const f = await fixture(t);
  await f.server.initialize();
  const invalid = io(f.base, { auth: { session: 'guess' }, reconnection: false });
  t.after(() => invalid.disconnect());
  const [error] = await once(invalid, 'connect_error');
  assert.equal(error.message, 'Sesi tidak valid.');
  const a = await f.connect(firstSession);
  const ack = await a.timeout(1000).emitWithAck('visitor-message', { text: 'x'.repeat(3001) });
  assert.equal(ack.ok, false);
  assert.equal(f.calls.filter(call => call.method === 'sendMessage').length, 0);
});

test('setup does not overwrite another application webhook', async t => {
  const f = await fixture(t, { oldWebhook: 'https://another-app.example/hook' });
  await assert.rejects(f.server.initialize(), /already has a webhook/);
  assert.equal(f.calls.some(call => call.method === 'setWebhook'), false);
});
