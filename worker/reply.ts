export function reply(body: unknown, status = 200, headers?: Record<string, string>): Response {
  // Never cached: pausing or changing a link takes effect at once.
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  })
}
