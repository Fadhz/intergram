# Chat Fadhz

Alamat aktif: https://chatbot.smafta.sch.id/

Server: hosting cPanel, Setup Node.js App, Node.js 20.20, Application root `intergram`, startup `passenger.cjs`, mode Production.

Bot: Telegram pribadi milik pengguna. Tidak memakai bot atau server publik Intergram.

`PUBLIC_URL` pada environment cPanel harus `https://chatbot.smafta.sch.id`. Token dan webhook secret hanya disimpan di cPanel. Jangan masukkan ke GitHub.

GitHub Pages https://fadhz.github.io/intergram/ mengarahkan pengunjung ke alamat aktif. Sumber Pages: branch master, folder /docs. Skrip widget publik sudah tidak dimuat oleh halaman ini.

Pengguna mengonfirmasi `/healthz` menampilkan `{"status":"ready"}`, pesan web masuk ke bot pribadi, dan Reply dari Telegram tampil kembali di website. Konfirmasi diterima pada sesi pemasangan 22 Desember 2026.

Gunakan Reply pada pesan pengunjung yang diawali `[visitor:...]`. Pesan admin biasa tidak disiarkan ke pengunjung. Biarkan halaman chat tetap terbuka untuk menerima balasan; riwayat browser hilang saat halaman dimuat ulang.

Kode server aktif berada di `selfhost/`. Perubahan kode di GitHub tidak otomatis memperbarui instalasi cPanel: upload file yang berubah dan Restart aplikasi, lalu uji kembali kirim-balas.
