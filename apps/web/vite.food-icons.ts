import { createReadStream, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type { Plugin } from 'vite';

const PACKS = ['ingredients', 'utensils', 'dishes', 'beverages'];
const root = dirname(createRequire(import.meta.url).resolve('food-icon-pack/package.json'));
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
  version: string;
};

/** Die Version steht im Pfad: Die Dateien dürfen unbegrenzt im Cache bleiben. */
export const foodIconBase = `/food-icons/${version}/`;

/**
 * Liefert alle SVGs des npm-Pakets `food-icon-pack` unter `/food-icons/<version>/<paket>/<name>.svg`
 * aus, lokal wie im Build. So liegen sie auf dem eigenen Server, vergrößern aber das JavaScript
 * nicht: Der Browser lädt nur die Icons, die er gerade zeigt.
 */
export function foodIcons(): Plugin {
  return {
    name: 'gepurzel-food-icons',
    configureServer(server) {
      server.middlewares.use(foodIconBase, (request, response) => {
        const match = /^\/([a-z]+)\/([a-z0-9_]+)\.svg$/.exec(request.url?.split('?')[0] ?? '');
        const notFound = () => {
          response.statusCode = 404;
          response.end();
        };
        if (!match || !PACKS.includes(match[1]!)) return notFound();
        response.setHeader('Content-Type', 'image/svg+xml');
        createReadStream(join(root, 'icons', match[1]!, 'svg', `${match[2]}.svg`))
          .on('error', notFound)
          .pipe(response);
      });
    },
    generateBundle() {
      for (const pack of PACKS) {
        const folder = join(root, 'icons', pack, 'svg');
        for (const file of readdirSync(folder).filter((name) => name.endsWith('.svg'))) {
          this.emitFile({
            type: 'asset',
            fileName: `${foodIconBase.slice(1)}${pack}/${file}`,
            source: readFileSync(join(folder, file)),
          });
        }
      }
    },
  };
}
