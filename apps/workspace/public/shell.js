function mountWorkspace(info) {
  const groups = permitted(info.allowed);
  if (!groups.length)
    throw Object.assign(Error("Tài khoản chưa được cấp quyền sử dụng Workspace."), { status: 403 });
  window.workspaceProfile = info;
  const pages = new Map(
    groups.flatMap((group) => group.items.map((item) => [item[0], item])),
  );
  const search = $("#search");
  const frames = new Map();
  const compact = matchMedia("(max-width: 767px)");
  let state = { active: null, open: [] };
  const modal = $("dialog"), quick = $("#quick");
  $("#command").insertAdjacentHTML("afterbegin", icon("search"));
  $(".drawerTitle button").innerHTML = icon("x");
  $("#toggle").innerHTML = btn("toggle", "menu", "", false, "Mở menu");
  $("#user").innerHTML = `<strong>${esc(
    (info.name || "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(-2)
      .map((w) => w[0])
      .join("")
      .toUpperCase(),
  )}</strong><span>${esc(info.name)}</span>${btn("logout", "log-out", "", "", "Đăng xuất")}`;
  $("#add").innerHTML = btn("new", "plus", "", "", "Mở chức năng");
  $(".dialogTitle").insertAdjacentHTML(
    "beforeend",
    btn("dismiss", "x", "", "", "Đóng"),
  );
  for (const field of [search, quick]) {
    field.parentElement.insertAdjacentHTML("afterbegin", icon("search"));
    field.form.onsubmit = (e) => {
      e.preventDefault();
      const choice = field === quick ? $("#choices") : $("#results");
      choice.querySelector('[data-a^="open:"]')?.click();
    };
  }
  const side = $("#sidebar"), header = $("header");
  function drawer(open) {
    const overlay = compact.matches && open;
    side.hidden = compact.matches && !open;
    $("#shade").hidden = !overlay;
    $("#desk").inert = header.inert = overlay;
    $("#toggle button").setAttribute("aria-expanded", String(overlay));
    if (overlay) $(".drawerTitle button").focus();
  }
  const renderHome = () => showHome(pages, search.value);
  search.oninput = renderHome;
  function render() {
    $("#home").hidden = !!state.active;
    if (!state.active) renderHome();
    $("nav").innerHTML = navigation(groups, state);
    bindLookup(compact);
    $("#tabs").innerHTML = tabBar(state, pages);
    drawer(false);
    $(".current")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  function activate(key, close = false) {
    if (!pages.has(key)) return;
    const prev = state.active;
    state = changeTabs(state, key, close);
    if (close) {
      frames.get(key)?.remove();
      frames.delete(key);
      if (!prev) state.active = null;
    } else {
      if (!frames.has(key)) {
        const frame = document.createElement("iframe");
        frame.title = pages.get(key)[1];
        frame.src = "/screen?id=" + encodeURIComponent(key);
        frames.set(key, frame);
        $("main").append(frame);
      }
    }
    for (const [id, frame] of frames) frame.hidden = id !== state.active;
    if (!state.active && prev) {
      search.value = "";
    }
    render();
  }
  function goHome() {
    state = { ...state, active: null };
    search.value = "";
    for (const frame of frames.values()) frame.hidden = true;
    render();
    $("#home").scrollTop = 0;
  }
  function choices() {
    const list = findPages([...pages.values()], quick.value);
    $("#choices").innerHTML =
      list.map(([key, title, k]) => btn("open:" + key, k, title)).join("") ||
      '<p role="status">Không tìm thấy chức năng.</p>';
  }
  function toggle() {
    drawer(side.hidden);
    if (side.hidden) $("#toggle button").focus();
  }
  quick.oninput = choices;
  compact.onchange = render;
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !$("#shade").hidden) {
      toggle();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (modal.open) quick.select();
      else {
        drawer(false);
        $("#add button").click();
      }
    }
  });
  document.addEventListener("click", (event) => {
    const control = event.target.closest("[data-a]");
    if (!control) {
      if (event.target === modal) modal.close();
      return;
    }
    const [action, key] = control.dataset.a.split(":");
    switch (action) {
      case "toggle":
        toggle();
        break;
      case "home":
        goHome();
        break;
      case "new":
        quick.value = "";
        choices();
        modal.showModal();
        break;
      case "dismiss":
        modal.close();
        break;
      case "open":
      case "close":
        if (modal.open) modal.close();
        activate(key, action === "close");
        break;
    }
  });
  render();
}
import { permitted } from "./catalog.js";
import { bindLookup } from "./lookup.js";
import {
  changeTabs,
  findPages,
} from "./model.js";
import { showHome, navigation, tabBar } from "./home.js";
import { $, btn, icon, esc } from "./view.js";
export { mountWorkspace };
