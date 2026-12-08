// Header keamanan HTTP sebagai lapisan pertahanan tambahan terhadap XSS.
//
// Content Security Policy (CSP) membatasi sumber script yang boleh dijalankan
// browser. Tanpa 'unsafe-inline' pada script-src, script sisipan seperti
// <script>alert(1)</script> atau atribut onerror="..." tidak akan dieksekusi
// walaupun suatu saat ada output yang lolos tanpa escaping.
//
// style-src masih memerlukan 'unsafe-inline' karena Tailwind Play CDN
// menyuntikkan <style> saat runtime.
const CONTENT_SECURITY_POLICY = [
    "default-src 'self'",
    "script-src 'self' https://cdn.tailwindcss.com",
    "style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com",
    "font-src 'self' https://cdnjs.cloudflare.com",
    "img-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'"
].join('; ');

module.exports = (req, res, next) => {
    res.setHeader('Content-Security-Policy', CONTENT_SECURITY_POLICY);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
};

module.exports.CONTENT_SECURITY_POLICY = CONTENT_SECURITY_POLICY;
