const homeOrder = [
  "dispatches", "storage", "mdsdv", "card-policies", "service-fees",
  "blog", "rate-quote", "cof", "quiz-bank",
];

function showHome(pages, query) {
  const ordered = new Map(pages);
  const first = homeOrder.flatMap((id) => {
    if (!ordered.delete(id)) return [];
    return [pages.get(id)];
  });
  const found = findPages([...first, ...ordered.values()], query);
  $("#results").innerHTML = found.length
    ? '<div class="cards">' + found.map(([key, title]) =>
        `<button class="card" data-a="open:${key}">${artwork(key)}<span>${esc(title)}</span></button>`
      ).join("") + "</div>"
    : '<p role="status">Không tìm thấy chức năng.</p>';
}
export function navigation(groups, state) {
  return btn("home", "house", "Trang chủ", !state.active) + groups.map((group) => {
    const links = group.items.map(([key, title, k]) =>
      btn("open:" + key, k, title, state.active === key)
    ).join("");
    if (group.title !== "Tra cứu") return links;
    const selected = group.items.some(([key]) => key === state.active);
    return `<div id="lookup">${btn("lookup", "book-open", group.title, selected)}
      <div id="lookupList" hidden>${links}</div></div>`;
  }).join("");
}

function tabBar(state, pages) {
  return (
    `<div class="${state.active ? "" : "current"}">${btn("home", "house", "Trang chủ")}</div>` +
    state.open
      .map((key) => {
        const [, title, k] = pages.get(key);
        return `<div class="${state.active === key ? "current" : ""}">${btn("open:" + key, k, title)}${btn("close:" + key, "x", "", false, "Đóng " + title)}</div>`;
      })
      .join("")
  );
}
import { artwork } from "./art.js";
import { findPages } from "./model.js";
import { btn, esc, $ } from "./view.js";
export { showHome, tabBar };
