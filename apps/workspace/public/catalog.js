export const groups = [
  { title: "Blog", items: [["blog", "Blog", "newspaper"]] },
  { title: "Văn thư", items: [["dispatches", "Quản lý văn thư", "files"]] },
  { title: "Kho lưu trữ", items: [["storage", "Kho lưu trữ", "folder-open"]] },
  {
    title: "Tra cứu",
    items: [
      ["mdsdv", "Mục đích sử dụng vốn", "list"],
      ["card-policies", "Chính sách thẻ", "credit-card"],
      ["service-fees", "Biểu phí dịch vụ", "receipt"],
      ["rate-quote", "Chào lãi suất", "percent"],
      ["cof", "COF", "chart-no-axes-combined"],
      ["quiz-bank", "Ngân hàng câu hỏi", "book-open"],
    ],
  },
];
export const screens = groups.flatMap((g) => g.items);
export function permitted(allowed) {
  return groups
    .map((g) => ({
      ...g,
      items: g.items.filter(([key]) => allowed.includes(key)),
    }))
    .filter((g) => g.items.length);
}
