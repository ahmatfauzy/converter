# FlipSheet

FlipSheet converts CSV files into Excel workbooks in your browser. Files are processed locally and are not uploaded to a server.

## Fitur

- Pilih atau drag and drop satu atau beberapa file CSV (maksimal 50 MB per file).
- Setiap CSV menjadi file XLSX terpisah dengan nama yang mengikuti file asal. Tombol download mengunduh semua hasil konversi.
- Untuk satu CSV, nama file hasil dan nama worksheet bisa diatur. Untuk beberapa CSV, tiap workbook menggunakan worksheet `Sheet1`.
- Pratinjau data, jumlah baris dan kolom, deteksi delimiter otomatis, serta pilihan delimiter koma, titik koma, tab, atau pipe.
- Dukungan encoding UTF-8, Windows-1252, UTF-16 LE, dan UTF-16 BE.
- Pilihan baris pertama sebagai header dan penyesuaian lebar kolom otomatis.
- Kapitalisasi teks dipertahankan. Nol di depan nilai numerik dihapus (misalnya `01` menjadi `1`); ID lain, angka panjang, dan nilai yang menyerupai formula dijaga sebagai teks. Angka aman tetap bertipe angka di Excel.
- File diproses di browser menggunakan Web Worker. XLSX menggunakan format ExcelJS.
- Menghormati preferensi reduced motion; halaman sukses menampilkan confetti fullscreen bila animasi diizinkan.

## Teknologi

- SvelteKit, Svelte 5, dan TypeScript
- Bun sebagai package manager
- Tailwind CSS 4 dan shadcn-svelte
- ExcelJS untuk membuat file XLSX
- GSAP dan `svelte-confetti` untuk animasi

## Menjalankan secara lokal

```sh
bun install --frozen-lockfile
bun run dev
```

Buka alamat lokal yang ditampilkan Vite di terminal.

## Perintah proyek

```sh
bun run check       # sinkronisasi SvelteKit dan pemeriksaan tipe
bun run lint        # pemeriksaan Prettier dan ESLint
bun run test        # unit test dan end-to-end test
bun run build       # production build
bun run preview     # preview production build
```
