export function preferences(id) {
  const key = "workspace.preferences." + id;
  let collapsed = false;
  try {
    collapsed = JSON.parse(localStorage.getItem(key))?.collapsed === true;
  } catch {
    collapsed = false;
  }
  return {
    collapsed,
    save() {
      try {
        localStorage.setItem(key, JSON.stringify({ collapsed: this.collapsed }));
        return true;
      } catch {
        return false;
      }
    },
  };
}
