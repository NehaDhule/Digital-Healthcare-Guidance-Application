import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '')
    const backendPort = Number(env.BACKEND_PORT || env.VITE_BACKEND_PORT || 5000)
    const proxyTarget = env.VITE_API_PROXY_TARGET || `http://127.0.0.1:${backendPort}`

    return {
        plugins: [react()],
        server: {
            port: 3000,
            proxy: {
                '/api': {
                    target: proxyTarget,
                    changeOrigin: true,
                },
            },
        },
    }
})