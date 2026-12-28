/**
 * Extract a human-readable error message from an Axios/FastAPI error response.
 * Safely handles both string details and FastAPI/Pydantic 422 validation arrays.
 *
 * @param {unknown} err Caught Axios or runtime error.
 * @param {string} fallback Default message when no server detail is available.
 * @return {string} Display-safe error message.
 */
export function extractApiError(err, fallback = 'An unexpected error occurred.') {
  const detail = err?.response?.data?.detail
  if (typeof detail === 'string' && detail.trim()) {
    return detail
  }
  if (Array.isArray(detail) && detail.length > 0) {
    const firstMsg = detail[0]?.msg
    if (typeof firstMsg === 'string' && firstMsg.trim()) {
      return firstMsg.replace(/^Value error,\s*/i, '')
    }
  }
  return fallback
}

/**
 * Strip disallowed characters from a phone number input field.
 *
 * @param {string} value Raw phone input value.
 * @return {string} Sanitized phone input string.
 */
export function sanitizePhoneInput(value) {
  return value.replace(/[^0-9+\-\s()]/g, '')
}
