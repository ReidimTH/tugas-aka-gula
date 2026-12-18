/**
 * benchmark.js
 * Pengukuran running time presisi tinggi menggunakan performance.now()
 * hanya pada eksekusi inti Binary Search Iteratif dan Rekursif,
 * serta rendering grafik HTML5 Canvas untuk analisis kompleksitas O(log n).
 */

(function (global) {
  'use strict';

  const DEFAULT_SIZES = [100, 1000, 5000, 10000, 50000, 100000];

  /**
   * Menyiapkan array target pencarian untuk skenario tertentu agar tidak dihitung
   * ke dalam waktu eksekusi Binary Search.
   */
  function buildTargetQueries(sortedData, key, scenario, queryCount) {
    const n = sortedData.length;
    const queries = new Array(queryCount);
    const midIdx = (n - 1) >> 1;

    if (scenario === 'best') {
      const midVal = sortedData[midIdx][key];
      for (let i = 0; i < queryCount; i++) {
        queries[i] = midVal;
      }
      return queries;
    }

    if (scenario === 'worst') {
      // Alternasi target di luar batas bawah/atas & nilai pecahan yang tidak ada di data
      const minVal = sortedData[0][key] - 10;
      const maxVal = sortedData[n - 1][key] + 10;
      for (let i = 0; i < queryCount; i++) {
        queries[i] = i % 2 === 0 ? maxVal : minVal;
      }
      return queries;
    }

    // Average case: target diambil merata dari seluruh rentang dataset terurut
    const stride = n > 0 ? n / queryCount : 1;
    for (let i = 0; i < queryCount; i++) {
      const idx = Math.floor((i * 7919) % n);
      queries[i] = sortedData[idx][key];
      void stride;
    }
    return queries;
  }

  /**
   * Menjalankan benchmark lengkap untuk ukuran masukan standar:
   * [100, 1.000, 5.000, 10.000, 50.000, 100.000] (atau custom sizes).
   * Menggunakan callback onProgress(stepIndex, totalSteps, rowResult) agar UI tetap responsif.
   */
  async function runFullBenchmark(allRecords, options, onProgress) {
    const Alg = global.LogiSearchAlgorithms;
    const Data = global.LogiSearchData;

    const key = (options && options.key) || 'deliveryTime';
    const scenario = (options && options.scenario) || 'worst';
    const repetitions = (options && options.repetitions) || 100000;
    const sizes = (options && options.sizes) || DEFAULT_SIZES;

    const results = [];

    for (let s = 0; s < sizes.length; s++) {
      const size = sizes[s];

      // 1. Persiapan data uji (tidak masuk timer)
      const prepared = Data.prepareTestDataset(allRecords, size, 20261217 + size);

      // 2. Pengurutan manual menggunakan Merge Sort (tidak masuk timer Binary Search)
      const tSortStart = performance.now();
      const sorted = Alg.mergeSort(prepared.data, key);
      const sortTimeMs = performance.now() - tSortStart;

      // 3. Siapkan daftar target pencarian sebelum timer dimulai
      const queries = buildTargetQueries(sorted, key, scenario, 2048);
      const qLen = queries.length;

      // 4. Warmup singkat untuk JIT V8/browser agar hasil lebih stabil
      let warmSum = 0;
      for (let w = 0; w < 2000; w++) {
        const t = queries[w & 2047];
        warmSum += Alg.binarySearchIterative(sorted, t, key);
        warmSum += Alg.binarySearchRecursive(sorted, t, key, 0, size - 1);
      }

      // 5. Ukur Binary Search Iteratif (murni proses pencarian)
      let iterChecksum = 0;
      const tIterStart = performance.now();
      for (let r = 0; r < repetitions; r++) {
        iterChecksum += Alg.binarySearchIterative(
          sorted,
          queries[r & 2047],
          key
        );
      }
      const totalIterMs = performance.now() - tIterStart;

      // 6. Ukur Binary Search Rekursif (murni proses pencarian)
      let recChecksum = 0;
      const lastIdx = size - 1;
      const tRecStart = performance.now();
      for (let r = 0; r < repetitions; r++) {
        recChecksum += Alg.binarySearchRecursive(
          sorted,
          queries[r & 2047],
          key,
          0,
          lastIdx
        );
      }
      const totalRecMs = performance.now() - tRecStart;

      // Hitung jumlah perbandingan sampel (di luar timer)
      const traceIter = Alg.traceBinarySearchIterative(sorted, queries[0], key);
      const traceRec = Alg.traceBinarySearchRecursive(sorted, queries[0], key);

      const avgIterUs = (totalIterMs * 1000) / repetitions;
      const avgRecUs = (totalRecMs * 1000) / repetitions;

      const row = {
        size: size,
        dataMethod: prepared.method,
        sortTimeMs: sortTimeMs,
        repetitions: repetitions,
        totalIterMs: totalIterMs,
        totalRecMs: totalRecMs,
        avgIterUs: avgIterUs,
        avgRecUs: avgRecUs,
        log2n: Math.log2(size),
        maxTheoreticalSteps: Math.floor(Math.log2(size)) + 1,
        sampleIterSteps: traceIter.iterations,
        sampleRecDepth: traceRec.maxDepth,
        sampleComparisons: traceIter.comparisons,
        checksumMatch: iterChecksum === recChecksum && warmSum !== -99999999
      };

      results.push(row);

      if (typeof onProgress === 'function') {
        onProgress(s + 1, sizes.length, row);
      }

      // Yield ke event loop browser agar progress bar & UI ter-render halus (kecuali mode sync)
      if (!options || !options.sync) {
        await new Promise(function (resolve) {
          setTimeout(resolve, 16);
        });
      }
    }

    return results;
  }

  /**
   * Menghitung faktor skala c sehingga c * log2(n) cocok secara visual dengan data empiris.
   */
  function computeTheoreticalCurve(results, useTotalMs) {
    let num = 0;
    let den = 0;
    for (let i = 0; i < results.length; i++) {
      const r = results[i];
      const y = useTotalMs
        ? (r.totalIterMs + r.totalRecMs) / 2
        : (r.avgIterUs + r.avgRecUs) / 2;
      const x = r.log2n;
      num += x * y;
      den += x * x;
    }
    const c = den > 0 ? num / den : 0;
    const points = new Array(results.length);
    for (let i = 0; i < results.length; i++) {
      points[i] = c * results[i].log2n;
    }
    return points;
  }

  /**
   * Menggambar grafik garis perbandingan Binary Search Iteratif vs Rekursif vs O(log n)
   * pada elemen <canvas> dengan skala HiDPI.
   */
  function renderBenchmarkChart(canvas, results, options) {
    if (!canvas || !results || results.length === 0) return [];

    const unit = (options && options.unit) || 'us'; // 'us' per search atau 'ms' per batch
    const useTotalMs = unit === 'ms';
    const dpr = global.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const cssWidth = rect.width > 0 ? rect.width : 860;
    const cssHeight = rect.height > 0 ? rect.height : 400;

    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Background putih bersih agar bagus saat di-export ke PNG/README
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cssWidth, cssHeight);

    const pad = { top: 56, right: 32, bottom: 64, left: 78 };
    const plotW = cssWidth - pad.left - pad.right;
    const plotH = cssHeight - pad.top - pad.bottom;

    const theoretical = computeTheoreticalCurve(results, useTotalMs);

    let maxY = 0;
    for (let i = 0; i < results.length; i++) {
      const yIter = useTotalMs ? results[i].totalIterMs : results[i].avgIterUs;
      const yRec = useTotalMs ? results[i].totalRecMs : results[i].avgRecUs;
      if (yIter > maxY) maxY = yIter;
      if (yRec > maxY) maxY = yRec;
      if (theoretical[i] > maxY) maxY = theoretical[i];
    }
    maxY = maxY > 0 ? maxY * 1.18 : 1;

    // Judul Grafik
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 15px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      'Perbandingan Running Time: Binary Search Iteratif vs Rekursif',
      pad.left,
      26
    );

    ctx.fillStyle = '#64748b';
    ctx.font = '500 12px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    ctx.fillText(
      useTotalMs
        ? 'Total waktu ' +
            results[0].repetitions.toLocaleString('id-ID') +
            'x pencarian (ms) pada berbagai ukuran n'
        : 'Rata-rata waktu per 1x pencarian (mikrodetik / µs) pada berbagai ukuran n',
      pad.left,
      44
    );

    // Grid horizontal & sumbu Y
    const yTicks = 5;
    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let t = 0; t <= yTicks; t++) {
      const ratio = t / yTicks;
      const val = maxY * ratio;
      const yPos = pad.top + plotH - ratio * plotH;

      ctx.strokeStyle = t === 0 ? '#94a3b8' : '#e2e8f0';
      ctx.lineWidth = t === 0 ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, yPos);
      ctx.lineTo(pad.left + plotW, yPos);
      ctx.stroke();

      ctx.fillStyle = '#475569';
      const label = val >= 10 ? val.toFixed(1) : val.toFixed(3);
      ctx.fillText(label, pad.left - 10, yPos);
    }

    // Sumbu Y vertikal
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pad.left, pad.top);
    ctx.lineTo(pad.left, pad.top + plotH);
    ctx.stroke();

    // Label sumbu Y
    ctx.save();
    ctx.translate(20, pad.top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#334155';
    ctx.font = '600 12px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    ctx.fillText(
      useTotalMs ? 'Running Time Total (ms)' : 'Running Time / Pencarian (µs)',
      0,
      0
    );
    ctx.restore();

    // Posisi X menggunakan jarak kategori merata agar n=100..100.000 terbaca jelas
    const count = results.length;
    const hitPoints = [];

    function getX(index) {
      if (count === 1) return pad.left + plotW / 2;
      return pad.left + (index / (count - 1)) * plotW;
    }

    function getY(val) {
      return pad.top + plotH - (val / maxY) * plotH;
    }

    // Grid vertikal & label X
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let i = 0; i < count; i++) {
      const x = getX(i);
      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, pad.top);
      ctx.lineTo(x, pad.top + plotH);
      ctx.stroke();

      ctx.fillStyle = '#334155';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillText(results[i].size.toLocaleString('id-ID'), x, pad.top + plotH + 10);
    }

    ctx.fillStyle = '#334155';
    ctx.font = '600 12px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    ctx.fillText(
      'Ukuran Masukan (n data pengiriman)',
      pad.left + plotW / 2,
      pad.top + plotH + 36
    );

    // 1. Garis Teoretis O(log n)
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = '#6366f1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const x = getX(i);
      const y = getY(theoretical[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    // 2. Garis Binary Search Rekursif
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2.75;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const x = getX(i);
      const y = getY(useTotalMs ? results[i].totalRecMs : results[i].avgRecUs);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // 3. Garis Binary Search Iteratif
    ctx.strokeStyle = '#0f766e';
    ctx.lineWidth = 2.75;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const x = getX(i);
      const y = getY(useTotalMs ? results[i].totalIterMs : results[i].avgIterUs);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Marker titik data
    for (let i = 0; i < count; i++) {
      const x = getX(i);
      const valIter = useTotalMs ? results[i].totalIterMs : results[i].avgIterUs;
      const valRec = useTotalMs ? results[i].totalRecMs : results[i].avgRecUs;
      const yIter = getY(valIter);
      const yRec = getY(valRec);
      const yTheo = getY(theoretical[i]);

      // Marker Rekursif (persegi)
      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.fillRect(x - 4.5, yRec - 4.5, 9, 9);
      ctx.strokeRect(x - 4.5, yRec - 4.5, 9, 9);

      // Marker Iteratif (lingkaran)
      ctx.fillStyle = '#0f766e';
      ctx.beginPath();
      ctx.arc(x, yIter, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      hitPoints.push({
        x: x,
        yIter: yIter,
        yRec: yRec,
        yTheo: yTheo,
        row: results[i],
        theoreticalVal: theoretical[i]
      });
    }

    // Legenda di pojok kanan atas
    const legendItems = [
      { label: 'Iteratif O(log n)', color: '#0f766e', dashed: false },
      { label: 'Rekursif O(log n)', color: '#d97706', dashed: false },
      { label: 'Kurva Teoretis c·log₂(n)', color: '#6366f1', dashed: true }
    ];
    let lx = cssWidth - pad.right - 390;
    if (lx < pad.left + 260) lx = pad.left + 10;
    const ly = 20;

    for (let k = 0; k < legendItems.length; k++) {
      const item = legendItems[k];
      const ix = lx + k * 134;
      ctx.save();
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 2.5;
      if (item.dashed) ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(ix, ly);
      ctx.lineTo(ix + 18, ly);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#1e293b';
      ctx.font = '600 11px "Plus Jakarta Sans", "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.label, ix + 24, ly);
    }

    return hitPoints;
  }

  global.LogiSearchBenchmark = {
    DEFAULT_SIZES: DEFAULT_SIZES,
    runFullBenchmark: runFullBenchmark,
    renderBenchmarkChart: renderBenchmarkChart
  };
})(window);
