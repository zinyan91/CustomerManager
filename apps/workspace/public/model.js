export function changeTabs(state, key, close = false) {
  const index = state.open.indexOf(key);
  if (!close)
    return {
      active: key,
      open: index === -1 ? [...state.open, key] : state.open,
    };
  const open = state.open.filter((k) => k !== key);
  return {
    open,
    active:
      state.active === key ? (open[index] ?? open[index - 1]) : state.active,
  };
}
const normalize = (value) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("đ", "d")
    .trim();
export function findPages(pages, term) {
  const q = normalize(term);
  return pages.filter(([id, title]) =>
    normalize(
      [
        title,
        id === "mdsdv" ? "mdsdv mục đích sdv" : "",
        id === "cof" ? "chi phí vốn" : "",
      ].join(" "),
    ).includes(q),
  );
}
