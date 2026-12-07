import { useMemo } from 'react';
import type { CardContract, Customer } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useUserScope } from '../../context/UserScopeContext';
import { useCardDirectory } from '../../hooks/useCardDirectory';
import { normalizeCif } from '../../lib/loanTracking/management';
import { combineCardPortfolio } from '../../lib/cardReport';
import { Input } from '../ui/Field';
import { CardReportTable } from './CardReportTable';

interface Props {
  customer: Customer | null;
  customers: Customer[];
  contracts: CardContract[];
  reloadCustomers: () => Promise<void>;
  onSelectCustomer: (id: number) => void;
  onEditContract: (contract: CardContract) => void;
  onDeleteContract: (contract: CardContract) => void;
}

export function CardDirectoryPanel({ customer, customers, contracts, reloadCustomers, onSelectCustomer, onEditContract, onDeleteContract }: Props) {
  const { can } = useAuth();
  const { ownerScope } = useUserScope();
  const directory = useCardDirectory(customer?.Id ?? null, reloadCustomers);
  const { imported, globalContracts } = directory;
  const rows = useMemo(() => {
    const allowedCifs = new Set(customers.map(c => normalizeCif(c.CifKh)));
    const visible = imported.filter(card => customer
      ? card.Cif === normalizeCif(customer.CifKh)
      : ownerScope.kind === 'all' || allowedCifs.has(card.Cif));
    return combineCardPortfolio(customers, customer ? contracts.filter(contract => contract.CustomerId === customer.Id) : globalContracts, visible);
  }, [customer, customers, contracts, imported, globalContracts, ownerScope.kind]);

  return <section aria-label="Danh sách hợp đồng và thẻ" className="space-y-3">
    {can('report.editAll') && <label className="grid w-full max-w-sm gap-1 text-xs font-medium">
      <span>Nạp báo cáo thẻ</span>
      <Input type="file" accept=".xlsx,.xls,.csv" disabled={directory.saving} onChange={event => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file) void directory.upload(file);
      }} />
    </label>}
    {directory.saving && <p role="status" className="text-xs text-ink-muted">Đang nhập báo cáo thẻ…</p>}
    {directory.message && <p role="status" className="text-xs text-pos">{directory.message}</p>}
    {directory.error && <p role="alert" className="text-xs text-neg">{directory.error}</p>}
    {directory.loading && !rows.length ? <p role="status" className="text-xs text-ink-muted">Đang tải danh sách thẻ…</p> :
      <CardReportTable rows={rows} onSelectCustomer={onSelectCustomer} selectedCustomerId={customer?.Id ?? null}
        onEditContract={can('customer.edit') ? onEditContract : undefined}
        onDeleteContract={can('customer.edit') ? onDeleteContract : undefined}
        onSaveNumber={can('customer.edit') ? directory.saveNumber : undefined} />}
  </section>;
}
