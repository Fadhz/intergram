# Intergram dengan bot pribadi Fadhz

Server Node.js 20.20+ terpisah dari kode Intergram lama. Express 5 dan Socket.IO 4 melayani halaman dan chat tanpa build frontend. Token hanya digunakan server untuk API resmi Telegram. Tidak menggunakan server atau bot publik Intergram.

## Instalasi aktif

Alamat: https://chatbot.smafta.sch.id/ — hosting cPanel dengan Node.js 20.20 dan startup `passenger.cjs`. Pengguna telah mengonfirmasi pesan web masuk ke bot pribadi dan balasan Telegram tampil kembali di website. GitHub Pages diarahkan ke alamat ini. Panduan instalasi: [CPANEL.md](CPANEL.md).

Perubahan di GitHub tidak otomatis tersalin ke cPanel; upload perubahan lalu Restart aplikasi.

## Render (pilihan alternatif)

1. Buat Blueprint dari repositori `Fadhz/intergram`, branch `master`, file `render.yaml`. Gunakan plan Free untuk uji coba.
2. Masukkan token dari BotFather langsung sebagai secret `TELEGRAM_TOKEN`. Jangan commit token.
3. Chat ID penerima sudah diatur ke `130836744`; ubah bila penerima berbeda. `TELEGRAM_WEBHOOK_SECRET` dibuat Render. `RENDER_EXTERNAL_URL` otomatis dipakai untuk webhook HTTPS.
4. Buka bot pribadi di Telegram dan tekan Start. Bot harus dikhususkan untuk aplikasi ini. Server menolak mengambil alih webhook aplikasi lain.
5. Setelah deployment Ready, buka URL Render, kirim pesan, lalu gunakan Reply pada pesan `[visitor:...]` di Telegram. Balasan hanya dikirim ke sesi pengunjung tersebut.
6. Jika pindah ke Render, setelah uji kirim-balas berhasil perbarui pengalihan GitHub Pages dari domain cPanel ke URL server baru.

Render Free tidur setelah 15 menit tanpa trafik; aktif kembali sekitar satu menit. Tidak ada database atau penyimpanan pesan di server. Percakapan web ada di memori halaman dan hilang saat refresh; Telegram menyimpan pesan yang diterimanya. Pengunjung harus tetap terhubung untuk menerima balasan. Batas 15 pesan per menit per alamat IP, maksimal 3000 karakter. Jalankan satu instance; scale-out membutuhkan adapter bersama.

Untuk mencoba lokal: `npm ci`, salin `.env.example` menjadi `.env`, isi secret secara lokal, lalu `node --env-file=.env server.js`. `PUBLIC_URL` harus alamat HTTPS publik yang menunjuk ke server ini. `npm test` menggunakan Telegram mock dan tidak mengirim pesan asli.

## Pemeriksaan

`/healthz` hanya mengembalikan Ready setelah verifikasi bot dan pendaftaran webhook berhasil. Log tidak mencetak token, isi pesan, atau URL API yang memuat token. Webhook memerlukan secret Telegram dan hanya menerima balasan dari akun penerima. Sesi pengunjung acak dibuat menggunakan Web Crypto dan disimpan di sessionStorage. Pesan biasa admin tidak disiarkan.

Lisensi MPL-2.0 sesuai LICENSE di root repositori. Proyek asal: https://github.com/idoco/intergram.

## cPanel

Gunakan startup `passenger.cjs`. Lihat [CPANEL.md](CPANEL.md) untuk pengaturan hosting. Paket telah diuji dengan Node.js 20.20.0 menggunakan Telegram mock. Pengguna juga telah mengonfirmasi pengiriman dan balasan Telegram asli pada instalasi cPanel.
