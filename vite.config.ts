import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

function modelsListPlugin() {
  let base = '/';
  return {
    name: 'virtual-models-list',
    configResolved(config) {
      base = config.base || '/';
    },
    resolveId(id: string) {
      if (id === 'virtual:models') return id;
    },
    load(id: string) {
      if (id === 'virtual:models') {
        try {
          const dir = join(process.cwd(), 'public', 'models');
          const files = readdirSync(dir, { withFileTypes: true })
            .filter((d) => d.isFile() && (d.name.endsWith('.glb') || d.name.endsWith('.gltf')))
            .map((d) => `${base}models/${d.name}`);
          return `export default ${JSON.stringify(files)};`;
        } catch {
          return `export default [];`;
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), modelsListPlugin()],
});
