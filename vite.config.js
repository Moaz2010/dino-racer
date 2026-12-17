import { defineConfig } from 'vite';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';

// Tells the game which asset files exist, so it can swap grey boxes for real models (and beeps for
// real sounds) without asking the server for files that are not there.
//   virtual:model-list -> file names in public/assets/models/*.glb
//   virtual:audio-list -> file names in public/assets/audio/*.mp3|ogg|wav
function assetListPlugin() {
  const lists = {
    'virtual:model-list': { dir: resolve(import.meta.dirname, 'public/assets/models'), ext: /\.glb$/i },
    'virtual:audio-list': { dir: resolve(import.meta.dirname, 'public/assets/audio'), ext: /\.(mp3|ogg|wav)$/i },
  };
  const files = ({ dir, ext }) => readdirSync(dir).filter((f) => ext.test(f));
  return {
    name: 'dino-asset-lists',
    resolveId: (source) => (lists[source] ? '\0' + source : null),
    load(key) {
      const list = lists[key.slice(1)];
      return key.startsWith('\0') && list ? `export default ${JSON.stringify(files(list))};` : null;
    },
    configureServer(server) {
      // Drop a new file in while `npm run dev` runs: the page reloads and picks it up.
      const refresh = (file) => {
        for (const [id, list] of Object.entries(lists)) {
          if (!list.ext.test(file)) continue;
          const mod = server.moduleGraph.getModuleById('\0' + id);
          if (mod) server.moduleGraph.invalidateModule(mod);
          server.ws.send({ type: 'full-reload' });
        }
      };
      for (const list of Object.values(lists)) server.watcher.add(list.dir);
      server.watcher.on('add', refresh);
      server.watcher.on('unlink', refresh);
    },
  };
}

export default defineConfig({
  plugins: [assetListPlugin()],
  server: { port: 5173 },
  // three.js alone is about 700 kB; that is fine for a game.
  build: { chunkSizeWarningLimit: 1200 },
});
