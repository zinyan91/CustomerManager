import React, { createContext, useContext } from 'react';

export interface ConfirmOptions {
  title?: React.ReactNode;
  message: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  tone?: 'danger' | 'primary';
}

export type ConfirmFunction = (options: ConfirmOptions | string) => Promise<boolean>;

export const ConfirmContext = createContext<ConfirmFunction | null>(null);

export const useConfirm = (): ConfirmFunction => {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    // Fallback nếu gọi ngoài Provider (giúp test hoặc standalone an toàn)
    return async (opts) => {
      const msg = typeof opts === 'string' ? opts : opts.message;
      return window.confirm(typeof msg === 'string' ? msg : 'Xác nhận?');
    };
  }
  return ctx;
};
