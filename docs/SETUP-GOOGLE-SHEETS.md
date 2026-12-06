# Persediaan Backend Google Sheets (MyPAK-21)

Backend ini menggunakan **Google Sheets** sebagai pangkalan data, **Google Drive** untuk gambar BBM,
dan **Google Apps Script** sebagai API. Frontend di Vercel memanggil URL Web App Apps Script.

> Lakukan langkah ini **selepas** PR backend Google Sheets di-merge dan Vercel selesai deploy
> (fungsi `setup` mengambil data benih daripada `https://mypak21.vercel.app/seed.json`).

## 1. Cipta Google Sheet
1. Buka <https://sheets.new> (log masuk dengan akaun Google yang akan memiliki data).
2. Namakan fail, contohnya **MyPAK-21 Data**.

## 2. Masukkan kod Apps Script
1. Dalam Sheet tersebut: **Extensions → Apps Script**.
2. Dalam editor, buka fail `Code.gs`, padam semua kandungannya.
3. Di GitHub, buka [`apps-script/Code.gs`](../apps-script/Code.gs), tekan butang **Copy raw file**, dan tampal ke dalam editor.
4. Tekan ikon **Save** (💾). Namakan projek, contohnya **MyPAK-21 API**.

## 3. Jalankan `setup` (sekali sahaja)
1. Pada bar atas editor, pilih fungsi **`setup`** dalam senarai lungsur, kemudian tekan **Run**.
2. Google akan meminta kebenaran: **Review permissions** → pilih akaun anda →
   jika keluar "Google hasn't verified this app", tekan **Advanced → Go to MyPAK-21 API (unsafe)** → **Allow**.
   (Ini skrip anda sendiri; kebenaran diperlukan untuk Sheets, Drive dan muat turun data benih.)
3. Tunggu sehingga **Execution log** memaparkan `Selesai`. Log itu juga memaparkan:
   `AKAUN ADMIN → nama pengguna: admin | kata laluan: XXXXXXXXXXXX`
   **Salin dan simpan kata laluan ini.**
4. Kembali ke Sheet: anda akan nampak tab **Aktiviti, Kandungan, Model, DSKP, SumberDSKP, Suka**.
   Folder **MyPAK-21 Gambar BBM** juga dicipta dalam Google Drive anda.

## 4. Deploy sebagai Web App
1. Dalam editor Apps Script: **Deploy → New deployment**.
2. Klik ikon gear ⚙ di sebelah "Select type" → pilih **Web app**.
3. Isikan:
   - Description: `MyPAK-21 API`
   - **Execute as: Me**
   - **Who has access: Anyone**
4. Tekan **Deploy** dan salin **Web app URL** (berakhir dengan `/exec`).
5. Uji: buka URL itu dalam pelayar. Anda sepatutnya nampak `{"ok":true,"data":{"name":"MyPAK-21 API (Google Sheets)","ready":true}}`.

## 5. Sambungkan Vercel
1. Vercel → projek **mypak21** → **Settings → Environment Variables**.
2. Tambah: Key **`GAS_URL`**, Value = Web app URL tadi, pilih semua environment → **Save**.
3. Pergi ke **Deployments** → deployment terkini → **⋯ → Redeploy**.
4. Buka <https://mypak21.vercel.app>: jalur kuning "Mod Demo" sepatutnya hilang.
5. Klik butang **Admin** → log masuk dengan `admin` dan kata laluan dari langkah 3 → **Tukar Kata Laluan** dalam menu Akaun.

## Penyelenggaraan
- **Kemas kini kod**: tampal `Code.gs` baharu → Save → **Deploy → Manage deployments** → ✏️ edit →
  Version: **New version** → Deploy. URL kekal sama, jadi Vercel tidak perlu diubah.
- **Terlupa kata laluan admin**: dalam editor, pilih fungsi `resetAdminPassword` → Run → lihat Execution log.
- **Edit terus dalam Sheet**: boleh (contohnya membetulkan ejaan). Jangan ubah nama tab atau baris tajuk (baris 1).
  Dalam tab Aktiviti, lajur `steps` dan `images` = satu item setiap baris dalam sel; `status` = published / pending / revision / rejected.
- **Gambar**: disimpan dalam folder Drive *MyPAK-21 Gambar BBM* dan dikongsi "sesiapa yang ada pautan" supaya boleh dipaparkan di portal.
- **Kembali ke Mod Demo**: padam `GAS_URL` di Vercel dan Redeploy.
- **Had**: setiap permintaan mengambil ~1–2 saat (Apps Script). Sesuai untuk penggunaan sekolah/daerah; kuota harian Google
  untuk akaun percuma sudah mencukupi bagi trafik biasa.
