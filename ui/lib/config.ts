// The browser only talks to this app. Its server checks the sign-in and
// adds the API key, so the key never reaches the browser.
const BACKEND = '/api/backend'

export const API_ENDPOINTS = {
  categorize: `${BACKEND}/categorize`,
  batchCategorize: `${BACKEND}/batch-categorize`,
  feedback: `${BACKEND}/feedback`,
  stats: `${BACKEND}/stats`,
  health: `${BACKEND}/health`,
}
