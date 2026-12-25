/** Sona's own words: the text of the service can hold a part of the key. */
export function describeOpenRouterFailure(status: number, fallback: string): string {
  if (status === 401 || status === 403) {
    return 'OpenRouter refused the API key.'
  }
  if (status === 402) {
    return 'OpenRouter has no credit left.'
  }
  if (status === 429) {
    return 'OpenRouter gets too many requests. Try again in a minute.'
  }
  return fallback
}
