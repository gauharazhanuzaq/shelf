import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const [template, css, client, qr, studio, catalog, worker] = await Promise.all([
  readFile('index.html', 'utf8'),
  readFile('styles.css', 'utf8'),
  readFile('client.js', 'utf8'),
  readFile(require.resolve('qrcode-generator'), 'utf8'),
  readFile('assets/studio-gear.jpg'),
  readFile('assets/gear/catalog.json', 'utf8'),
  readFile('worker.js', 'utf8'),
]);
const photos = await Promise.all(JSON.parse(catalog).map(async ({id, name, image, credit, source}) => {
  const bytes = await readFile('assets/gear/' + image);
  return [id, {name, credit, source, src: 'data:image/jpeg;base64,' + bytes.toString('base64')}];
}));
const gearPhotos = JSON.stringify(Object.fromEntries(photos)).replace(/</g, '\\u003c');
const browserCode = client.replace('/* __GEAR_PHOTOS__ */', () => 'const gearPhotos = ' + gearPhotos + ';');
const styles = css.replace('__STUDIO_IMAGE__', () => 'data:image/jpeg;base64,' + studio.toString('base64'));
const page = template.replace('<style data-shelf-style></style>', () => '<style>' + styles + '</style>')
  .replace('<script data-shelf-qr></script>', () => '<script>' + qr + '</script>')
  .replace('<script data-shelf-client></script>', () => '<script>' + browserCode + '</script>');

await mkdir('dist/server', { recursive: true });
await mkdir('dist/.openai', { recursive: true });
await Promise.all([
  writeFile('dist/server/index.js', 'const page = ' + JSON.stringify(page) + ';\n' + worker),
  copyFile('.openai/hosting.json', 'dist/.openai/hosting.json'),
]);
