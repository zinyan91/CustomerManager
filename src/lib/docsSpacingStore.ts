import {parseSpacing,type DocsSpacing} from './docsSpacing';

const key='felix.docs.spacing.v1';
const event='docs:spacing';

export function spacingSnapshot() {
  return import.meta.env.MODE==='docs' ? localStorage.getItem(key) ?? '' : '';
}

export const readSpacing=()=>parseSpacing(spacingSnapshot());

export function setSpacing(value:DocsSpacing) {
  if (import.meta.env.MODE!=='docs') return;
  const next=parseSpacing(JSON.stringify(value));
  if (Object.keys(next).length) localStorage.setItem(key, JSON.stringify(next));
  else localStorage.removeItem(key);
  window.dispatchEvent(new Event(event));
}

export function onSpacingChange(listener:()=>void) {
  window.addEventListener(event,listener);
  window.addEventListener('storage',listener);
  return ()=>{
    window.removeEventListener(event,listener);
    window.removeEventListener('storage',listener);
  };
}
