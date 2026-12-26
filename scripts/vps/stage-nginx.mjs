import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const HEADER_RULE_GLOBAL = '/(.*)';
const HEADER_RULE_NON_SESSION = '/((?!src/session\\.html$|session\\.html$).*)';
const HEADER_RULE_SESSION = '/src/session.html';

function headerLines(list, indent) {
  return list.map(({ key, value }) => {
    if (!/^[A-Za-z0-9-]+$/.test(key) || /["\r\n$]/.test(value)) {
      throw new Error('Header không hợp lệ ' + key);
    }
    return `${indent}add_header ${key} "${value}" always;`;
  });
}

const web = process.argv[2];
if (!web) throw new Error('Thiếu thư mục felix-web');
const { redirects, headers = [] } = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
const globalHeaders = headers.find(h => h.source === HEADER_RULE_GLOBAL)?.headers ?? [];
const nonSessionHeaders = headers.find(h => h.source === HEADER_RULE_NON_SESSION)?.headers ?? [];
const sessionOverrides = headers.find(h => h.source === HEADER_RULE_SESSION)?.headers ?? [];
if (!globalHeaders.length || !nonSessionHeaders.length || !sessionOverrides.length) {
  throw new Error('Thiếu cấu hình security headers trong vercel.json');
}
const defaultHeaderList = Array.from(
  new Map([...globalHeaders, ...nonSessionHeaders].map(h => [h.key, h.value])),
  ([key, value]) => ({ key, value })
);
const sessionHeaderList = Array.from(
  new Map([...globalHeaders, ...sessionOverrides].map(h => [h.key, h.value])),
  ([key, value]) => ({ key, value })
);

const sites = readFileSync(join(web, 'src/domain/apps/app-sites.ts'), 'utf8');
const primary = readFileSync(join(web, 'src/lib/site.ts'), 'utf8').match(/SITE_URL = 'https:\/\/([a-z0-9.-]+)'/)?.[1];
const products = Array.from(sites.matchAll(/^\s*'[^']+': '([a-z0-9-]+)',/gm), m => m[1] + '.felixhome.tech');
if (!products.length || primary !== 'www.felixhome.tech') throw new Error('Kiểm tra tên miền FelixWeb');
const routes = new Map();
for (const rule of redirects) {
  const {source,destination,has,permanent} = rule;
  if (!/^\/[a-z0-9/-]+(?:\/:userId)?$/.test(source) ||
      !/^https:\/\/[a-z0-9-]+\.felixhome\.tech\/[a-z0-9/-]*(?:\/:userId)?$/.test(destination) ||
      permanent !== false || Object.keys(rule).some(k => !['source','destination','has','permanent'].includes(k))) {
    throw new Error('Quy tắc chưa hỗ trợ ' + source);
  }
  const group = routes.get(source) ?? [];
  if (has && (has.length !== 1 || has[0].type !== 'query' || has[0].key !== 'tab' || !/^[a-z]+$/.test(has[0].value)))
    throw new Error('Điều kiện chưa hỗ trợ ' + source);
  group.push({tab:has?.[0].value,destination});
  routes.set(source,group);
}
const lines = [
  'server { listen 127.0.0.1:18080 default_server; server_name _; return 404; }',
  'server {','  listen 127.0.0.1:18080;', '  server_name crm.felixhome.tech;',
  '  root /srv/felix-stage/www/crm;',
  ...headerLines(defaultHeaderList, '  '),
  '  location ~ ^/(?:src/)?session\\.html$ {',
  ...headerLines(sessionHeaderList, '    '),
  '    try_files $uri /src/session.html =404;',
  '  }',
  '  location / { try_files $uri $uri/ /index.html; }'
];
for (const [path, rules] of routes) {
  const dynamic = path.endsWith('/:userId');
  if (rules.at(-1).tab || rules.slice(0,-1).some(r=>!r.tab)) throw new Error('Thiếu quy tắc mặc định ' + path);
  lines.push('  location ~ ^' + path.replace(':userId','([A-Za-z0-9_-]+)') + '/?$ {');
  for (const {tab,destination} of rules) {
    if (dynamic !== destination.endsWith('/:userId')) throw new Error('Tham số khác nhau ' + path);
    const response = 'return 307 ' + destination.replace(':userId',()=>'$1') + '$is_args$args;';
    lines.push('    ' + (tab ? 'if ($arg_tab = ' + tab + ') { ' + response + ' }' : response));
  }
  lines.push('  }');
}
lines.push('}', 'server {', '  listen 127.0.0.1:18080;',
  '  server_name ' + [primary, ...products].join(' ') + ';',
  '  location / {','    proxy_pass http://127.0.0.1:3000;', '    proxy_http_version 1.1;',
  '    proxy_set_header Host $host;', '    proxy_set_header X-Forwarded-Host $host;',
  '    proxy_set_header X-Forwarded-Proto $scheme;', '    proxy_set_header X-Forwarded-For $remote_addr;',
  '    proxy_set_header Connection "";', '    proxy_buffering off;', '  }','}');
console.log(lines.join('\n'));
