import React, { useState, useEffect, useRef, memo, useCallback } from 'react';
import { Calendar } from 'lucide-react';
import { useDateFormat, type DateFormat } from '../context/DateFormatContext';
import { dateToDisplay, displayToIso, autoFormatDisplayDate } from '../lib/dateInputFormat';

export interface DateInputProps {
  value?: string | null;
  onChange?: (isoDate: string) => void;
  className?: string;
  placeholder?: string;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  id?: string;
  name?: string;
  format?: DateFormat;
  ariaLabel?: string;
}

export const DateInput = memo<DateInputProps>(({
  value,
  onChange,
  className = '',
  placeholder,
  disabled = false,
  readOnly = false,
  required = false,
  id,
  name,
  format: propFormat,
  ariaLabel,
}) => {
  const { dateFormat: globalFormat } = useDateFormat();
  const activeFormat = propFormat || globalFormat || 'dd/mm/yyyy';

  const activePlaceholder = placeholder || activeFormat;

  const [displayText, setDisplayText] = useState<string>(() => dateToDisplay(value, activeFormat));
  const hiddenDateRef = useRef<HTMLInputElement>(null);
  const isInternalChange = useRef(false);

  useEffect(() => {
    if (isInternalChange.current) {
      isInternalChange.current = false;
      return;
    }
    setDisplayText(dateToDisplay(value, activeFormat));
  }, [value, activeFormat]);

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    const formatted = autoFormatDisplayDate(rawVal, displayText, activeFormat);
    setDisplayText(formatted);

    const iso = displayToIso(formatted, activeFormat);
    if (iso !== null) {
      isInternalChange.current = true;
      onChange?.(iso);
    } else if (formatted.trim() === '') {
      isInternalChange.current = true;
      onChange?.('');
    }
  };

  const handleBlur = () => {
    if (displayText.trim() !== '') {
      const iso = displayToIso(displayText, activeFormat);
      if (iso) {
        setDisplayText(dateToDisplay(iso, activeFormat));
        if (iso !== value) {
          isInternalChange.current = true;
          onChange?.(iso);
        }
      } else {
        setDisplayText(dateToDisplay(value, activeFormat));
      }
    } else {
      if (value) {
        isInternalChange.current = true;
        onChange?.('');
      }
    }
  };

  const handleCalendarClick = useCallback(() => {
    if (disabled || readOnly) return;
    if (hiddenDateRef.current) {
      if (typeof hiddenDateRef.current.showPicker === 'function') {
        try {
          hiddenDateRef.current.showPicker();
        } catch {
          hiddenDateRef.current.focus();
        }
      } else {
        hiddenDateRef.current.focus();
      }
    }
  }, [disabled, readOnly]);

  const handleNativePickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newIso = e.target.value;
    setDisplayText(dateToDisplay(newIso, activeFormat));
    isInternalChange.current = true;
    onChange?.(newIso);
  };

  return (
    <div className="relative inline-flex items-center w-full">
      <input
        type="text"
        id={id}
        name={name}
        aria-label={ariaLabel}
        value={displayText}
        onChange={handleTextChange}
        onBlur={handleBlur}
        placeholder={activePlaceholder}
        disabled={disabled}
        readOnly={readOnly}
        required={required}
        className={`${className} ${!readOnly && !disabled ? 'pr-9' : ''}`}
      />
      {!readOnly && !disabled && (
        <button
          type="button"
          onClick={handleCalendarClick}
          tabIndex={-1}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-faint hover:text-accent focus:outline-none p-0.5 rounded transition-colors"
          title="Chọn ngày"
        >
          <Calendar className="w-4 h-4" />
        </button>
      )}
      <input
        ref={hiddenDateRef}
        type="date"
        value={value || ''}
        onChange={handleNativePickerChange}
        tabIndex={-1}
        className="sr-only absolute w-0 h-0 opacity-0 pointer-events-none"
      />
    </div>
  );
});

DateInput.displayName = 'DateInput';
