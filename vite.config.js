import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Three pages: the Breaking Bakwaas quiz at /, The Doomsday Trials at /doomsday/ and
// The Archive of Doom at /doctor-doom/.
// archive/ holds retired projects that are kept in the repo but not built or served,
// so the dependency scan skips them.
export default defineConfig({
  optimizeDeps: { entries: ['index.html', 'doomsday/index.html', 'doctor-doom/index.html'] },
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        doomsday: resolve(import.meta.dirname, 'doomsday/index.html'),
        archive: resolve(import.meta.dirname, 'doctor-doom/index.html'),
      },
    },
  },
});
