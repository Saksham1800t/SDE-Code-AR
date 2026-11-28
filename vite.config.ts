import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// `npm run dev:phone` runs in "https" mode: a self-signed certificate, so that a
// phone on the same network gets a secure context (required for getUserMedia).
export default defineConfig(({ mode }) => ({
  plugins: [react(), mode === 'https' && basicSsl()],
  // The hand tracking worker is an ES module (MediaPipe loads its runtime with import()).
  worker: { format: 'es' },
  // `npm run preview` serves the build for `cloudflared tunnel --url http://localhost:8080`.
  preview: {
    // IPv4 explicitly: `adb reverse` (USB testing) cannot reach a server on ::1 only.
    host: '127.0.0.1',
    port: 8080,
    strictPort: true,
    allowedHosts: ['.trycloudflare.com'],
  },
}))
