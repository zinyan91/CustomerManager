test("Tôn trọng module và từng màn hình", () => {
  assert.deepEqual(
    rights("user", {
      Modules: ["tools", "storage"],
      DisabledFeatures: ["storage", "mdsdv"],
    }),
    [false, false, false, true],
  );
  assert.deepEqual(rights("user", { Modules: [] }), [
    false,
    false,
    false,
    false,
  ]);
  assert.deepEqual(rights("master_admin", {}), [true, true, true, true]);
  assert.throws(() => rights(null, null));
});
test("Kho cá nhân được lọc theo chủ sở hữu", () => {
  const rows = [
    { Kind: "shared", RepoId: "s" },
    { Kind: "personal", AssignedUserId: "u", RepoId: "p" },
    { Kind: "personal", AssignedUserId: "v", RepoId: "x" },
    { Kind: "dispatch", RepoId: "d" },
  ];
  assert.deepEqual(
    repos(rows, "user", "u").map((x) => x.id),
    ["s", "p"],
  );
  assert.deepEqual(
    repos(rows, "master_admin", "u").map((x) => x.id),
    ["s", "p", "x"],
  );
});
test("Tải qua nhiều trang", async () => {
  const data = await pages(
    async (q) =>
      q.endsWith("offset=1001")
        ? []
        : q.endsWith("offset=1000")
          ? [1]
          : Array(500).fill(0),
    "Example?select=Id",
  );
  assert.equal(data.length, 1001);
});
test("Chặn yêu cầu ngoài kho trước khi đọc Drive", async () => {
  await assert.rejects(
    driveRead(null, [{ id: "a" }], new URLSearchParams({ root: "b" })),
    { status: 403 },
  );
});
test("Tệp không thuộc kho đã chọn", async () => {
  const old = globalThis.fetch;
  try {
    globalThis.fetch = async () => Response.json({ parents: [] });
    await assert.rejects(
      driveRead(
        async () => ({ data: { accessToken: crypto.randomUUID() } }),
        [{ id: "a" }],
        new URLSearchParams({ root: "a", id: "b" }),
        true,
      ),
      { status: 403 },
    );
  } finally {
    globalThis.fetch = old;
  }
});
import { test } from "vitest";
import assert from "node:assert/strict";
import { rights as checkRights, repos, pages } from "../src/access.js";
import { driveRead } from "../src/drive.js";

function rights(role, row) {
  return checkRights(role, row, [
    "dispatches",
    "storage",
    "mdsdv",
    "card-policies",
  ]);
}
