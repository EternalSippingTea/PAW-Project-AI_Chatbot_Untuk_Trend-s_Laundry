/**
 * Menghitung persentil dengan metode nearest-rank.
 * @param {number[]} values - Kumpulan nilai, tidak harus terurut.
 * @param {number} percent - Persentil yang dicari (0-100), misalnya 95 untuk p95.
 * @returns {number|null} Nilai persentil, atau null jika `values` kosong.
 */
function percentile(values, percent) {
    if (values.length === 0) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const rank = Math.ceil((percent / 100) * sorted.length);
    return sorted[Math.max(rank, 1) - 1];
}

module.exports = { percentile };
