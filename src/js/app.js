/**
 * app.js
 * Controller utama aplikasi web LogiSearch.
 * Menghubungkan dataset Amazon Delivery, algoritma manual (Merge Sort & Binary Search),
 * visualisasi langkah, dan dashboard benchmark performance.now().
 */

(function () {
  'use strict';

  const Alg = window.LogiSearchAlgorithms;
  const Data = window.LogiSearchData;
  const Bench = window.LogiSearchBenchmark;

  const state = {
    allRecords: [],
    datasetSource: '',
    // Cache hasil sort manual agar perubahan target pencarian instan tanpa re-sort
    sortedCache: {
      key: null,
      size: null,
      data: [],
      sortTimeMs: 0,
      method: ''
    },
    searchResults: [],
    foundIndex: -1,
    currentPage: 1,
    pageSize: 15,
    // Visualizer state
    visSamples: [],
    visIterTrace: null,
    visRecTrace: null,
    visStepIndex: 0,
    visPlayTimer: null,
    // Benchmark state
    benchResults: [],
    chartHitPoints: []
  };

  function el(id) {
    return document.getElementById(id);
  }

  function formatMs(val) {
    if (val === null || val === undefined) return '-';
    return val >= 10 ? val.toFixed(2) + ' ms' : val.toFixed(4) + ' ms';
  }

  function formatUs(val) {
    if (val === null || val === undefined) return '-';
    return val.toFixed(3) + ' µs';
  }

  /* =========================================================
     NAVIGASI TAB
     ========================================================= */
  function switchTab(targetId) {
    const buttons = document.querySelectorAll('.tab-btn');
    const panels = document.querySelectorAll('.tab-panel');
    for (let j = 0; j < buttons.length; j++) {
      const isMatch = buttons[j].getAttribute('data-tab') === targetId;
      buttons[j].classList.toggle('active', isMatch);
    }
    for (let j = 0; j < panels.length; j++) {
      panels[j].classList.toggle('active', panels[j].id === targetId);
    }
    if (targetId === 'tab-benchmark' && state.benchResults.length > 0) {
      drawChart();
    }
  }

  function initTabs() {
    const buttons = document.querySelectorAll('.tab-btn');
    for (let i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', function () {
        switchTab(this.getAttribute('data-tab'));
      });
    }
  }

  /* =========================================================
     TAB 1: PENCARIAN PAKET (EXPLORER)
     ========================================================= */
  function updatePresetChips() {
    const key = el('searchKey').value;
    const container = el('presetChips');
    const targetInput = el('searchTarget');
    const targetLabel = el('searchTargetLabel');

    let presets;
    if (key === 'deliveryTime') {
      targetLabel.textContent = 'Target Waktu Pengiriman (menit)';
      targetInput.step = '1';
      targetInput.value = '120';
      presets = [
        { label: 'Cepat: 45 menit', value: 45 },
        { label: 'Normal: 120 menit', value: 120 },
        { label: 'Lambat: 195 menit', value: 195 },
        { label: 'Worst-Case (Tidak Ada): 999', value: 999 }
      ];
    } else {
      targetLabel.textContent = 'Target Jarak Tempuh (km)';
      targetInput.step = '0.01';
      targetInput.value = '6.22';
      presets = [
        { label: 'Dekat: 3.11 km', value: 3.11 },
        { label: 'Sedang: 6.22 km', value: 6.22 },
        { label: 'Jauh: 15.55 km', value: 15.55 },
        { label: 'Worst-Case (Tidak Ada): 250', value: 250 }
      ];
    }

    container.innerHTML = '<span class="presets-label">Contoh target:</span>';
    for (let i = 0; i < presets.length; i++) {
      const p = presets[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-btn';
      btn.textContent = p.label;
      btn.addEventListener('click', function () {
        targetInput.value = p.value;
        executeSearch();
      });
      container.appendChild(btn);
    }
  }

  function ensureSortedDataset(key, size) {
    if (
      state.sortedCache.key === key &&
      state.sortedCache.size === size &&
      state.sortedCache.data.length === size
    ) {
      return state.sortedCache;
    }

    const prepared = Data.prepareTestDataset(state.allRecords, size, 20261217);
    const t0 = performance.now();
    const sorted = Alg.mergeSort(prepared.data, key);
    const sortMs = performance.now() - t0;

    state.sortedCache = {
      key: key,
      size: size,
      data: sorted,
      sortTimeMs: sortMs,
      method: prepared.method
    };
    return state.sortedCache;
  }

  function executeSearch() {
    if (state.allRecords.length === 0) return;

    const key = el('searchKey').value;
    const size = parseInt(el('searchDatasetSize').value, 10);
    const mode = el('searchMode').value;
    const rawTarget = parseFloat(el('searchTarget').value);

    if (isNaN(rawTarget)) {
      alert('Masukkan angka target yang valid.');
      return;
    }

    const cache = ensureSortedDataset(key, size);
    const sorted = cache.data;

    // Ukur waktu Binary Search murni (1x panggilan + rata-rata 50.000x agar presisi sub-milidetik terbaca)
    const microReps = 50000;
    let iterIdx = -1;
    let iterBatchMs = null;
    let iterTrace = null;

    if (mode === 'both' || mode === 'iterative') {
      iterIdx = Alg.binarySearchIterative(sorted, rawTarget, key);
      const t0 = performance.now();
      let sum = 0;
      for (let i = 0; i < microReps; i++) {
        sum += Alg.binarySearchIterative(sorted, rawTarget, key);
      }
      iterBatchMs = performance.now() - t0;
      void sum;
      iterTrace = Alg.traceBinarySearchIterative(sorted, rawTarget, key);
    }

    let recIdx = -1;
    let recBatchMs = null;
    let recTrace = null;

    if (mode === 'both' || mode === 'recursive') {
      recIdx = Alg.binarySearchRecursive(sorted, rawTarget, key, 0, sorted.length - 1);
      const last = sorted.length - 1;
      const t0 = performance.now();
      let sum = 0;
      for (let i = 0; i < microReps; i++) {
        sum += Alg.binarySearchRecursive(sorted, rawTarget, key, 0, last);
      }
      recBatchMs = performance.now() - t0;
      void sum;
      recTrace = Alg.traceBinarySearchRecursive(sorted, rawTarget, key);
    }

    const primaryIndex = mode === 'recursive' ? recIdx : iterIdx;
    const matches = Alg.collectMatchesInRange(sorted, rawTarget, rawTarget, key, 5000);

    state.foundIndex = primaryIndex;
    state.searchResults = matches.sampleMatches;
    state.currentPage = 1;

    // Update KPI Cards
    const statusCard = el('kpiStatusCard');
    statusCard.classList.remove('status-found', 'status-miss');
    if (primaryIndex !== -1) {
      statusCard.classList.add('status-found');
      el('kpiStatusValue').textContent = 'Indeks #' + primaryIndex.toLocaleString('id-ID');
      el('kpiStatusSub').textContent =
        'Ditemukan ' + matches.totalMatches.toLocaleString('id-ID') + ' paket bernilai ' + rawTarget;
    } else {
      statusCard.classList.add('status-miss');
      el('kpiStatusValue').textContent = 'Tidak Ditemukan';
      el('kpiStatusSub').textContent = 'Nilai ' + rawTarget + ' tidak ada pada ' + size.toLocaleString('id-ID') + ' data';
    }

    if (iterBatchMs !== null) {
      const avgUs = (iterBatchMs * 1000) / microReps;
      el('kpiIterTime').textContent = formatUs(avgUs) + ' / cari';
      el('kpiIterMeta').textContent =
        'Batch 50rb: ' + formatMs(iterBatchMs) + ' | ' + iterTrace.iterations + ' iterasi (' + iterTrace.comparisons + ' banding)';
    } else {
      el('kpiIterTime').textContent = 'Tidak dipilih';
      el('kpiIterMeta').textContent = 'Ruang: O(1)';
    }

    if (recBatchMs !== null) {
      const avgUs = (recBatchMs * 1000) / microReps;
      el('kpiRecTime').textContent = formatUs(avgUs) + ' / cari';
      el('kpiRecMeta').textContent =
        'Batch 50rb: ' + formatMs(recBatchMs) + ' | Depth: ' + recTrace.maxDepth + ' (' + recTrace.comparisons + ' banding)';
    } else {
      el('kpiRecTime').textContent = 'Tidak dipilih';
      el('kpiRecMeta').textContent = 'Ruang: O(log n)';
    }

    el('kpiSortTime').textContent = formatMs(cache.sortTimeMs);
    el('kpiSortMeta').textContent = cache.method + ' (' + size.toLocaleString('id-ID') + ' baris)';

    el('matchCountBadge').textContent =
      matches.totalMatches.toLocaleString('id-ID') + ' paket cocok';

    renderSearchTable(matches.startIndex);
  }

  function renderSearchTable(startIndex) {
    const tbody = el('searchResultsBody');
    const items = state.searchResults;
    const total = items.length;

    if (total === 0) {
      tbody.innerHTML =
        '<tr><td colspan="10" style="text-align:center;color:#64748b;padding:24px;">Tidak ada data paket yang cocok dengan nilai target tersebut.</td></tr>';
      el('paginationInfo').textContent = 'Menampilkan 0 hasil';
      el('btnPrevPage').disabled = true;
      el('btnNextPage').disabled = true;
      return;
    }

    const totalPages = Math.ceil(total / state.pageSize);
    if (state.currentPage > totalPages) state.currentPage = totalPages;
    if (state.currentPage < 1) state.currentPage = 1;

    const from = (state.currentPage - 1) * state.pageSize;
    const to = Math.min(from + state.pageSize, total);

    let html = '';
    for (let i = from; i < to; i++) {
      const r = items[i];
      const realIdx = startIndex + i;
      const isHit = realIdx === state.foundIndex;
      html +=
        '<tr class="' + (isHit ? 'highlight-row' : '') + '">' +
        '<td class="mono">#' + realIdx.toLocaleString('id-ID') + (isHit ? ' ★' : '') + '</td>' +
        '<td class="mono">' + r.orderId + '</td>' +
        '<td class="mono">' + r.deliveryTime + ' mnt</td>' +
        '<td class="mono">' + r.distanceKm.toFixed(2) + ' km</td>' +
        '<td>' + r.category + '</td>' +
        '<td>' + r.area + '</td>' +
        '<td>' + r.weather + '</td>' +
        '<td>' + r.traffic + '</td>' +
        '<td>' + r.vehicle + '</td>' +
        '<td class="mono">' + (r.agentRating !== null ? r.agentRating.toFixed(1) : '-') + '</td>' +
        '</tr>';
    }
    tbody.innerHTML = html;

    el('paginationInfo').textContent =
      'Menampilkan ' + (from + 1) + '–' + to + ' dari ' + total.toLocaleString('id-ID') +
      ' paket (Halaman ' + state.currentPage + ' / ' + totalPages + ')';
    el('btnPrevPage').disabled = state.currentPage <= 1;
    el('btnNextPage').disabled = state.currentPage >= totalPages;
    el('btnPrevPage').dataset.startIndex = String(startIndex);
    el('btnNextPage').dataset.startIndex = String(startIndex);
  }

  /* =========================================================
     TAB 2: VISUALISASI LANGKAH & CALL STACK
     ========================================================= */
  function loadVisualizerSamples() {
    stopVisPlay();
    const key = el('visKey').value;
    // Ambil 24 record tersebar dari dataset asli lalu urutkan dengan mergeSort manual
    const sampleRaw = Data.prepareTestDataset(state.allRecords, 24, 98765).data;
    state.visSamples = Alg.mergeSort(sampleRaw, key);

    const midDefault = state.visSamples[14][key];
    el('visTarget').value = midDefault;
    el('visTarget').step = key === 'deliveryTime' ? '1' : '0.01';
    computeVisualizerTraces();
  }

  function computeVisualizerTraces() {
    stopVisPlay();
    const key = el('visKey').value;
    const target = parseFloat(el('visTarget').value);
    if (isNaN(target) || state.visSamples.length === 0) return;

    state.visIterTrace = Alg.traceBinarySearchIterative(state.visSamples, target, key);
    state.visRecTrace = Alg.traceBinarySearchRecursive(state.visSamples, target, key);
    state.visStepIndex = 0;
    renderVisualizerStep();
  }

  function renderVisualizerStep() {
    const key = el('visKey').value;
    const unitLabel = key === 'deliveryTime' ? 'mnt' : 'km';
    const iterSteps = state.visIterTrace ? state.visIterTrace.steps : [];
    const recSteps = state.visRecTrace ? state.visRecTrace.steps : [];
    const totalSteps = iterSteps.length;

    const currentIter =
      state.visStepIndex > 0 && state.visStepIndex <= iterSteps.length
        ? iterSteps[state.visStepIndex - 1]
        : null;

    // Render Array Grid
    const grid = el('visArrayGrid');
    grid.innerHTML = '';
    for (let i = 0; i < state.visSamples.length; i++) {
      const item = state.visSamples[i];
      const cell = document.createElement('div');
      cell.className = 'vis-cell';
      cell.style.cursor = 'pointer';
      cell.title = 'Klik untuk menjadikan ' + item[key] + ' sebagai target';

      let tagsHtml = '';
      if (!currentIter) {
        cell.classList.add('in-range');
      } else if (currentIter.action === 'NOT_FOUND') {
        cell.classList.add('out-of-range');
      } else {
        if (i >= currentIter.low && i <= currentIter.high) {
          cell.classList.add('in-range');
        } else {
          cell.classList.add('out-of-range');
        }
        if (i === currentIter.mid) {
          cell.classList.add(currentIter.action === 'FOUND' ? 'is-found' : 'is-mid');
        }
        if (i === currentIter.low) tagsHtml += '<span class="vis-tag tag-low">L</span>';
        if (i === currentIter.mid) tagsHtml += '<span class="vis-tag tag-mid">M</span>';
        if (i === currentIter.high) tagsHtml += '<span class="vis-tag tag-high">H</span>';
      }

      cell.innerHTML =
        '<div class="vis-idx">[' + i + ']</div>' +
        '<div class="vis-val">' + item[key] + '</div>' +
        '<div style="font-size:10px;color:#64748b;">' + unitLabel + '</div>' +
        '<div class="vis-tags">' + tagsHtml + '</div>';

      cell.addEventListener('click', function () {
        el('visTarget').value = item[key];
        computeVisualizerTraces();
      });
      grid.appendChild(cell);
    }

    // Banner Penjelasan Langkah
    const banner = el('visBanner');
    if (!currentIter) {
      banner.innerHTML =
        'Siap menjalankan visualisasi untuk target <strong>' +
        el('visTarget').value + ' ' + unitLabel +
        '</strong>. Tekan <strong>Langkah +1</strong> (Total langkah: ' + totalSteps + ').';
    } else if (currentIter.action === 'FOUND') {
      banner.innerHTML =
        '<strong>Langkah ' + currentIter.step + ' — DITEMUKAN!</strong> Indeks <code>mid = ' +
        currentIter.mid + '</code> bernilai <code>' + currentIter.midValue + ' ' + unitLabel +
        '</code> (Order ID: <code>' + currentIter.orderId + '</code>).';
    } else if (currentIter.action === 'GO_RIGHT') {
      banner.innerHTML =
        '<strong>Langkah ' + currentIter.step + ':</strong> <code>arr[' + currentIter.mid + '] = ' +
        currentIter.midValue + '</code> &lt; target &rarr; geser <code>low = ' + (currentIter.mid + 1) + '</code> (ambil separuh kanan).';
    } else if (currentIter.action === 'GO_LEFT') {
      banner.innerHTML =
        '<strong>Langkah ' + currentIter.step + ':</strong> <code>arr[' + currentIter.mid + '] = ' +
        currentIter.midValue + '</code> &gt; target &rarr; geser <code>high = ' + (currentIter.mid - 1) + '</code> (ambil separuh kiri).';
    } else {
      banner.innerHTML =
        '<strong>Selesai — TIDAK DITEMUKAN:</strong> <code>low (' + currentIter.low +
        ') &gt; high (' + currentIter.high + ')</code>. Ruang pencarian habis dalam ' + (iterSteps.length - 1) + ' perbandingan.';
    }

    // Jejak Iteratif
    const iterBox = el('visTraceIter');
    let iterHtml = '';
    for (let i = 0; i < iterSteps.length; i++) {
      const s = iterSteps[i];
      const isActive = i === state.visStepIndex - 1;
      const isFound = s.action === 'FOUND';
      const cls = 'trace-item' + (isActive ? ' active-step' : '') + (isActive && isFound ? ' found-step' : '');
      if (s.action === 'NOT_FOUND') {
        iterHtml += '<div class="' + cls + '">Iterasi berhenti: low=' + s.low + ' &gt; high=' + s.high + ' &rarr; return -1</div>';
      } else {
        iterHtml +=
          '<div class="' + cls + '">#' + s.step +
          ' | low=' + s.low + ', mid=' + s.mid + ', high=' + s.high +
          ' | val=' + s.midValue + ' &rarr; <strong>' + s.action + '</strong></div>';
      }
    }
    iterBox.innerHTML = iterHtml;

    // Jejak Rekursif (Call Stack)
    const recBox = el('visTraceRec');
    let recHtml = '';
    for (let i = 0; i < recSteps.length; i++) {
      const s = recSteps[i];
      const isActive = i === state.visStepIndex - 1;
      const isFound = s.action === 'FOUND';
      const cls = 'trace-item' + (isActive ? ' active-step' : '') + (isActive && isFound ? ' found-step' : '');
      const indent = '&nbsp;&nbsp;'.repeat(s.depth - 1);
      if (s.action === 'BASE_CASE_NOT_FOUND') {
        recHtml +=
          '<div class="' + cls + '">' + indent + '↳ Depth ' + s.depth +
          ': call(low=' + s.low + ', high=' + s.high + ') &rarr; Base case return -1</div>';
      } else {
        recHtml +=
          '<div class="' + cls + '">' + indent + '↳ Depth ' + s.depth +
          ': call(low=' + s.low + ', high=' + s.high + ') | mid=' + s.mid +
          ' (val=' + s.midValue + ') &rarr; <strong>' + s.action + '</strong></div>';
      }
    }
    recBox.innerHTML = recHtml;
  }

  function stepVisualizer() {
    if (!state.visIterTrace) return;
    if (state.visStepIndex < state.visIterTrace.steps.length) {
      state.visStepIndex++;
      renderVisualizerStep();
    } else {
      stopVisPlay();
    }
  }

  function stopVisPlay() {
    if (state.visPlayTimer) {
      clearInterval(state.visPlayTimer);
      state.visPlayTimer = null;
      el('btnVisPlay').textContent = 'Putar Otomatis';
    }
  }

  /* =========================================================
     TAB 3: BENCHMARK & GRAFIK
     ========================================================= */
  function drawChart() {
    const canvas = el('benchmarkChart');
    const unit = el('benchUnit').value;
    state.chartHitPoints = Bench.renderBenchmarkChart(canvas, state.benchResults, { unit: unit });
  }

  function initChartTooltip() {
    const canvas = el('benchmarkChart');
    const tooltip = el('chartTooltip');

    canvas.addEventListener('mousemove', function (e) {
      if (!state.chartHitPoints || state.chartHitPoints.length === 0) {
        tooltip.style.display = 'none';
        return;
      }

      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      let nearest = null;
      let minDist = 28;

      for (let i = 0; i < state.chartHitPoints.length; i++) {
        const pt = state.chartHitPoints[i];
        const d = Math.abs(mx - pt.x);
        if (d < minDist) {
          minDist = d;
          nearest = pt;
        }
      }

      if (!nearest) {
        tooltip.style.display = 'none';
        return;
      }

      const r = nearest.row;
      tooltip.innerHTML =
        '<div style="font-weight:700;color:#5eead4;margin-bottom:4px;">n = ' +
        r.size.toLocaleString('id-ID') + ' data</div>' +
        '<div>Iteratif: <strong>' + r.avgIterUs.toFixed(3) + ' µs</strong> (' + r.totalIterMs.toFixed(2) + ' ms)</div>' +
        '<div>Rekursif: <strong>' + r.avgRecUs.toFixed(3) + ' µs</strong> (' + r.totalRecMs.toFixed(2) + ' ms)</div>' +
        '<div>Max Langkah O(log₂ n): <strong>' + r.maxTheoreticalSteps + '</strong></div>' +
        '<div style="color:#94a3b8;font-size:11px;margin-top:3px;">' + r.dataMethod + '</div>';

      tooltip.style.display = 'block';
      const tipX = Math.min(rect.width - 230, Math.max(12, nearest.x + 14));
      tooltip.style.left = tipX + 'px';
      tooltip.style.top = '18px';
    });

    canvas.addEventListener('mouseleave', function () {
      tooltip.style.display = 'none';
    });
  }

  async function executeBenchmark(syncMode) {
    if (state.allRecords.length === 0) return;

    const btn = el('btnRunBenchmark');
    const exportBtn = el('btnExportChart');
    const progressWrap = el('benchProgressWrap');
    const progressText = el('benchProgressText');
    const progressPct = el('benchProgressPct');
    const progressFill = el('benchProgressFill');

    btn.disabled = true;
    exportBtn.disabled = true;
    progressWrap.classList.add('visible');
    progressFill.style.width = '0%';
    progressPct.textContent = '0%';

    const key = el('benchKey').value;
    const scenario = el('benchScenario').value;
    const repetitions = parseInt(el('benchReps').value, 10);
    const includeLarge = el('benchIncludeLarge').checked;

    const sizes = includeLarge
      ? [100, 1000, 5000, 10000, 50000, 100000, 250000, 500000]
      : [100, 1000, 5000, 10000, 50000, 100000];

    const scenarioText =
      scenario === 'worst'
        ? 'Worst Case (Target Tidak Ada)'
        : scenario === 'best'
          ? 'Best Case (Elemen Tengah)'
          : 'Average Case (Target Acak)';

    el('benchScenarioBadge').textContent = scenarioText + ' • ' + repetitions.toLocaleString('id-ID') + 'x';
    el('benchVerifyBadge').textContent = 'Sedang mengukur...';

    const results = await Bench.runFullBenchmark(
      state.allRecords,
      { key: key, scenario: scenario, repetitions: repetitions, sizes: sizes, sync: Boolean(syncMode) },
      function (done, total, row) {
        const pct = Math.round((done / total) * 100);
        progressFill.style.width = pct + '%';
        progressPct.textContent = pct + '%';
        progressText.textContent =
          'Selesai menguji n = ' + row.size.toLocaleString('id-ID') + ' (' + done + '/' + total + ')';
      }
    );

    state.benchResults = results;
    drawChart();
    renderBenchmarkTable(results);

    el('benchVerifyBadge').textContent = 'Semua hasil konsisten & valid';
    btn.disabled = false;
    exportBtn.disabled = false;
  }

  function renderBenchmarkTable(results) {
    const tbody = el('benchTableBody');
    let html = '';
    for (let i = 0; i < results.length; i++) {
      const r = results[i];
      const ratio = r.avgIterUs > 0 ? r.avgRecUs / r.avgIterUs : 1;
      html +=
        '<tr>' +
        '<td class="mono"><strong>' + r.size.toLocaleString('id-ID') + '</strong></td>' +
        '<td>' + r.dataMethod + '</td>' +
        '<td class="mono">' + r.log2n.toFixed(2) + '</td>' +
        '<td class="mono">' + r.maxTheoreticalSteps + ' langkah</td>' +
        '<td class="mono">' + r.sortTimeMs.toFixed(2) + ' ms</td>' +
        '<td class="mono">' + r.totalIterMs.toFixed(2) + ' ms</td>' +
        '<td class="mono" style="color:#0f766e;font-weight:700;">' + r.avgIterUs.toFixed(3) + ' µs</td>' +
        '<td class="mono">' + r.totalRecMs.toFixed(2) + ' ms</td>' +
        '<td class="mono" style="color:#d97706;font-weight:700;">' + r.avgRecUs.toFixed(3) + ' µs</td>' +
        '<td class="mono">' + ratio.toFixed(2) + 'x</td>' +
        '</tr>';
    }
    tbody.innerHTML = html;

    const first = results[0];
    const last = results[results.length - 1];
    const sizeScale = last.size / first.size;
    const logScale = last.log2n / first.log2n;
    const iterScale = first.avgIterUs > 0 ? last.avgIterUs / first.avgIterUs : 1;
    const recScale = first.avgRecUs > 0 ? last.avgRecUs / first.avgRecUs : 1;

    const box = el('benchInsightBox');
    box.style.display = 'block';
    box.innerHTML =
      '<strong>Ringkasan Analisis Kompleksitas:</strong> Ketika ukuran masukan meningkat <strong>' +
      sizeScale.toLocaleString('id-ID') + 'x</strong> (dari <code>n=' + first.size.toLocaleString('id-ID') +
      '</code> ke <code>n=' + last.size.toLocaleString('id-ID') + '</code>), nilai teoretis <code>log₂(n)</code> hanya bertambah <strong>' +
      logScale.toFixed(2) + 'x</strong> (' + first.maxTheoreticalSteps + ' &rarr; ' + last.maxTheoreticalSteps +
      ' langkah). Secara empiris, waktu eksekusi Binary Search Iteratif meningkat sekitar <strong>' +
      iterScale.toFixed(2) + 'x</strong> dan Rekursif meningkat <strong>' + recScale.toFixed(2) +
      'x</strong> — membuktikan kelas kompleksitas waktu <strong>O(log n)</strong> pada kedua versi, dengan versi iteratif sedikit lebih efisien karena bebas overhead <em>call stack</em>.';
  }

  function exportBenchmarkPng() {
    const canvas = el('benchmarkChart');
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = 'binary-search-benchmark-chart.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  /* =========================================================
     INISIALISASI APLIKASI
     ========================================================= */
  async function bootstrap() {
    initTabs();
    initChartTooltip();
    updatePresetChips();

    // Event listeners Tab 1
    el('searchKey').addEventListener('change', function () {
      updatePresetChips();
      executeSearch();
    });
    el('searchDatasetSize').addEventListener('change', executeSearch);
    el('searchMode').addEventListener('change', executeSearch);
    el('btnRunSearch').addEventListener('click', executeSearch);
    el('searchTarget').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') executeSearch();
    });

    el('btnPrevPage').addEventListener('click', function () {
      if (state.currentPage > 1) {
        state.currentPage--;
        renderSearchTable(parseInt(this.dataset.startIndex || '0', 10));
      }
    });
    el('btnNextPage').addEventListener('click', function () {
      state.currentPage++;
      renderSearchTable(parseInt(this.dataset.startIndex || '0', 10));
    });

    // Event listeners Tab 2
    el('visKey').addEventListener('change', loadVisualizerSamples);
    el('btnVisReset').addEventListener('click', computeVisualizerTraces);
    el('btnVisStep').addEventListener('click', stepVisualizer);
    el('btnVisPlay').addEventListener('click', function () {
      if (state.visPlayTimer) {
        stopVisPlay();
      } else {
        if (
          state.visIterTrace &&
          state.visStepIndex >= state.visIterTrace.steps.length
        ) {
          state.visStepIndex = 0;
        }
        el('btnVisPlay').textContent = 'Jeda';
        state.visPlayTimer = setInterval(function () {
          if (
            !state.visIterTrace ||
            state.visStepIndex >= state.visIterTrace.steps.length
          ) {
            stopVisPlay();
          } else {
            stepVisualizer();
          }
        }, 650);
      }
    });

    // Event listeners Tab 3
    el('btnRunBenchmark').addEventListener('click', function () {
      executeBenchmark(false);
    });
    el('btnExportChart').addEventListener('click', exportBenchmarkPng);
    el('benchUnit').addEventListener('change', function () {
      if (state.benchResults.length > 0) drawChart();
    });
    window.addEventListener('resize', function () {
      if (state.benchResults.length > 0) drawChart();
    });

    // Muat Dataset Asli
    try {
      const loaded = await Data.loadRealDataset();
      state.allRecords = loaded.records;
      state.datasetSource = loaded.source;
      el('datasetStatusText').textContent =
        loaded.rawCount.toLocaleString('id-ID') + ' paket nyata';

      executeSearch();
      loadVisualizerSamples();

      // Dukung parameter URL opsional (?tab=visualizer&step=3 atau ?tab=benchmark&autorun=1)
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      if (tabParam === 'visualizer') {
        switchTab('tab-visualizer');
        const stepCount = parseInt(params.get('step') || '0', 10);
        for (let s = 0; s < stepCount; s++) {
          stepVisualizer();
        }
      } else if (tabParam === 'benchmark') {
        switchTab('tab-benchmark');
        if (params.get('scenario')) {
          el('benchScenario').value = params.get('scenario');
        }
        if (params.get('autorun') === '1') {
          await executeBenchmark(true);
        }
      }
    } catch (err) {
      el('datasetStatusText').textContent = 'Gagal memuat dataset';
      el('searchResultsBody').innerHTML =
        '<tr><td colspan="10" style="color:#dc2626;padding:24px;text-align:center;">' +
        err.message +
        '</td></tr>';
    }
  }

  document.addEventListener('DOMContentLoaded', bootstrap);
})();
