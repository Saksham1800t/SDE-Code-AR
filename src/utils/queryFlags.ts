/** The value of `?<name>=…`, or null. */
export function queryParam(name: string, search: string = window.location.search): string | null {
  return new URLSearchParams(search).get(name)
}

/** Puts `?<name>=<value>` in the address bar, or removes it, without reloading. */
export function setQueryParam(name: string, value: string | null): void {
  const url = new URL(window.location.href)
  if (value === null) url.searchParams.delete(name)
  else url.searchParams.set(name, value)
  window.history.replaceState(null, '', url)
}

/** True when the URL contains `?<name>=1`. */
export function hasQueryFlag(name: string, search: string = window.location.search): boolean {
  return new URLSearchParams(search).get(name) === '1'
}
