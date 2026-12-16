import { fail } from "./access.js";
const tables = new Map(
  Object.entries({
    OfficialDocuments: "dispatches",
    BlogPosts: "blog",
    QuizQuestions: "quiz-bank",
    CofPrograms: "cof",
    CofStandardRates: "cof",
    CofRateItems: "cof",
    RatePrograms: "rate-quote",
    RateProgramTiers: "rate-quote",
    RateProgramPrepaymentFees: "rate-quote",
    DepositRateAuthorities: "rate-quote",
    RateProgramFeeOptions: "rate-quote",
    RateProgramConditions: "rate-quote",
  }),
);
export async function readTable(req, env, token, user) {
  const url = new URL(req.url),
    table = url.pathname.slice("/api/rest/".length);
  if (!user.allowed.includes(tables.get(table)))
    fail("Không có quyền mở mục này.");
  const fields = url.searchParams.getAll("select");
  if (fields.length !== 1 || !["*", "Id"].includes(fields[0]))
    fail("Truy vấn không hợp lệ.", 400);
  const r = await fetch(env.SUPABASE_URL + "/rest/v1/" + table + url.search, {
    method: req.method,
    redirect: "manual",
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      Authorization: "Bearer " + token,
      ...(req.headers.get("prefer")?.includes("count=exact")
        ? { Prefer: "count=exact" }
        : {}),
    },
  });
  if (r.status >= 300 && r.status < 400)
    fail("Dịch vụ yêu cầu chuyển hướng ngoài dự kiến.", 502);
  const headers = new Headers();
  for (const name of ["content-range", "content-type", "range-unit"])
    if (r.headers.has(name)) headers.set(name, r.headers.get(name));
  return new Response(r.body, { status: r.status, headers });
}
