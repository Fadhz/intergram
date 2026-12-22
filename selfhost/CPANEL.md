# Instalasi cPanel Setup Node.js App

1. Buat subdomain HTTPS khusus, misalnya `chat.domain-anda.id`. Gunakan subdomain pada path `/`, bukan subfolder aplikasi lain.
2. Create Application: Node.js 20.20 atau lebih baru, mode Production, Application root `intergram`, Application URL subdomain chat pada path `/`, startup file `passenger.cjs`.
3. Upload isi paket cPanel ke Application root. File `package.json`, `server.js`, `passenger.cjs`, dan folder `public` harus langsung ada dalam folder `intergram`.
4. Isi Environment Variables: `TELEGRAM_TOKEN` (token dari BotFather), `TELEGRAM_CHAT_ID=130836744`, `PUBLIC_URL=https://chat.domain-anda.id`, dan `TELEGRAM_WEBHOOK_SECRET` (secret acak minimal 32 karakter berupa huruf, angka, `_` atau `-`). Simpan secret hanya di cPanel.
5. Klik Run NPM Install, lalu Restart. Buka bot sendiri di Telegram dan tekan Start.
6. Buka `/healthz`; harus menampilkan `{"status":"ready"}`. Buka halaman utama, kirim pesan, dan gunakan Reply di Telegram untuk membalas. Verifikasi balasan terlihat di browser sebelum mengganti halaman GitHub Pages.

Hosting harus mengizinkan HTTPS keluar ke api.telegram.org serta WebSocket atau Socket.IO polling. Aplikasi saat ini memerlukan satu proses Node.js agar webhook dan pengunjung berbagi room yang sama. Jika hosting otomatis membuat banyak proses, minta penyedia mengatur satu proses untuk aplikasi ini; untuk beberapa proses diperlukan adapter pesan bersama. Jangan mengubah konfigurasi aplikasi lain.

Token tidak perlu dan tidak boleh dimasukkan ke chat bantuan atau GitHub. Bot harus didedikasikan untuk aplikasi ini; jika webhook sudah dipakai aplikasi lain, server akan menolak mengambil alihnya.
