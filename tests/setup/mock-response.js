// Tiruan objek `res` Express untuk unit test controller dan middleware.
function createResponse() {
    return {
        statusCode: null,
        body: null,
        clearedCookie: null,
        headers: {},
        set(name, value) {
            this.headers[name.toLowerCase()] = value;
            return this;
        },
        status(statusCode) {
            this.statusCode = statusCode;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
        clearCookie(name) {
            this.clearedCookie = name;
            return this;
        }
    };
}

// Tiruan `req.session` dari express-session. Isi `failWith` untuk
// mensimulasikan kegagalan regenerate/save/destroy.
function createSession(data = {}, failWith = {}) {
    const callback = name => cb => cb(failWith[name] || null);
    return {
        ...data,
        regenerate: callback('regenerate'),
        save: callback('save'),
        destroy: callback('destroy')
    };
}

module.exports = { createResponse, createSession };
