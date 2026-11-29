import tailwindcss from '@tailwindcss/vite'
import { basalt } from 'basalt-ui/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [router({ autoCodeSplitting: true }), react(), tailwindcss(), basalt()],
})
