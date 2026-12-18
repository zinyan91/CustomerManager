import { createContext, useContext } from 'react';

import type { DateFormat } from '../lib/dateInputFormat';
export type { DateFormat };

export interface DateFormatContextType {
  dateFormat: DateFormat;
  setDateFormat: (format: DateFormat) => void;
}

export const DateFormatContext = createContext<DateFormatContextType | undefined>(undefined);

export const useDateFormat = () => {
  const context = useContext(DateFormatContext);
  if (!context) {
    return {
      dateFormat: 'dd/mm/yyyy' as DateFormat,
      setDateFormat: () => {},
    };
  }
  return context;
};
