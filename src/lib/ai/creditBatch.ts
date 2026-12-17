import type { Customer } from '../../types';
import type { CreditExtraction, ExtractedCustomer } from './creditExtract';
import { foldSearch } from '../textFold';

export function customersNamed(customers: Customer[], name: string) {
  const normalized = foldSearch(name);
  if (!normalized.includes(' ')) return [];
  return customers.filter(c => c.CifKh?.trim() && foldSearch(c.FullName) === normalized);
}

export function identityCandidates(rows: Customer[], person: ExtractedCustomer) {
  const candidates = customersNamed(rows, person.fullName).filter(row =>
    (!row.NationalId?.trim() || row.NationalId.replace(/\s/g, '') === person.nationalId) &&
    (!row.BirthDate || !person.birthDate || row.BirthDate.slice(0, 10) === person.birthDate) &&
    (!row.SpouseNationalId || !person.spouseNationalId || row.SpouseNationalId.replace(/\s/g, '') === person.spouseNationalId) &&
    (!row.SpouseName || !person.spouseName || foldSearch(row.SpouseName) === foldSearch(person.spouseName)));
  const confirmed = candidates.filter(row =>
    (person.spouseNationalId && row.SpouseNationalId === person.spouseNationalId) ||
    (person.birthDate && row.BirthDate?.slice(0, 10) === person.birthDate));
  return confirmed.length ? confirmed : candidates;
}

type Person = { name: string; nationalId: string; cif: string };

function unique(values: string[]) {
  const distinct = new Set(values.filter(Boolean));
  return distinct.size === 1 ? [...distinct][0] : '';
}

function resolvePerson(person: Person, people: Person[]) {
  const { name, nationalId, cif } = person;
  if (nationalId && cif) return person;
  const normalized = foldSearch(name);
  const matches = people.filter(p => {
    if (cif) return p.cif === cif && (!normalized || !p.name || foldSearch(p.name) === normalized);
    if (nationalId) return p.nationalId === nationalId && (!normalized || !p.name || foldSearch(p.name) === normalized);
    return normalized.includes(' ') && foldSearch(p.name) === normalized;
  });
  const ids = matches.map(p => p.nationalId).filter(id => /^\d{12}$/.test(id));
  const sharedCif = unique(matches.map(p => p.cif));
  if (!nationalId && !cif && new Set(ids).size > 1 && matches.some(p => !p.cif)) return person;
  if (!cif && new Set(matches.map(p => p.cif).filter(Boolean)).size > 1) return person;
  return { name, cif: cif || sharedCif, nationalId: nationalId || unique(ids) };
}

export function linkCreditBatch(files: CreditExtraction[]): CreditExtraction[] {
  const people = files.flatMap(({ customer: c, documentType, contract }) => {
    if (contract) return contract.borrowers;
    if (documentType !== 'identity' && documentType !== 'proposal') return [];
    return [
      { name: c.fullName, nationalId: c.nationalId, cif: c.cif },
      { name: c.spouseName, nationalId: c.spouseNationalId, cif: '' },
    ];
  });
  return files.map(file => {
    if (file.contract) {
      const borrowers = file.contract.borrowers.map(b => resolvePerson(b, people));
      return { ...file, contract: { ...file.contract, borrowers } };
    }
    const c = file.customer;
    if (file.documentType !== 'valuation' && !((file.documentType === 'identity' || file.documentType === 'proposal') && (c.nationalId || c.cif))) return file;
    const { nationalId, cif } = resolvePerson({ name: c.fullName, nationalId: c.nationalId, cif: c.cif }, people);
    return { ...file, customer: { ...c, nationalId, cif } };
  });
}
