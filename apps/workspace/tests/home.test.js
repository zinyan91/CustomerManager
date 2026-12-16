import { test, expect } from "vitest";
import { screens, permitted } from "../public/catalog.js";
import {
  findPages,
  changeTabs,
} from "../public/model.js";
test("Tìm tên chức năng không dấu và từ viết tắt", () => {
  expect(findPages(screens, "  BIEU PHI ").map((x) => x[0])).toEqual([
    "service-fees",
  ]);
  expect(findPages(screens, "MDSDV")[0][0]).toBe("mdsdv");
  expect(
    findPages(
      permitted(["cof"]).flatMap((g) => g.items),
      "thẻ",
    ),
  ).toHaveLength(0);
});
test("Blog mở một lần và đóng tab cuối quay về Trang chủ", () => {
  const state = changeTabs({open: [], active: null}, "blog");
  expect(changeTabs(state, "blog").open).toEqual(["blog"]);
  expect(changeTabs(state, "blog", true).active).toBeFalsy();
});
