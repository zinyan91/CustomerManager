import type { Customer } from '../../types';
import { belongsToCredit } from '../creditCustomers';
import { filterActiveCustomers } from '../customerStatus';
import { fetchCustomerClassificationAPI } from './customerClassificationApi';

export async function creditCustomerOptions(customers: Customer[]) {
  const active = filterActiveCustomers(customers);
  const groups = await fetchCustomerClassificationAPI(active.map(customer => customer.Id));
  return active.filter(customer => belongsToCredit(groups.get(customer.Id)));
}
