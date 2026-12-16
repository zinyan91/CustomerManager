import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { apps } from './catalog.js';

const ids = new Set();
const links = apps.map(({ id, name, description, color }) => {
  if (!/^[a-z0-9-]+$/.test(id) || ids.has(id)) throw Error('Tên miền không hợp lệ hoặc bị trùng ' + id);
  ids.add(id);
  const art = readFileSync('art/' + id + '.svg', 'utf8');
  return `<a href="https://${id}.felixhome.tech/" style="--paper:${color}">
    <div class="art">${art}</div>
    <div class="copy"><strong>${name}</strong><span>${description}</span></div>
    <svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 19 5M6 5h13v13"/></svg>
  </a>`;
});
const font = 'node_modules/@fontsource-variable/plus-jakarta-sans';
cpSync('public', 'dist', { recursive: true });
cpSync('../../public/felix-icon-192.png', 'dist/felix.png');
cpSync(font + '/files', 'dist/files', { recursive: true });
cpSync(font + '/LICENSE', 'dist/font-license.txt');
cpSync(font + '/index.css', 'dist/font.css');
const html = readFileSync('index.html', 'utf8');
writeFileSync('dist/index.html', html.replace('<!-- apps -->', () => links.join('\n')));
