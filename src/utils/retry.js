/**
 * Generic retry helper with exponential backoff.
 *
 * @template T
 * @param {() => Promise<T>} fn - Async function to retry.
 * @param {Object} options
 * @param {number} [options.maxRetries=3] - Number of retries before giving up.
 * @param {number} [options.baseDelayMs=1000] - Initial delay in ms (doubles each retry).
 * @param {number} [options.maxDelayMs=30000] - Cap for the delay.
 * @param {(error: Error) => boolean} [options.shouldRetry] - Predicate to decide if we should retry.
 * @param {string} [options.operationName='operation'] - Used in logs.
 * @returns {Promise<T>}
 */
async function retryWithBackoff(fn, options = {}) {
    const {
        maxRetries = 3,
        baseDelayMs = 1000,
        maxDelayMs = 30000,
        shouldRetry = () => true,
        operationName = 'operation'
    } = options;

    let lastError;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            return await fn();
        } catch (error) {
            lastError = error;

            const isLastAttempt = attempt === maxRetries;
            if (isLastAttempt || !shouldRetry(error)) {
                throw error;
            }

            const delay = Math.min(baseDelayMs * Math.pow(2, attempt), maxDelayMs);
            console.warn(`⚠️ [${operationName}] attempt ${attempt + 1} failed: ${error.message}. Retrying in ${delay}ms...`);
            await sleep(delay);
        }
    }

    throw lastError;
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = { retryWithBackoff, sleep };
