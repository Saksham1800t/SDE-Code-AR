// Serves the production build through a temporary public Cloudflare "quick tunnel",
// so a phone can open it over HTTPS. Anyone with the link can open the app while
// this is running. Ctrl+C stops the server and the tunnel.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { preview } from 'vite'

const HOST = '127.0.0.1'
const PORT = 4173
// Cloudflare's free quick-tunnel service sometimes fails or times out. The wait
// doubles after each failure, so retries do not trip its rate limit.
const MAX_ATTEMPTS = 8
const FIRST_RETRY_DELAY_MS = 30_000
const MAX_RETRY_DELAY_MS = 300_000

const root = fileURLToPath(new URL('../', import.meta.url))
const bundled = fileURLToPath(new URL('../.tools/cloudflared.exe', import.meta.url))
const cloudflared = existsSync(bundled) ? bundled : 'cloudflared'

/** Runs cloudflared until it exits. Resolves with whether the tunnel ever came up. */
function runTunnel() {
  return new Promise((resolve) => {
    const child = spawn(
      cloudflared,
      [
        'tunnel',
        '--no-autoupdate',
        '--url',
        `http://${HOST}:${PORT}`,
        // Vite rejects unknown host names, so present the request as a local one.
        '--http-host-header',
        `localhost:${PORT}`,
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] },
    )
    const kill = () => child.kill()
    process.on('exit', kill)

    let publicUrl = null
    let connected = false
    let lastLine = ''

    const readLine = (line) => {
      if (line.trim()) lastLine = line
      publicUrl ??= line.match(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/)?.[0] ?? null
      if (!connected && publicUrl && line.includes('Registered tunnel connection')) {
        connected = true
        console.log(`\nOpen this on your phone in Chrome:\n\n  ${publicUrl}/e/demo\n`)
        console.log(`Or show a QR code on this computer:\n\n  ${publicUrl}/e/demo?qr=1\n`)
        console.log('It can take a few seconds to start working. Press Ctrl+C to stop.\n')
      } else if (connected && /\bERR\b/.test(line)) {
        console.error(line)
      }
    }

    // cloudflared logs to stderr; read both streams to be safe.
    createInterface({ input: child.stdout }).on('line', readLine)
    createInterface({ input: child.stderr }).on('line', readLine)

    child.on('error', (error) => {
      console.error(
        error.code === 'ENOENT'
          ? 'cloudflared was not found. See "Cloudflare tunnel" in README.md.'
          : error,
      )
      process.exit(1)
    })
    // "close" fires after the output streams are drained.
    child.on('close', () => {
      process.off('exit', kill)
      // The last thing cloudflared printed says why it gave up.
      if (!connected) console.error(lastLine)
      resolve(connected)
    })
  })
}

console.log('Starting the server and Cloudflare tunnel…')

// Only the built files in dist/ are served, not the project sources.
await preview({ root, preview: { host: HOST, port: PORT, strictPort: true } })

for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
  // A tunnel that came up and then closed is finished; only retry failed starts.
  if (await runTunnel()) process.exit(0)
  if (attempt === MAX_ATTEMPTS) break
  const delayMs = Math.min(FIRST_RETRY_DELAY_MS * 2 ** (attempt - 1), MAX_RETRY_DELAY_MS)
  console.log(
    `Cloudflare did not create the tunnel (attempt ${attempt} of ${MAX_ATTEMPTS}). ` +
      `Retrying in ${delayMs / 1000} s…`,
  )
  await sleep(delayMs)
}

console.error('Could not create a tunnel. Try again later, or see README.md for USB and Wi-Fi.')
process.exit(1)
