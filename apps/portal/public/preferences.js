const root = document.documentElement;
const theme = document.querySelector('#theme');
const grid = document.querySelector('#grid');
const list = document.querySelector('#list');

function preference(key, fallback) {
  try { return localStorage.getItem(key) ?? fallback; }
  catch { return fallback; }
}

function select(key, value) {
  root.dataset[key] = value;
  theme.setAttribute('aria-pressed', String(root.dataset.theme === 'dark'));
  grid.setAttribute('aria-pressed', String(root.dataset.view === 'grid'));
  list.setAttribute('aria-pressed', String(root.dataset.view === 'list'));
}

function save(key, value) {
  select(key, value);
  try { localStorage.setItem(key, value); }
  catch (error) { console.warn(error); }
}

select('theme', preference('theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
select('view', preference('view', 'grid'));
theme.hidden = grid.parentElement.hidden = false;
theme.onclick = () => save('theme', root.dataset.theme === 'dark' ? 'light' : 'dark');
grid.onclick = () => save('view', 'grid');
list.onclick = () => save('view', 'list');
