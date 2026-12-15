// Bentuk hasil geminiService.generateReplyWithMetrics() untuk dipakai di test.
function geminiResult(reply, usage = { promptTokens: 410, outputTokens: 35, thoughtsTokens: null, totalTokens: 445 }) {
    return {
        reply,
        metrics: {
            model: 'gemini-test',
            latencyMs: 1234,
            finishReason: 'STOP',
            usage
        }
    };
}

// Body error asli dari Generative Language API saat kuota habis (HTTP 429).
const QUOTA_EXCEEDED_BODY = {
    error: {
        code: 429,
        message: 'You exceeded your current quota, please check your plan and billing details.',
        status: 'RESOURCE_EXHAUSTED',
        details: [
            {
                '@type': 'type.googleapis.com/google.rpc.QuotaFailure',
                violations: [{ quotaMetric: 'generativelanguage.googleapis.com/generate_content_free_tier_requests' }]
            },
            { '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '37s' }
        ]
    }
};

module.exports = { geminiResult, QUOTA_EXCEEDED_BODY };
