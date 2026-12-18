import React, { useState, useMemo, useCallback } from 'react';
import { DateFormatContext, type DateFormat, type DateFormatContextType } from './DateFormatContext';

export const DateFormatProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [dateFormat, setDateFormatState] = useState<DateFormat>(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('app_date_format') : null;
    if (saved === 'mm/dd/yyyy' || saved === 'yyyy-mm-dd' || saved === 'dd/mm/yyyy') {
      return saved as DateFormat;
    }
    return 'dd/mm/yyyy';
  });

  const setDateFormat = useCallback((format: DateFormat) => {
    setDateFormatState(format);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('app_date_format', format);
    }
  }, []);

  const value = useMemo<DateFormatContextType>(() => ({
    dateFormat,
    setDateFormat,
  }), [dateFormat, setDateFormat]);

  return (
    <DateFormatContext.Provider value={value}>
      {children}
    </DateFormatContext.Provider>
  );
};
