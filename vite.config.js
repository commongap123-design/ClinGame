import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Собираем всё в один dist/index.html: его можно открыть двойным кликом или положить на любой хостинг.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: { assetsInlineLimit: 1e8, chunkSizeWarningLimit: 2000 },
});
