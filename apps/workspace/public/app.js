import { sessionRead, watchSession, withSessionLock } from "./session.js";
import { $, icon } from "./view.js";
import { mountWorkspace } from "./shell.js";
$("#accountIcon").innerHTML = icon("user-round");
$("#lockIcon").innerHTML = icon("lock-keyhole");
$("#signin [type=submit]").innerHTML += icon("arrow-right");
$("#reveal").innerHTML = icon("eye");
$("#reveal").onclick = () => {
  const show = $("#password").type === "password";
  $("#password").type = show ? "text" : "password";
  $("#reveal").setAttribute(
    "aria-label",
    show ? "Ẩn mật khẩu" : "Hiện mật khẩu",
  );
  $("#reveal").innerHTML = icon(show ? "eye-off" : "eye");
};
let me;
async function request(path, body) {
  const url = "/api/" + path;
  const r = body
    ? await withSessionLock(() => fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }))
    : await sessionRead(url);
  const data = await r.json();
  if (!r.ok) {
    if (r.status === 401 && me) location.reload();
    throw Object.assign(Error(data.error), { status: r.status });
  }
  return data;
}

async function start() {
  const info = await request("me");
  window.workspaceRead = sessionRead;
  mountWorkspace(info);
  watchSession();
  me = info;
  $("#signin").reset();
  $("#session").hidden = true;
  document.body.classList.remove("locked");
}
const channel = new BroadcastChannel("workspace-session");
channel.onmessage = () => location.reload();
const message = $("#signin p");
$("#signin").onsubmit = async (e) => {
  e.preventDefault();
  const button = $("#signin [type=submit]");
  button.disabled = true;
  message.textContent = "";
  try {
    await request("login", Object.fromEntries(new FormData(e.target)));
    channel.postMessage("login");
    await start();
  } catch (err) {
    message.textContent = err.message;
  } finally {
    button.disabled = false;
  }
};

$("#user").addEventListener("click", async (e) => {
  if (!e.target.closest("button")) return;
  try {
    await request("logout", {});
    channel.postMessage("logout");
    location.reload();
  } catch (error) {
    alert(error.message);
  }
});
window.onpageshow = (e) => {
  if (e.persisted) location.reload();
};
async function restoreSession() {
  const retry = $("#session button");
  const issue = $("#session p");
  issue.hidden = retry.hidden = true;
  try {
    await start();
  } catch (error) {
    if (error.status === 401 || error.status === 403) {
      $("#session").hidden = true;
      $("#login").hidden = false;
      $("#signin [type=submit]").disabled = false;
      if (error.message !== "Vui lòng đăng nhập.") message.textContent = error.message;
      return;
    }
    issue.textContent = error.message;
    issue.hidden = retry.hidden = false;
  }
}
$("#session button").onclick = restoreSession;
restoreSession();
