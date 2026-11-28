/** The value of `?<name>=…`, or null. */
export function queryParam(name: string, search: string = window.location.search): string | null {
  return new URLSearchParams(search).get(name)
}

/** True when the URL contains `?<name>=1`. */
export function hasQueryFlag(name: string, search: string = window.location.search): boolean {
  return new URLSearchParams(search).get(name) === '1'
}
