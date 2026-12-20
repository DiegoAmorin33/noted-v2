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
    },
    // Tests del frontend con Vitest: usa esta misma configuración de Vite.
    // jsdom simula el navegador (document, localStorage...) dentro de Node.
    test: {
        environment: 'jsdom',
        setupFiles: ['./src/front/test/setup.js'],
        include: ['src/**/*.test.{js,jsx}']
    }
})