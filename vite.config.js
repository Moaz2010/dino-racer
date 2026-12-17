import { defineConfig } from 'vite';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';

// Tells the game which .glb files exist in public/assets/models/, so it can swap
// grey boxes for real models without asking the server for files that are not there.
function modelListPlugin() {
  const dir = resolve(import.meta.dirname, 'public/assets/models');
  const id = 'virtual:model-list';
  const list = () => readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.glb'));
  return {
    name: 'dino-model-list',
    resolveId: (source) => (source === id ? '\0' + id : null),
    load: (key) => (key === '\0' + id ? `export default ${JSON.stringify(list())};` : null),
    configureServer(server) {
      // Drop a new .glb in while `npm run dev` runs: the page reloads and picks it up.
      const refresh = (file) => {
        if (!file.toLowerCase().endsWith('.glb')) return;
        const mod = server.moduleGraph.getModuleById('\0' + id);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.add(dir);
      server.watcher.on('add', refresh);
      server.watcher.on('unlink', refresh);
    },
  };
}

export default defineConfig({
  plugins: [modelListPlugin()],
  server: { port: 5173 },
  // three.js alone is about 700 kB; that is fine for a game.
  build: { chunkSizeWarningLimit: 1200 },
});
