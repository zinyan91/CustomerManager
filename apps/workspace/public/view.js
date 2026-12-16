import { shapes } from "./icons.js";
const $ = (s) => document.querySelector(s);
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const icon = (k) =>
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${shapes[k]}</svg>`;
const btn = (a, k, v = "", on = false, alt = "", disabled = false) =>
  `<button data-a="${a}" class="${on ? "on" : ""}" aria-label="${esc(alt || v)}" ${disabled ? "disabled" : ""}>${icon(k)}${v ? "<span>" + esc(v) + "</span>" : ""}</button>`;
export { $, icon, btn, esc };
