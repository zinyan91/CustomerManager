import { exportTargetOf } from "../../../src/lib/drive/driveExport";
import { fail, readJson } from "./access.js";
const drive = "https://www.googleapis.com/drive/v3/files";
const folder = "application/vnd.google-apps.folder";
function check(id) {
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) fail("Mã tệp không hợp lệ.", 400);
}
export async function driveRead(api, roots, params, download) {
  const root = params.get("root"),
    id = params.get("id") || root;
  if (!roots.length || (root && !roots.some((r) => r.id === root)))
    fail("Không có quyền truy cập kho.");
  if (!id) fail("Thiếu mã tệp.", 400);
  check(id);
  const { data } = await api("/functions/v1/drive-token", {});
  if (!data?.accessToken) fail("Không lấy được quyền đọc kho.");
  const get = (path, query) =>
    fetch(
      drive +
        path +
        "?" +
        new URLSearchParams({ supportsAllDrives: "true", ...query }),
      {
        headers: { Authorization: "Bearer " + data.accessToken },
        redirect: "manual",
      },
    );
  const fields =
    "id,name,mimeType,modifiedTime,size,parents,trashed,createdTime";
  let current = id,
    file;
  for (let depth = 0; !roots.some((r) => r.id === current); depth++) {
    if (depth >= 24 || !current) fail("Tệp nằm ngoài phạm vi kho.");
    check(current);
    const node = await readJson(await get("/" + current, { fields }));
    if (node.trashed) fail("Tệp trong thùng rác.");
    file ??= node;
    current = node.parents?.[0];
  }
  if (params.get("mode") === "meta") {
    const meta = file ?? (await readJson(await get("/" + id, { fields })));
    return Response.json(file ? meta : { ...meta, parents: [] });
  }
  if (download) {
    if (!file || file.mimeType === folder) fail("Chọn tệp cần mở.", 400);
    const native = exportTargetOf(file.mimeType);
    const raw = await (native
      ? get("/" + id + "/export", { mimeType: native.mimeType })
      : get("/" + id, { alt: "media" }));
    if (!raw.ok) await readJson(raw);
    const pdf =
      native?.mimeType === "application/pdf" ||
      file.mimeType === "application/pdf" ||
      /\.pdf$/i.test(file.name);
    return new Response(raw.body, {
      headers: {
        "content-type": pdf ? "application/pdf" : "application/octet-stream",
        "content-disposition": `${pdf ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(file.name + (native?.extension ?? ""))}`,
      },
    });
  }
  if (file && file.mimeType !== folder) fail("Đây không phải thư mục.", 400);
  const result = await readJson(
    await get("", {
      q: `'${id}' in parents and trashed=false`,
      includeItemsFromAllDrives: "true",
      fields: `nextPageToken,files(${fields})`,
      pageSize: "500",
      orderBy: "folder,name_natural",
      ...(params.get("page") ? { pageToken: params.get("page") } : {}),
    }),
  );
  return Response.json(result);
}
