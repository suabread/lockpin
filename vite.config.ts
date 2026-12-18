import { defineConfig } from 'vite'

export default defineConfig({
  server: { watch: { ignored: ['**/.tmp/**', '**/.npm-cache/**'] } },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('three.core.js')) return 'three-core'
          if (id.includes('three.module.js')) return 'three-webgl'
        },
      },
    },
  },
})
