import React, { forwardRef } from 'react';
import { controlClass } from './controlClass';

export interface FieldProps {
  label?: React.ReactNode;
  htmlFor?: string;
  error?: React.ReactNode;
  hint?: React.ReactNode;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}

export const Field: React.FC<FieldProps> = ({
  label,
  htmlFor,
  error,
  hint,
  required = false,
  className = '',
  children,
}) => {
  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="block text-[length:var(--fs-label)] font-bold uppercase tracking-wider text-ink-muted select-none"
        >
          {label}
          {required && <span className="text-neg ml-1">*</span>}
        </label>
      )}

      {children}

      {error ? (
        <p className="text-[11px] font-semibold text-neg animate-in fade-in duration-150 flex items-center gap-1">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[11px] text-ink-faint font-normal">
          {hint}
        </p>
      ) : null}
    </div>
  );
};

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ hasError, className = '', ...rest }, ref) => {
    return (
      <input
        ref={ref}
        className={`${controlClass(hasError)} ${className}`}
        {...rest}
      />
    );
  }
);
Input.displayName = 'Input';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ hasError, className = '', children, ...rest }, ref) => {
    return (
      <select
        ref={ref}
        className={`${controlClass(hasError, 'py-[7px]')} cursor-pointer ${className}`}
        {...rest}
      >
        {children}
      </select>
    );
  }
);
Select.displayName = 'Select';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ hasError, className = '', ...rest }, ref) => {
    return (
      <textarea
        ref={ref}
        className={`${controlClass(hasError)} ${className}`}
        {...rest}
      />
    );
  }
);
Textarea.displayName = 'Textarea';
