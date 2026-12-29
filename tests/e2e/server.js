require('dotenv').config();
const http = require('node:http');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { setTimeout: sleep } = require('node:timers/promises');
const { Client } = require('pg');

// Database terpisah agar data asli pada DB_NAME tidak pernah tersentuh.
const E2E_DB_NAME = `${process.env.DB_NAME}_e2e`;
const ADMIN = { username: 'admin-e2e', password: 'password-admin-e2e' };

async function withDatabase(database, action) {
    const client = new Client({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT) || 5432,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database
    });
    await client.connect();
    try {
        return await action(client);
    } finally {
        await client.end();
    }
}

const dropDatabase = () => withDatabase('postgres', client =>
    client.query(`DROP DATABASE IF EXISTS ${client.escapeIdentifier(E2E_DB_NAME)}`)
);

// Gemini diganti server tiruan agar pengujian tidak memakai kuota API.
async function startFakeGemini() {
    const server = http.createServer((req, res) => {
        req.resume();
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Jawaban tiruan' }] } }] }));
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    return server;
}

async function getFreePort() {
    const server = http.createServer().listen(0);
    await once(server, 'listening');
    const { port } = server.address();
    server.close();
    await once(server, 'close');
    return port;
}

async function waitUntilReady(url, isRunning, output) {
    for (let attempt = 0; attempt < 100 && isRunning(); attempt += 1) {
        const response = await fetch(`${url}/ready`).catch(() => null);
        if (response?.ok) return;
        await sleep(200);
    }
    throw new Error(`Server gagal dijalankan:\n${output.join('')}`);
}

/**
 * Menjalankan aplikasi sebagai proses terpisah dengan database kosong.
 * @returns {Promise<{ url: string, query: Function, logs: Function, stop: Function }>}
 */
async function startServer() {
    await dropDatabase();
    await withDatabase('postgres', client =>
        client.query(`CREATE DATABASE ${client.escapeIdentifier(E2E_DB_NAME)}`)
    );
    const gemini = await startFakeGemini();
    const port = await getFreePort();
    const url = `http://localhost:${port}`;
    const output = [];

    const child = spawn(process.execPath, ['app.js'], {
        cwd: path.join(__dirname, '..', '..'),
        env: {
            ...process.env,
            NODE_ENV: 'development',
            PORT: String(port),
            DB_NAME: E2E_DB_NAME,
            ADMIN_USERNAME: ADMIN.username,
            ADMIN_PASSWORD: ADMIN.password,
            GEMINI_API_KEY: 'kunci-tiruan',
            GEMINI_API_BASE_URL: `http://127.0.0.1:${gemini.address().port}`,
            // Dikosongkan agar pengujian tidak mengirim pesan ke admin sungguhan.
            TELEGRAM_BOT_TOKEN: '',
            TELEGRAM_CHAT_ID: ''
        }
    });
    child.stdout.on('data', chunk => output.push(chunk.toString()));
    child.stderr.on('data', chunk => output.push(chunk.toString()));

    async function stop() {
        if (child.exitCode === null && child.signalCode === null) {
            child.kill();
            await once(child, 'exit');
        }
        gemini.closeAllConnections();
        gemini.close();
        await dropDatabase();
    }

    try {
        await waitUntilReady(url, () => child.exitCode === null, output);
    } catch (error) {
        await stop();
        throw error;
    }
    return {
        url,
        query: (sql, params) => withDatabase(E2E_DB_NAME, client => client.query(sql, params)),
        logs: () => output.join(''),
        stop
    };
}

module.exports = { startServer, ADMIN };
