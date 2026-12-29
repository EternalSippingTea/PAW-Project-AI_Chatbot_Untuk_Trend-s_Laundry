// Uji beban terhadap server yang sedang berjalan (Week 15).
//
//   npm run test:load
//   npm run test:load -- --requests 500 --concurrency 50 --path /health --path /api/produk
//
// Hanya mengirim GET, jadi aman diulang dan tidak mengubah data.
const { parseArgs } = require('node:util');
const { percentile } = require('../utils/percentile');

const USAGE = `Opsi:
  --url <alamat>       Alamat server (default http://localhost:3000)
  --path <endpoint>    Endpoint yang diuji, dapat diulang (default /health dan /)
  --requests <n>       Jumlah request per endpoint (default 200)
  --concurrency <n>    Request yang berjalan bersamaan (default 20)
  --timeout <ms>       Batas waktu setiap request (default 10000)`;

function readPositiveInteger(name, value) {
    const number = Number(value);
    if (!Number.isInteger(number) || number < 1) {
        throw new Error(`--${name} harus berupa bilangan bulat positif.`);
    }
    return number;
}

function readOptions() {
    const { values } = parseArgs({
        options: {
            url: { type: 'string', default: 'http://localhost:3000' },
            path: { type: 'string', multiple: true, default: ['/health', '/'] },
            requests: { type: 'string', default: '200' },
            concurrency: { type: 'string', default: '20' },
            timeout: { type: 'string', default: '10000' }
        }
    });
    // Git Bash mengubah "/health" menjadi "D:/Git/health" sebelum sampai ke script.
    const invalidPath = values.path.find(path => !path.startsWith('/'));
    if (invalidPath) {
        throw new Error(`--path harus diawali "/", diterima "${invalidPath}". Di Git Bash, jalankan dengan MSYS_NO_PATHCONV=1.`);
    }
    return {
        url: new URL(values.url).origin,
        paths: values.path,
        requests: readPositiveInteger('requests', values.requests),
        concurrency: readPositiveInteger('concurrency', values.concurrency),
        timeoutMs: readPositiveInteger('timeout', values.timeout)
    };
}

/**
 * Mengirim satu request dan mengukur durasinya sampai seluruh isi respons diterima.
 * @param {string} url - Alamat lengkap yang diuji.
 * @param {number} timeoutMs - Batas waktu dalam milidetik.
 * @returns {Promise<{ result: string, durationMs: number }>} `result` berisi
 *   HTTP status, "Timeout", atau "Gagal terhubung".
 */
async function sendRequest(url, timeoutMs) {
    const startedAt = performance.now();
    let result;
    try {
        const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
        await response.arrayBuffer();
        result = String(response.status);
    } catch (error) {
        result = error.name === 'TimeoutError' ? 'Timeout' : 'Gagal terhubung';
    }
    return { result, durationMs: performance.now() - startedAt };
}

/**
 * Menguji satu endpoint. Sejumlah `concurrency` pekerja mengambil jatah request
 * bergantian sampai seluruh `requests` terkirim.
 * @param {string} path - Endpoint yang diuji, misalnya "/health".
 * @param {{ url: string, requests: number, concurrency: number, timeoutMs: number }} options
 * @returns {Promise<Object>} Persentil durasi, RPS, dan jumlah hasil per HTTP status.
 */
async function testEndpoint(path, { url, requests, concurrency, timeoutMs }) {
    const durations = [];
    const counts = {};
    let sent = 0;

    async function worker() {
        while (sent < requests) {
            sent += 1;
            const { result, durationMs } = await sendRequest(url + path, timeoutMs);
            durations.push(durationMs);
            counts[result] = (counts[result] || 0) + 1;
        }
    }

    const startedAt = performance.now();
    await Promise.all(Array.from({ length: concurrency }, worker));
    const totalSeconds = (performance.now() - startedAt) / 1000;
    const succeeded = Object.entries(counts)
        .filter(([result]) => /^[23]\d\d$/.test(result))
        .reduce((total, [, count]) => total + count, 0);

    return {
        path,
        p50: percentile(durations, 50),
        p95: percentile(durations, 95),
        p99: percentile(durations, 99),
        rps: requests / totalSeconds,
        succeeded,
        failed: requests - succeeded,
        counts
    };
}

async function main() {
    const options = readOptions();
    console.log(`Target      : ${options.url}`);
    console.log(`Endpoint    : ${options.paths.join(', ')}`);
    console.log(`Request     : ${options.requests} per endpoint`);
    console.log(`Concurrency : ${options.concurrency}`);

    const rows = [];
    for (const path of options.paths) {
        const result = await testEndpoint(path, options);
        rows.push({
            Endpoint: result.path,
            'p50 (ms)': result.p50.toFixed(1),
            'p95 (ms)': result.p95.toFixed(1),
            'p99 (ms)': result.p99.toFixed(1),
            RPS: result.rps.toFixed(1),
            Berhasil: result.succeeded,
            Gagal: result.failed,
            'HTTP Status': Object.entries(result.counts).map(([key, count]) => `${key}: ${count}`).join(', ')
        });
    }
    console.table(rows);
    if (rows.some(row => row.Gagal > 0)) process.exitCode = 1;
}

main().catch(error => {
    console.error(error.message);
    console.error(USAGE);
    process.exitCode = 1;
});
