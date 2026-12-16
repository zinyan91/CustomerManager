import React, { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { ProviderComposer } from "../../../src/components/ProviderComposer";
import { ErrorBoundary } from "../../../src/components/ErrorBoundary";
import { ThemeProvider } from "../../../src/context/ThemeContext";
import { LanguageProvider } from "../../../src/context/LanguageContext";
import { DateFormatProvider } from "../../../src/context/DateFormatContext";
import { FormatSettingsProvider } from "../../../src/context/FormatSettingsContext";
import { FontSettingsProvider } from "../../../src/context/FontSettingsContext";
import { ConfirmProvider } from "../../../src/context/ConfirmContext";
import { profile } from "./session";
if (!localStorage.getItem("app_theme"))
  localStorage.setItem("app_theme", "light");
import "./screen.css";
const views = {
  dispatches: () =>
    import("../../../src/components/views/DispatchManagementView").then(
      (m) => m.DispatchManagementView,
    ),
  storage: () =>
    import("../../../src/components/views/StorageManagementView").then(
      (m) => m.StorageManagementView,
    ),
  mdsdv: () =>
    import("../../../src/components/views/MdsdvLookupView").then(
      (m) => m.MdsdvLookupView,
    ),
  "card-policies": () =>
    import("../../../src/components/views/CardPolicyLookupView").then(
      (m) => m.CardPolicyLookupView,
    ),
  "service-fees": () =>
    import("../../../src/components/views/ServiceFeeLookupView").then(
      (m) => m.ServiceFeeLookupView,
    ),
  blog: () =>
    import("../../../src/components/views/BlogView").then((m) => m.BlogView),
  "rate-quote": () =>
    import("../../../src/components/views/RateQuoteView").then(
      (m) => m.RateQuoteView,
    ),
  cof: () =>
    import("../../../src/components/views/CofView").then((m) => m.CofView),
  "quiz-bank": () =>
    import("../../../src/components/views/QuizBankView").then(
      (m) => m.QuizBankView,
    ),
};
const id = new URLSearchParams(location.search).get("id");
if (!profile()?.allowed.includes(id) || !Object.hasOwn(views, id))
  location.replace("/");
else {
  const view = lazy(async () => ({ default: await views[id]() }));
  const providers = [
    ThemeProvider,
    LanguageProvider,
    DateFormatProvider,
    FormatSettingsProvider,
    FontSettingsProvider,
    ConfirmProvider,
  ];
  const full = ["dispatches", "storage"].includes(id);
  createRoot(document.getElementById("root")).render(
    <ErrorBoundary title="Lỗi khi tải giao diện tác vụ">
      <MemoryRouter>
        <ProviderComposer providers={providers}>
          <main
            className={
              full ? "workspace-full" : "px-3 sm:px-6 2xl:px-8 py-3.5 sm:py-5"
            }
          >
            <Suspense fallback={<p>Đang tải…</p>}>
              {React.createElement(view)}
            </Suspense>
          </main>
        </ProviderComposer>
      </MemoryRouter>
    </ErrorBoundary>,
  );
}
