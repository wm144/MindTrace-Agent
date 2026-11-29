import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// 相对基路径：本地 5173 与 GitHub Pages 子路径 /MindTrace-Agent/ 都能直接打开
export default defineConfig({
  base: './',
  plugins: [vue()],
  server: { strictPort: true, host: '127.0.0.1', port: 5173 },
})
