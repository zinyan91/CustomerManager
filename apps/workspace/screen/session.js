export const profile = () => window.parent.workspaceProfile;
export const useAuth = () => ({
  role: profile().role,
  user: { id: profile().id },
  fullName: profile().name,
  can: () => false,
  isAdmin: false,
  isMasterAdmin: false,
});
export const useUserScope = () => ({ managedUsers: [] });
export const useOptionalModules = () => ({
  ready: true,
  allowed: [],
  disabledFeatures: [],
});
export const useModules = useOptionalModules;
export async function read(url, options = {}) {
  if (!["GET", "HEAD"].includes(options.method || "GET"))
    return Response.json(
      { message: "Workspace chỉ cho phép đọc." },
      { status: 405 },
    );
  const res = await window.parent.workspaceRead(url, options);
  if (res.status === 401) window.parent.location.reload();
  return res;
}
