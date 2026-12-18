import React from 'react';
import type { ToastKind, ToastMessage } from '../components/Toast';

export function useToast() {
  const [toast, setToast] = React.useState<ToastMessage | null>(null);
  const show = React.useCallback((type: ToastKind, message: string) => {
    setToast({ type, message });
  }, []);
  const dismiss = React.useCallback(() => setToast(null), []);
  return { toast, show, dismiss };
}
