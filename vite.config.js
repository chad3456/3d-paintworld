import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Two pages: the Breaking Bakwaas quiz at / and The Doomsday Trials at /doomsday/.
// archive/ holds retired projects that are kept in the repo but not built or served,
// so the dependency scan skips them.
export default defineConfig({
  optimizeDeps: { entries: ['index.html', 'doomsday/index.html'] },
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        doomsday: resolve(import.meta.dirname, 'doomsday/index.html'),
      },
    },
  },
});
