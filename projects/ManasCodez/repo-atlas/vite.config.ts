import config from './kit.js'
import { sveltekit } from '@sveltejs/kit/vite'
import tailwind from '@tailwindcss/vite'
import { defineConfig } from 'vite'
export default defineConfig({
  build: {
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'storage', test: /node_modules[\\/]dexie[\\/]/ }] } },
    },
  },
  plugins: [tailwind(), sveltekit(config)],
  worker: { format: 'es' },
})
