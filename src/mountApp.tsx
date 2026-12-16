import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import type { ReactNode } from 'react';
import { ProviderComposer } from './components/ProviderComposer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { LanguageProvider } from './context/LanguageContext.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { UserScopeProvider } from './context/UserScopeContext.tsx';
import { ModulesProvider } from './context/ModulesContext.tsx';
import { DateFormatProvider } from './context/DateFormatContext.tsx';
import { FormatSettingsProvider } from './context/FormatSettingsContext.tsx';
import { FontSettingsProvider } from './context/FontSettingsContext.tsx';
import { ConfirmProvider } from './context/ConfirmContext.tsx';

const providers = [
  ThemeProvider,
  LanguageProvider,
  AuthProvider,
  ModulesProvider,
  UserScopeProvider,
  DateFormatProvider,
  FormatSettingsProvider,
  FontSettingsProvider,
  ConfirmProvider,
];

export function mountApp(app: ReactNode) {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary title="Ứng dụng gặp sự cố khởi chạy">
        <BrowserRouter>
          <ProviderComposer providers={providers}>
            {app}
          </ProviderComposer>
        </BrowserRouter>
      </ErrorBoundary>
    </StrictMode>,
  );
}
