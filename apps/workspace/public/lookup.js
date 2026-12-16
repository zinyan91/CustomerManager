import { $ } from "./view.js";

export function bindLookup(compact) {
  const group = $("#lookup");
  if (!group) return;
  const trigger = group.querySelector("button");
  const list = $("#lookupList");
  let timer;
  function show(open) {
    clearTimeout(timer);
    list.hidden = !open;
    trigger.setAttribute("aria-expanded", String(open));
    if (open && !compact.matches) {
      list.style.top = Math.min(trigger.getBoundingClientRect().top,
        innerHeight - list.offsetHeight - 8) + "px";
    }
  }
  trigger.setAttribute("aria-controls", list.id);
  show(compact.matches);
  trigger.onclick = () => show(list.hidden);
  let hoverOpened = false;
  trigger.onpointerdown = () => {
    if (hoverOpened) show(false);
    hoverOpened = false;
  };
  group.onpointerenter = (e) => {
    if (!compact.matches && e.pointerType === "mouse" && list.hidden) {
      hoverOpened = true;
      show(true);
    }
  };
  group.onpointerleave = () => {
    if (!compact.matches) timer = setTimeout(() => show(false), 180);
  };
  group.onfocusout = (e) => {
    if (!compact.matches && !group.contains(e.relatedTarget)) show(false);
  };
  group.onkeydown = (e) => {
    if (e.key === "Escape" && !compact.matches) {
      show(false);
      trigger.focus();
    }
  };
  group.parentElement.onscroll = () => {
    if (!compact.matches) show(false);
  };
}
