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
test("Văn thư mở một lần và đóng tab cuối quay về Trang chủ", () => {
  const state = changeTabs({open: [], active: null}, "dispatches");
  expect(changeTabs(state, "dispatches").open).toEqual(["dispatches"]);
  expect(changeTabs(state, "dispatches", true).active).toBeFalsy();
});
