# LogiSearch — Analisis Efisiensi Binary Search (Iteratif & Rekursif) pada Data Logistik & Pengiriman

> **Tugas Besar Mata Kuliah Analisis Kompleksitas Algoritma (AKA)**  
> **Kelompok Gula:** *(103022500023_Muhammad Riyadh, 103022500067 Dimas 'Aziiz Zaky Saputra, 103022500060 Zaidan Muryidan Mussafa)*  
> **Kelas:** *(SE4903)*  
> **Nama Repositori Disarankan:** `Gula_SE4903_LogiSearch-BinarySearch`

---

## 1. Latar Belakang Masalah & Relevansi Algoritma

Pada operasional **Logistik & Pengiriman** skala besar, sistem manajemen pengiriman menyimpan puluhan hingga ratusan ribu catatan pengiriman paket (waktu pengiriman, jarak tempuh dari toko ke lokasi pelanggan, cuaca, kepadatan lalu lintas, hingga performa kurir). Ketika tim operasional atau *customer support* perlu melacak paket berdasarkan **waktu pengiriman (`Delivery_Time` dalam menit)** atau **jarak tempuh (`Distance_km` via rumus Haversine)** secara *real-time*, metode pencarian linear (*Linear Search*) membutuhkan hingga $O(n)$ perbandingan dan menjadi lambat seiring pertumbuhan data.

**Binary Search (Pencarian Biner)** sangat relevan untuk studi kasus ini karena:
1. Data pengiriman yang telah terurut menaik (*ascending*) berdasarkan waktu pengiriman atau jarak tempuh dapat ditelusuri dengan membagi dua ruang pencarian pada setiap langkah (**Divide and Conquer**).
2. Pada dataset berukuran $100.000$ paket, *Linear Search* bisa memakan hingga $100.000$ pengecekan, sedangkan *Binary Search* paling banyak hanya membutuhkan $\lfloor \log_2(100.000) \rfloor + 1 = 17$ langkah perbandingan.
3. Sebelum pencarian dilakukan, data diurutkan menggunakan implementasi manual **Bottom-Up Merge Sort** ($O(n \log n)$) tanpa memanggil fungsi bawaan bahasa pemrograman seperti `Array.prototype.sort()`.

---

## 2. Dataset Studi Kasus

- **Sumber Dataset:** [Amazon Delivery Dataset — Kaggle (`sujalsuthar/amazon-delivery-dataset`)](https://www.kaggle.com/datasets/sujalsuthar/amazon-delivery-dataset)
- **File Asli:** [`src/data/amazon_delivery.csv`](./src/data/amazon_delivery.csv) (43.739 baris total).
- **Pra-pemrosesan & Validasi:** Setelah memfilter koordinat bernilai `0.0` dan anomali koordinat (> 100 km), diperoleh **40.046 record pengiriman yang valid**. Jarak tempuh dihitung dari koordinat `Store_Latitude/Longitude` menuju `Drop_Latitude/Longitude` menggunakan rumus **Haversine** (km).
- **Strategi Persiapan Data Uji:**
  - **Ukuran kecil ($n \le 40.046$):** menggunakan **sampling deterministik** tanpa pengembalian dari dataset asli ($n = 100, 1.000, 5.000, 10.000$).
  - **Ukuran besar ($n > 40.046$):** menggunakan seluruh data asli ditambah **bootstrap / duplikasi** dari dataset asli ($n = 50.000, 100.000$), tanpa data acak buatan sendiri.

---

## 3. Deskripsi & Implementasi Algoritma

Seluruh algoritma diimplementasikan secara manual di [`src/js/algorithms.js`](./src/js/algorithms.js) tanpa menggunakan fungsi `sort()` atau `search()`/`indexOf()`/`find()` bawaan JavaScript.

### A. Pengurutan Awal: Bottom-Up Merge Sort (Manual)
Digunakan untuk mengurutkan record pengiriman berdasarkan `deliveryTime` atau `distanceKm` sebelum *Binary Search* dijalankan, dengan kompleksitas waktu terjamin $O(n \log n)$ dan pendekatan iteratif agar aman terhadap batas *call stack* pada $n = 100.000+$.

### B. Binary Search Iteratif
Menggunakan perulangan `while (low <= high)` dengan memperbarui pointer `low` dan `high` tanpa pemanggilan fungsi bersarang.

```javascript
function binarySearchIterative(arr, target, key) {
  let low = 0;
  let high = arr.length - 1;

  while (low <= high) {
    const mid = low + ((high - low) >> 1);
    const midVal = arr[mid][key];

    if (midVal === target) return mid;
    if (midVal < target) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return -1;
}
```

### C. Binary Search Rekursif
Memecah rentang pencarian melalui pemanggilan fungsi rekursif pada separuh kiri atau kanan hingga ditemukan atau mencapai *base case* (`low > high`).

```javascript
function binarySearchRecursive(arr, target, key, low = 0, high = arr.length - 1) {
  if (low > high) return -1;

  const mid = low + ((high - low) >> 1);
  const midVal = arr[mid][key];

  if (midVal === target) return mid;
  if (midVal < target) {
    return binarySearchRecursive(arr, target, key, mid + 1, high);
  }
  return binarySearchRecursive(arr, target, key, low, mid - 1);
}
```

### D. Kelas Kompleksitas Teoretis

| Aspek | Binary Search Iteratif | Binary Search Rekursif |
| :--- | :---: | :---: |
| **Best Case (Waktu)** | $O(1)$ *(target tepat di `mid` awal)* | $O(1)$ *(target tepat di `mid` awal)* |
| **Average Case (Waktu)** | $O(\log n)$ | $O(\log n)$ |
| **Worst Case (Waktu)** | $O(\log n)$ | $O(\log n)$ |
| **Kompleksitas Ruang** | $O(1)$ *(hanya variabel `low`, `mid`, `high`)* | $O(\log n)$ *(menumpuk frame di call stack)* |

---

## 4. Tampilan Aplikasi Web

### 1. Pencarian Paket (Explorer)
Pengguna dapat memilih atribut pencarian (`Waktu Pengiriman` atau `Jarak Tempuh Haversine`), ukuran data uji, dan melihat waktu eksekusi murni beserta daftar seluruh paket yang cocok.

![Tampilan Pencarian Paket](./screenshots/app-search.png)

### 2. Visualisasi Langkah & Call Stack
Menampilkan pergerakan indeks `L` (`low`), `M` (`mid`), `H` (`high`) pada 24 sampel nyata sekaligus membandingkan jejak iterasi dengan kedalaman *call stack* rekursif.

![Visualisasi Langkah Binary Search](./screenshots/app-visualizer.png)

---

## 5. Pengukuran Running Time & Analisis Efisiensi

Pengukuran dilakukan menggunakan fungsi berpresisi tinggi **`performance.now()`** pada engine browser (Microsoft Edge / V8). Timer **hanya** membungkus eksekusi inti algoritma `binarySearchIterative` dan `binarySearchRecursive` pada array yang sudah terurut (waktu `mergeSort`, persiapan target, dan render DOM dipisahkan). Karena satu panggilan *Binary Search* berlangsung di bawah resolusi sub-mikrodetik, setiap ukuran masukan diukur menggunakan **100.000× pengulangan pencarian** pada skenario **Worst Case** (target tidak berada di array, sehingga menempuh kedalaman penuh $\lfloor \log_2 n \rfloor + 1$).

### Grafik Perbandingan Running Time

![Grafik Benchmark Binary Search Iteratif vs Rekursif](./screenshots/benchmark-chart.png)

### Tabel Hasil Pengukuran Empiris (`Delivery_Time`, Worst Case, 100.000× Pencarian)

| Ukuran ($n$) | Metode Data Uji | $\log_2(n)$ | Max Langkah Teoretis | Merge Sort (ms) | Iteratif Total (ms) | Iteratif / Cari ($\mu\text{s}$) | Rekursif Total (ms) | Rekursif / Cari ($\mu\text{s}$) | Rasio Rek / Iter |
| ---: | :--- | ---: | :---: | ---: | ---: | ---: | ---: | ---: | :---: |
| **100** | Sampling dari dataset asli | 6.64 | 7 langkah | 0.10 ms | 2.20 ms | **0.022 µs** | 4.10 ms | **0.041 µs** | 1.86× |
| **1.000** | Sampling dari dataset asli | 9.97 | 10 langkah | 0.20 ms | 3.60 ms | **0.036 µs** | 6.30 ms | **0.063 µs** | 1.75× |
| **5.000** | Sampling dari dataset asli | 12.29 | 13 langkah | 0.80 ms | 3.20 ms | **0.032 µs** | 7.90 ms | **0.079 µs** | 2.47× |
| **10.000** | Sampling dari dataset asli | 13.29 | 14 langkah | 1.80 ms | 3.90 ms | **0.039 µs** | 9.80 ms | **0.098 µs** | 2.51× |
| **50.000** | Dataset asli + Bootstrap/duplikasi | 15.61 | 16 langkah | 8.40 ms | 4.20 ms | **0.042 µs** | 9.70 ms | **0.097 µs** | 2.31× |
| **100.000** | Dataset asli + Bootstrap/duplikasi | 16.61 | 17 langkah | 16.80 ms | 5.20 ms | **0.052 µs** | 10.80 ms | **0.108 µs** | 2.08× |

### Analisis Perbandingan (Iteratif vs Rekursif)

1. **Kesesuaian dengan Kelas Kompleksitas $O(\log n)$:**
   - Saat ukuran data melonjak **1.000×** (dari $n = 100$ menjadi $n = 100.000$), nilai $\log_2(n)$ hanya bertambah **2.50×** (dari $6.64$ menjadi $16.61$, atau $7 \to 17$ langkah maksimum).
   - Secara empiris, waktu pencarian **Binary Search Iteratif** hanya meningkat **2.36×** ($0.022\,\mu\text{s} \to 0.052\,\mu\text{s}$) dan **Binary Search Rekursif** meningkat **2.63×** ($0.041\,\mu\text{s} \to 0.108\,\mu\text{s}$). Pertumbuhan sub-linear yang sangat landai ini mengonfirmasi bahwa kedua implementasi berada pada kelas kompleksitas waktu **$O(\log n)$**.
2. **Perbandingan Efisiensi Praktis:**
   - Versi **Iteratif** secara konsisten **1.75× hingga 2.51× lebih cepat** daripada versi **Rekursif** pada seluruh ukuran masukan.
   - Hal ini terjadi karena versi rekursif menanggung *overhead* pembuatan *stack frame* dan pemanggilan fungsi sebanyak $\approx \log_2(n)$ kali untuk setiap pencarian (kompleksitas ruang $O(\log n)$), sedangkan versi iteratif hanya memperbarui variabel lokal di dalam satu *loop* tanpa alokasi *call stack* (kompleksitas ruang $O(1)$).
3. **Kesimpulan Rekomendasi:**
   - Untuk sistem produksi pencarian data pengiriman paket bervolume tinggi, **Binary Search Iteratif** lebih direkomendasikan karena lebih cepat, hemat memori ($O(1)$), dan bebas risiko *stack overflow*, sementara **Binary Search Rekursif** lebih ringkas secara konseptual untuk menjelaskan struktur *Divide and Conquer*.

---

## 6. Struktur Repositori

```text
Tubes AKA/
├── README.md
├── src/
│   ├── index.html                  # Halaman utama aplikasi web (3 tab interaktif)
│   ├── css/
│   │   └── styles.css              # Styling antarmuka aplikasi
│   ├── js/
│   │   ├── algorithms.js           # Implementasi manual Merge Sort & Binary Search (Iteratif & Rekursif)
│   │   ├── dataLoader.js           # Loader dataset asli, rumus Haversine, sampling & bootstrap
│   │   ├── benchmark.js            # Mesin pengukuran performance.now() & renderer grafik Canvas
│   │   └── app.js                  # Controller UI Explorer, Visualizer, dan Benchmark
│   └── data/
│       ├── amazon_delivery.csv     # Dataset asli Amazon Delivery dari Kaggle
│       └── dataset.js              # Bundle data valid (40.046 record) untuk dukungan mode offline/file://
└── screenshots/
    ├── app-search.png              # Screenshot Tab Pencarian Paket
    ├── app-visualizer.png          # Screenshot Tab Visualisasi Langkah & Call Stack
    └── benchmark-chart.png         # Screenshot Grafik & Tabel Hasil Benchmark
```

---

## 7. Cara Menjalankan Aplikasi Secara Lokal

### Opsi 1 — Menggunakan Server HTTP Lokal (Direkomendasikan)
Jalankan perintah berikut di terminal pada folder root repositori:

```bash
python -m http.server 8765 --directory src
```

Lalu buka browser dan akses: **`http://localhost:8765`**

### Opsi 2 — Langsung Buka File HTML
Buka file [`src/index.html`](./src/index.html) langsung di browser (Chrome / Edge / Firefox). Aplikasi telah menyertakan `src/data/dataset.js` sehingga tetap berjalan penuh meskipun melalui protokol `file://`.


