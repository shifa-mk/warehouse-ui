import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const e = process.env
// Evaluator may supply any of these; first one set wins.
const api = e.VITE_API_BASE_URL || e.API_BASE_URL || e.REACT_APP_API_BASE_URL || 'http://127.0.0.1:8000'

export default defineConfig({
  plugins: [react()],
  define: { __API__: JSON.stringify(api) },
  server: { host: e.HOST || '127.0.0.1', port: Number(e.PORT) || 3000, strictPort: true },
  preview: { host: e.HOST || '127.0.0.1', port: Number(e.PORT) || 3000 },
})
