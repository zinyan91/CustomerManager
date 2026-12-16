import { useId } from 'react';
import { useDocumentContracts } from '../../../hooks/useDocumentContracts';

interface Props {
  customerId?: number | null;
  value: string;
  className: string;
  onChange: (number: string) => void;
}

export function DocumentContractInput({ customerId, value, className, onChange }: Props) {
  const id = useId();
  const contracts = useDocumentContracts(customerId);
  return (
    <>
      <input className={className} list={id} aria-label="Hợp đồng tín dụng số"
        value={value} onChange={e => onChange(e.target.value)} />
      <datalist id={id}>
        {contracts?.numbers.map(number => <option key={number} value={number} />)}
      </datalist>
      {contracts?.error && <div role="alert" className="text-neg">{contracts.error}</div>}
    </>
  );
}
