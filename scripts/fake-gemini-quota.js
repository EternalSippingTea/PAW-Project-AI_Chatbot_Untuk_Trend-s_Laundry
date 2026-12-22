// Week 13 — Server tiruan Gemini yang selalu menjawab "kuota habis" (HTTP 429).
// Body error-nya mengikuti format asli Generative Language API.
//
// Pemakaian (dua terminal):
//   node scripts/fake-gemini-quota.js                  # mendengarkan di http://localhost:3999
//   GEMINI_API_BASE_URL=http://localhost:3999 npm start
//
// GEMINI_API_BASE_URL diabaikan saat NODE_ENV=production (lihat config/gemini.js).
const http = require('http');
const { QUOTA_EXCEEDED_BODY } = require('../tests/fixtures/gemini');

const PORT = Number(process.env.FAKE_GEMINI_PORT) || 3999;

const server = http.createServer((req, res) => {
    // Request tetap dibaca habis seperti server asli; isinya (termasuk header API key) tidak dicatat.
    req.resume();
    req.on('end', () => {
        console.log(`[fake-gemini] ${req.method} ${req.url} -> 429 RESOURCE_EXHAUSTED`);
        res.writeHead(429, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(QUOTA_EXCEEDED_BODY));
    });
});

server.listen(PORT, () => {
    console.log(`[fake-gemini] Simulasi kuota habis berjalan di http://localhost:${PORT}`);
});
