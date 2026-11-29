import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('./dist/', import.meta.url);
const files = (await readdir(root, { recursive: true, withFileTypes: true }))
  .filter(entry => entry.isFile())
  .map(entry => relative(fileURLToPath(root), join(entry.parentPath, entry.name)).split(sep).join('/'))
  .sort();
const hash = createHash('sha256');
for (const file of files) hash.update(`${file}\0`).update(await readFile(new URL(file, root)));
const version = hash.digest('hex').slice(0, 20);
const page = new URL('index.html', root);
const html = await readFile(page, 'utf8');
await writeFile(page, html.replace('<head>', `<head>\n    <meta name="streak-build" content="${version}">`));
const worker = new URL('sw.js', root);
const source = await readFile(worker, 'utf8');
const shell = files.filter(file => !['CNAME', 'sw.js'].includes(file));
await writeFile(worker, source.replace("'__SHELL_FILES__'", JSON.stringify(shell)).replaceAll('__STREAK_BUILD__', version));
console.log(`Offline shell: ${version}`);
