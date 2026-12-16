import { lazy } from 'react';
import type { PageId } from '../lib/applications';

export const applicationViews: Partial<Record<PageId, React.ComponentType>> =
  import.meta.env.MODE === 'office' ? {
  dispatches: lazy(() => import('./views/DispatchManagementView').then(m => ({ default: m.DispatchManagementView }))),
  storage: lazy(() => import('./views/StorageManagementView').then(m => ({ default: m.StorageManagementView }))),
  blog: lazy(() => import('./views/BlogView').then(m => ({ default: m.BlogView }))),
} : import.meta.env.MODE === 'docs' ? {
  templates: lazy(() => import('./views/DocumentTemplateView').then(m => ({ default: m.DocumentTemplateView }))),
} : {
  mdsdv: lazy(() => import('./views/MdsdvLookupView').then(m => ({ default: m.MdsdvLookupView }))),
  'card-policies': lazy(() => import('./views/CardPolicyLookupView').then(m => ({ default: m.CardPolicyLookupView }))),
  'service-fees': lazy(() => import('./views/ServiceFeeLookupView').then(m => ({ default: m.ServiceFeeLookupView }))),
  'rate-quote': lazy(() => import('./views/RateQuoteView').then(m => ({ default: m.RateQuoteView }))),
  cof: lazy(() => import('./views/CofView').then(m => ({ default: m.CofView }))),
  'quiz-bank': lazy(() => import('./views/QuizBankView').then(m => ({ default: m.QuizBankView }))),
};
