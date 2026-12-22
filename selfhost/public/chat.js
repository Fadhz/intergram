/* Intergram private-bot client. No bot credentials are sent to the browser. */
(() => {
  const status = document.getElementById('status');
  const feedback = document.getElementById('feedback');
  const form = document.getElementById('chat-form');
  const input = document.getElementById('message');
  const button = document.getElementById('send');
  const list = document.getElementById('messages');
  let session;
  try { session = sessionStorage.getItem('fadhz-chat-session'); } catch {}
  if (!/^[a-f0-9]{32}$/.test(session || '')) {
    session = crypto.randomUUID().replaceAll('-', '');
    try { sessionStorage.setItem('fadhz-chat-session', session); } catch {}
  }
  let sending = false;
  const socket = io({ auth: { session } });
  socket.on('connect', () => { status.textContent = 'Terhubung. Siap mengirim pesan.'; button.disabled = sending; });
  socket.on('disconnect', () => { status.textContent = 'Koneksi terputus. Menghubungkan kembali…'; button.disabled = true; });
  socket.on('connect_error', () => { status.textContent = 'Server belum terhubung. Jika baru aktif, tunggu sekitar satu menit.'; button.disabled = true; });
  socket.on('chat-message', message => {
    const item = document.createElement('li');
    item.className = message.from === 'visitor' ? 'visitor' : 'admin';
    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.textContent = `${message.from === 'visitor' ? 'Anda' : 'Fadhz'}: ${message.text}`;
    const time = document.createElement('time');
    time.textContent = new Date(message.time).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    item.append(bubble, time);
    list.append(item);
    while (list.children.length > 200) list.firstElementChild.remove();
    list.scrollTop = list.scrollHeight;
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text || sending || !socket.connected) return;
    sending = true;
    button.disabled = true;
    feedback.textContent = 'Mengirim ke Telegram…';
    socket.timeout(20000).emit('visitor-message', { text }, (error, result) => {
      sending = false;
      button.disabled = !socket.connected;
      if (error) {
        feedback.textContent = 'Belum ada konfirmasi pengiriman. Periksa percakapan sebelum mencoba lagi.';
      } else if (!result?.ok) {
        feedback.textContent = result?.error || 'Pesan belum terkirim. Silakan coba lagi.';
      } else {
        if (input.value.trim() === text) input.value = '';
        feedback.textContent = 'Terkirim ke Telegram. Silakan tunggu balasan.';
      }
    });
  });
})();
