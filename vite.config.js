import { defineConfig } from 'vite';

// The site is the quiz at index.html. archive/ holds retired projects that are kept
// in the repo but not built or served, so the dependency scan skips them.
export default defineConfig({
  optimizeDeps: { entries: ['index.html'] },
});
