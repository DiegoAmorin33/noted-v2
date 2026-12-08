import {
    defineConfig
} from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
    plugins: [react(), tailwindcss()],
    server: {
        port: 3000,
        // En local, Vite reenvía /api/* a Flask (puerto 3001). Así el navegador
        // ve un solo origen, igual que en Vercel, y no hace falta CORS.
        proxy: {
            '/api': 'http://localhost:3001'
        }
    },
    build: {
        outDir: 'dist'
    }
})