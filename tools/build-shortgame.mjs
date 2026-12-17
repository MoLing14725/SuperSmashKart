import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { onlineDrivingSource, raceRulesSource } from './online-driving-source.mjs';
import { roomSourceForExport } from './room-source.mjs';

const project = fileURLToPath(new URL('../', import.meta.url));
const [targetArg, threeArg] = process.argv.slice(2);
if (!targetArg || !threeArg) throw new Error('Usage: node tools/build-shortgame.mjs <build-directory> <unpacked-three-package>');
const target = resolve(targetArg);
const three = resolve(threeArg);
const withinProject = relative(project, target).replaceAll('\\', '/');
if (!withinProject || !withinProject.startsWith('.local-tools/')) throw new Error('Choose a build directory inside .local-tools.');
const { version } = JSON.parse(await readFile(join(three, 'package.json'), 'utf8'));
if (version !== '0.170.0') throw new Error('Use Three.js 0.170.0 to match the game.');

async function write(file, value) {
  const path = join(target, file);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, value);
}

async function copy(file, to = file, root = project) {
  const path = join(target, to);
  await mkdir(dirname(path), { recursive: true });
  await cp(join(root, file), path);
}

const index = (await readFile(join(project, 'index.html'), 'utf8'))
  .replace('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js', './vendor/three/build/three.module.min.js')
  .replace('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/', './vendor/three/examples/jsm/');
await write('index.html', index);
await copy('LICENSE', 'LICENSE.txt');
for (const name of ['room.json', 'account.server.js']) await copy(name);
const fonts = 'assets/fonts';
for (const name of await readdir(join(project, fonts))) await copy(`${fonts}/${name}`);
await copy('assets/unity-vfx/particle-atlas.png');
await copy('assets/garage.webp');
for (const name of await readdir(join(project, 'assets/drivers'))) {
  if (name.endsWith('.webp')) await copy(`assets/drivers/${name}`);
}

const addonFiles = new Set();
const roomSource = await readFile(join(project, 'room.server.js'), 'utf8');
const generated = { 'online-driving.js': onlineDrivingSource(roomSource), 'race-rules.js': raceRulesSource(roomSource) };
await write('room.server.js', roomSourceForExport(roomSource));
for (const name of await readdir(join(project, 'src'))) {
  if (name.startsWith('material-preview') || !/\.(js|css)$/.test(name)) continue;
  let source = generated[name] ?? await readFile(join(project, 'src', name), 'utf8');
  if (name === 'material-options.js') source = source.replace('kloofendal-puresky-1k.hdr', 'kloofendal-puresky-1k.bin');
  for (const [, addon] of source.matchAll(/['"]three\/addons\/([^'"]+)['"]/g)) addonFiles.add(`examples/jsm/${addon}`);
  await write(`src/${name}`, source);
}

for (const file of addonFiles) {
  const source = await readFile(join(three, file), 'utf8');
  for (const [, dependency] of source.matchAll(/(?:from|import)\s*['"](\.{1,2}\/[^'"]+\.js)['"]/g)) {
    addonFiles.add(relative(three, resolve(three, dirname(file), dependency)).replaceAll('\\', '/'));
  }
  await write(`vendor/three/${file}`, source);
}
await copy('build/three.module.min.js', 'vendor/three/build/three.module.min.js', three);
await copy('LICENSE', 'vendor/three/LICENSE.txt', three);

const materials = 'assets/material-lab';
const materialFiles = await readdir(join(project, materials)).catch(error => {
  if (error.code === 'ENOENT') return [];
  throw error;
});
for (const name of materialFiles) {
  const shipped = name.replace(/\.hdr$/, '.bin').replace(/\.md$/, '.txt');
  await copy(`${materials}/${name}`, `${materials}/${shipped}`);
}
console.log(`Built ShortGame export at ${target}`);
