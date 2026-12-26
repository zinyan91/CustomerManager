import React, { useState } from 'react';
import {
  formatAccountingInteger,
  parseAccountingInteger,
  sanitizeAccountingInput,
} from '../../lib/accountingNumber';

interface AccountingNumberInputProps {
  value: number;
  onChange: (value: number) => void;
  className?: string;
  placeholder?: string;
}

export const AccountingNumberInput: React.FC<AccountingNumberInputProps> = ({
  value,
  onChange,
  className,
  placeholder = '0',
}) => {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <input
      type="text"
      value={draft ?? formatAccountingInteger(value)}
      placeholder={placeholder}
      onChange={e => {
        const cleaned = sanitizeAccountingInput(e.target.value);
        setDraft(cleaned);
        onChange(parseAccountingInteger(cleaned));
      }}
      onBlur={() => setDraft(null)}
      className={className}
    />
  );
};
