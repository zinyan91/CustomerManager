import { useSyncExternalStore } from 'react';
import { resolveDocsFont, type DocsFont } from '../lib/docsFont';

const storageKey='felix.docs.form-font.v1';
const eventName='docs:form-font';
export function readDocsFont():DocsFont {
  if (import.meta.env.MODE !== 'docs') return 'original';
  return resolveDocsFont(import.meta.env.MODE,localStorage.getItem(storageKey));
}

export function setDocsFont(value:DocsFont) {
  if (import.meta.env.MODE !== 'docs') return;
  localStorage.setItem(storageKey,value);
  window.dispatchEvent(new Event(eventName));
}

function subscribe(listener:()=>void) {
  if (import.meta.env.MODE !== 'docs') return ()=>{};
  window.addEventListener(eventName,listener);
  window.addEventListener('storage',listener);
  return ()=>{
    window.removeEventListener(eventName,listener);
    window.removeEventListener('storage',listener);
  };
}

export const useDocsFont = () => useSyncExternalStore(subscribe,readDocsFont,()=> 'original' as const);
