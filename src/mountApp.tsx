import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import type { ReactNode } from 'react';
import { ProviderComposer } from './components/ProviderComposer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ThemeProvider } from './context/ThemeProvider';
import { LanguageProvider } from './context/LanguageProvider';
import { AuthProvider } from './context/AuthProvider';
import { UserScopeProvider } from './context/UserScopeProvider';
import { ModulesProvider } from './context/ModulesProvider';
import { DateFormatProvider } from './context/DateFormatProvider';
import { FormatSettingsProvider } from './context/FormatSettingsProvider';
import { FontSettingsProvider } from './context/FontSettingsProvider';
import { ConfirmProvider } from './context/ConfirmProvider';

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
