/**
 * dataLoader.js
 * Memuat dataset asli Amazon Delivery (Kaggle: sujalsuthar/amazon-delivery-dataset),
 * menghitung jarak tempuh Haversine (km) dari koordinat Store -> Drop,
 * serta menyediakan sampling (n <= N_asli) dan bootstrap/duplikasi (n > N_asli)
 * tanpa data buatan acak.
 */

(function (global) {
  'use strict';

  function toRadians(deg) {
    return (deg * Math.PI) / 180;
  }

  /**
   * Menghitung jarak tempuh Haversine dalam kilometer (dibulatkan 2 desimal).
   */
  function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371.0;
    const p1 = toRadians(lat1);
    const p2 = toRadians(lat2);
    const dLat = toRadians(lat2 - lat1);
    const dLon = toRadians(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(p1) * Math.cos(p2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.asin(Math.sqrt(a));
    return Math.round(R * c * 100) / 100;
  }

  /**
   * Mengubah raw CSV text menjadi array objek pengiriman yang bersih.
   */
  function parseAmazonDeliveryCsv(csvText) {
    const lines = csvText.split(/\r?\n/);
    if (lines.length < 2) return [];

    const records = [];
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;
      const cols = line.split(',');
      if (cols.length < 16) continue;

      const sLat = parseFloat(cols[3]);
      const sLon = parseFloat(cols[4]);
      const dLat = parseFloat(cols[5]);
      const dLon = parseFloat(cols[6]);
      const deliveryTime = parseInt(cols[14], 10);

      if (
        isNaN(sLat) ||
        isNaN(sLon) ||
        isNaN(dLat) ||
        isNaN(dLon) ||
        isNaN(deliveryTime)
      ) {
        continue;
      }
      if (Math.abs(sLat) < 1 || Math.abs(dLat) < 1) continue;

      const dist = haversineKm(sLat, sLon, dLat, dLon);
      if (dist <= 0 || dist > 100) continue;

      const ratingRaw = cols[2].trim();
      const rating =
        ratingRaw && ratingRaw.toLowerCase() !== 'nan'
          ? parseFloat(ratingRaw)
          : null;
      const weatherRaw = cols[10].trim();
      const trafficRaw = cols[11].trim();

      records.push({
        orderId: cols[0].trim(),
        deliveryTime: deliveryTime,
        distanceKm: dist,
        category: cols[15].trim(),
        area: cols[13].trim(),
        weather:
          weatherRaw && weatherRaw.toLowerCase() !== 'nan'
            ? weatherRaw
            : 'Unknown',
        traffic:
          trafficRaw && trafficRaw.toLowerCase() !== 'nan'
            ? trafficRaw
            : 'Unknown',
        vehicle: cols[12].trim(),
        agentRating: rating,
        orderDate: cols[7].trim()
      });
    }

    return records;
  }

  /**
   * Mengonversi array kompak dari window.AMAZON_DELIVERY_ROWS menjadi objek pengiriman.
   */
  function hydrateCompactRows(rows) {
    const records = new Array(rows.length);
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      records[i] = {
        orderId: r[0],
        deliveryTime: r[1],
        distanceKm: r[2],
        category: r[3],
        area: r[4],
        weather: r[5],
        traffic: r[6],
        vehicle: r[7],
        agentRating: r[8],
        orderDate: r[9]
      };
    }
    return records;
  }

  /**
   * Memuat dataset asli: memanfaatkan bundle dataset.js (yang dikonversi langsung dari
   * amazon_delivery.csv) agar instan baik di localhost maupun file://, atau fallback
   * ke fetch('./data/amazon_delivery.csv') jika bundle belum termuat.
   */
  async function loadRealDataset() {
    if (
      Array.isArray(global.AMAZON_DELIVERY_ROWS) &&
      global.AMAZON_DELIVERY_ROWS.length > 0
    ) {
      const hydrated = hydrateCompactRows(global.AMAZON_DELIVERY_ROWS);
      return {
        records: hydrated,
        source: 'amazon_delivery.csv (40.046 record valid)',
        rawCount: hydrated.length
      };
    }

    try {
      const res = await fetch('./data/amazon_delivery.csv');
      if (res.ok) {
        const text = await res.text();
        const parsed = parseAmazonDeliveryCsv(text);
        if (parsed.length > 0) {
          return {
            records: parsed,
            source: 'amazon_delivery.csv (HTTP fetch)',
            rawCount: parsed.length
          };
        }
      }
    } catch (_err) {
      // Abaikan jika gagal fetch
    }

    throw new Error('Dataset Amazon Delivery tidak ditemukan.');
  }

  /**
   * PRNG deterministik (Mulberry32) agar sampling & bootstrap konsisten dan dapat direproduksi.
   */
  function createSeededRng(seed) {
    let state = seed >>> 0;
    return function () {
      state += 0x6d2b79f5;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Menyiapkan data uji ukuran `targetSize` dari dataset asli:
   * - Jika targetSize <= allRecords.length: sampling tanpa pengembalian (Fisher-Yates parsial).
   * - Jika targetSize > allRecords.length: mengambil seluruh data asli + bootstrap (sampling dengan pengembalian).
   */
  function prepareTestDataset(allRecords, targetSize, seed) {
    const n = allRecords.length;
    const rng = createSeededRng(seed || 20261217);
    const result = new Array(targetSize);

    if (targetSize <= n) {
      // Sampling indeks tanpa duplikasi menggunakan partial Fisher-Yates
      const indices = new Int32Array(n);
      for (let i = 0; i < n; i++) indices[i] = i;
      for (let i = 0; i < targetSize; i++) {
        const j = i + Math.floor(rng() * (n - i));
        const tmp = indices[i];
        indices[i] = indices[j];
        indices[j] = tmp;
        result[i] = allRecords[indices[i]];
      }
      return {
        data: result,
        method: 'Sampling dari dataset asli'
      };
    }

    // Bootstrap / duplikasi dari data asli untuk targetSize > n
    for (let i = 0; i < n; i++) {
      result[i] = allRecords[i];
    }
    for (let i = n; i < targetSize; i++) {
      const pick = Math.floor(rng() * n);
      result[i] = allRecords[pick];
    }

    return {
      data: result,
      method: 'Dataset asli + Bootstrap/duplikasi'
    };
  }

  global.LogiSearchData = {
    loadRealDataset: loadRealDataset,
    prepareTestDataset: prepareTestDataset,
    haversineKm: haversineKm
  };
})(window);
