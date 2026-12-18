/**
 * algorithms.js
 * Implementasi manual Merge Sort, Binary Search Iteratif, dan Binary Search Rekursif
 * untuk studi kasus Logistik & Pengiriman (Amazon Delivery Dataset).
 *
 * Catatan: Tidak menggunakan fungsi sort/search bawaan JavaScript (Array.prototype.sort,
 * indexOf, find, dll.) sesuai ketentuan tugas.
 */

(function (global) {
  'use strict';

  /**
   * Bottom-up Iterative Merge Sort - O(n log n) waktu, O(n) ruang.
   * Mengurutkan salinan array berdasarkan properti numerik `key` secara menaik (ascending).
   * Menggunakan pendekatan bottom-up agar aman untuk ukuran data besar (100.000+) tanpa risiko stack overflow.
   *
   * @param {Array<Object>} items - Array objek pengiriman.
   * @param {string} key - Nama properti numerik ('deliveryTime' atau 'distanceKm').
   * @returns {Array<Object>} Array baru yang telah terurut ascending.
   */
  function mergeSort(items, key) {
    const n = items.length;
    if (n <= 1) {
      const copy = new Array(n);
      for (let i = 0; i < n; i++) copy[i] = items[i];
      return copy;
    }

    let src = new Array(n);
    for (let i = 0; i < n; i++) {
      src[i] = items[i];
    }
    let dst = new Array(n);

    for (let width = 1; width < n; width = width * 2) {
      for (let left = 0; left < n; left += 2 * width) {
        const mid = left + width < n ? left + width : n;
        const right = left + 2 * width < n ? left + 2 * width : n;

        let i = left;
        let j = mid;
        let k = left;

        while (i < mid && j < right) {
          if (src[i][key] <= src[j][key]) {
            dst[k++] = src[i++];
          } else {
            dst[k++] = src[j++];
          }
        }
        while (i < mid) {
          dst[k++] = src[i++];
        }
        while (j < right) {
          dst[k++] = src[j++];
        }
      }

      const temp = src;
      src = dst;
      dst = temp;
    }

    return src;
  }

  /**
   * Binary Search Iteratif (versi inti untuk pengukuran running time murni).
   * Kompleksitas Waktu: O(log n), Kompleksitas Ruang: O(1).
   *
   * @param {Array<Object>} arr - Array terurut ascending berdasarkan `key`.
   * @param {number} target - Nilai numerik yang dicari.
   * @param {string} key - Nama properti ('deliveryTime' atau 'distanceKm').
   * @returns {number} Indeks elemen jika ditemukan, atau -1 jika tidak ditemukan.
   */
  function binarySearchIterative(arr, target, key) {
    let low = 0;
    let high = arr.length - 1;

    while (low <= high) {
      const mid = low + ((high - low) >> 1);
      const midVal = arr[mid][key];

      if (midVal === target) {
        return mid;
      }
      if (midVal < target) {
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }

    return -1;
  }

  /**
   * Binary Search Rekursif (versi inti untuk pengukuran running time murni).
   * Kompleksitas Waktu: O(log n), Kompleksitas Ruang: O(log n) karena call stack rekursi.
   *
   * @param {Array<Object>} arr - Array terurut ascending berdasarkan `key`.
   * @param {number} target - Nilai numerik yang dicari.
   * @param {string} key - Nama properti ('deliveryTime' atau 'distanceKm').
   * @param {number} [low=0] - Batas bawah indeks pencarian.
   * @param {number} [high=arr.length-1] - Batas atas indeks pencarian.
   * @returns {number} Indeks elemen jika ditemukan, atau -1 jika tidak ditemukan.
   */
  function binarySearchRecursive(arr, target, key, low, high) {
    if (low === undefined) low = 0;
    if (high === undefined) high = arr.length - 1;

    if (low > high) {
      return -1;
    }

    const mid = low + ((high - low) >> 1);
    const midVal = arr[mid][key];

    if (midVal === target) {
      return mid;
    }
    if (midVal < target) {
      return binarySearchRecursive(arr, target, key, mid + 1, high);
    }
    return binarySearchRecursive(arr, target, key, low, mid - 1);
  }

  /**
   * Mencari batas kiri (indeks pertama >= target) menggunakan Binary Search Iteratif
   * untuk mengumpulkan semua paket yang memiliki nilai `target` yang sama.
   */
  function lowerBoundIterative(arr, target, key) {
    let low = 0;
    let high = arr.length;

    while (low < high) {
      const mid = low + ((high - low) >> 1);
      if (arr[mid][key] < target) {
        low = mid + 1;
      } else {
        high = mid;
      }
    }
    return low;
  }

  /**
   * Mencari batas kanan (indeks pertama > target) menggunakan Binary Search Iteratif.
   */
  function upperBoundIterative(arr, target, key) {
    let low = 0;
    let high = arr.length;

    while (low < high) {
      const mid = low + ((high - low) >> 1);
      if (arr[mid][key] <= target) {
        low = mid + 1;
      } else {
        high = mid;
      }
    }
    return low;
  }

  /**
   * Mengumpulkan semua record yang cocok dengan `target` (atau dalam rentang [minVal, maxVal]).
   * Sepenuhnya memakai Binary Search manual (tanpa Array.filter).
   */
  function collectMatchesInRange(arr, minTarget, maxTarget, key, limit) {
    const startIdx = lowerBoundIterative(arr, minTarget, key);
    const endIdx = upperBoundIterative(arr, maxTarget, key);
    const totalCount = endIdx > startIdx ? endIdx - startIdx : 0;
    const maxItems = limit && totalCount > limit ? limit : totalCount;

    const results = new Array(maxItems);
    for (let i = 0; i < maxItems; i++) {
      results[i] = arr[startIdx + i];
    }

    return {
      startIndex: totalCount > 0 ? startIdx : -1,
      endIndex: totalCount > 0 ? endIdx - 1 : -1,
      totalMatches: totalCount,
      sampleMatches: results
    };
  }

  /**
   * Binary Search Iteratif dengan pelacakan langkah & jumlah perbandingan (untuk UI & Visualisasi).
   */
  function traceBinarySearchIterative(arr, target, key) {
    let low = 0;
    let high = arr.length - 1;
    let comparisons = 0;
    let iterations = 0;
    const steps = [];
    let foundIndex = -1;

    while (low <= high) {
      iterations++;
      const mid = low + ((high - low) >> 1);
      const midVal = arr[mid][key];
      comparisons++;

      let action;
      if (midVal === target) {
        action = 'FOUND';
        foundIndex = mid;
        steps.push({
          step: iterations,
          low: low,
          mid: mid,
          high: high,
          midValue: midVal,
          orderId: arr[mid].orderId,
          action: action
        });
        break;
      } else if (midVal < target) {
        comparisons++;
        action = 'GO_RIGHT';
        steps.push({
          step: iterations,
          low: low,
          mid: mid,
          high: high,
          midValue: midVal,
          orderId: arr[mid].orderId,
          action: action
        });
        low = mid + 1;
      } else {
        comparisons++;
        action = 'GO_LEFT';
        steps.push({
          step: iterations,
          low: low,
          mid: mid,
          high: high,
          midValue: midVal,
          orderId: arr[mid].orderId,
          action: action
        });
        high = mid - 1;
      }
    }

    if (foundIndex === -1) {
      steps.push({
        step: iterations + 1,
        low: low,
        mid: -1,
        high: high,
        midValue: null,
        orderId: null,
        action: 'NOT_FOUND'
      });
    }

    return {
      foundIndex: foundIndex,
      iterations: iterations,
      comparisons: comparisons,
      steps: steps
    };
  }

  /**
   * Binary Search Rekursif dengan pelacakan call stack & kedalaman rekursi (untuk UI & Visualisasi).
   */
  function traceBinarySearchRecursive(arr, target, key) {
    let comparisons = 0;
    let maxDepth = 0;
    const steps = [];

    function recurse(low, high, depth) {
      if (depth > maxDepth) maxDepth = depth;

      if (low > high) {
        steps.push({
          step: steps.length + 1,
          depth: depth,
          low: low,
          mid: -1,
          high: high,
          midValue: null,
          orderId: null,
          action: 'BASE_CASE_NOT_FOUND'
        });
        return -1;
      }

      const mid = low + ((high - low) >> 1);
      const midVal = arr[mid][key];
      comparisons++;

      if (midVal === target) {
        steps.push({
          step: steps.length + 1,
          depth: depth,
          low: low,
          mid: mid,
          high: high,
          midValue: midVal,
          orderId: arr[mid].orderId,
          action: 'FOUND'
        });
        return mid;
      }

      comparisons++;
      if (midVal < target) {
        steps.push({
          step: steps.length + 1,
          depth: depth,
          low: low,
          mid: mid,
          high: high,
          midValue: midVal,
          orderId: arr[mid].orderId,
          action: 'RECURSE_RIGHT'
        });
        return recurse(mid + 1, high, depth + 1);
      }

      steps.push({
        step: steps.length + 1,
        depth: depth,
        low: low,
        mid: mid,
        high: high,
        midValue: midVal,
        orderId: arr[mid].orderId,
        action: 'RECURSE_LEFT'
      });
      return recurse(low, mid - 1, depth + 1);
    }

    const foundIndex = recurse(0, arr.length - 1, 1);

    return {
      foundIndex: foundIndex,
      maxDepth: maxDepth,
      comparisons: comparisons,
      steps: steps
    };
  }

  global.LogiSearchAlgorithms = {
    mergeSort: mergeSort,
    binarySearchIterative: binarySearchIterative,
    binarySearchRecursive: binarySearchRecursive,
    lowerBoundIterative: lowerBoundIterative,
    upperBoundIterative: upperBoundIterative,
    collectMatchesInRange: collectMatchesInRange,
    traceBinarySearchIterative: traceBinarySearchIterative,
    traceBinarySearchRecursive: traceBinarySearchRecursive
  };
})(window);
