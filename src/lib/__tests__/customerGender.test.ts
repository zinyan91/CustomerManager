import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { expect, it } from 'vitest';
import { identityDraft, identityFields } from '../customerIdentity';
import { buyer } from '../disbursement/draft';
import { partyTitle } from '../dossier';
import { newProposal, manualProposal } from '../appraisal/proposal';
import { proposalCustomer } from '../appraisal/proposalCustomer';
import type { Customer } from '../../types';

const customer: Customer = {
  Id: 1, CifKh: '001', FullName: 'An', Gender: 'female', MaritalStatus: 'Đã kết hôn',
  SpouseName: 'Bình', SpouseGender: 'male',
};

it('giữ riêng giới tính của người vay và hôn phối trong CRM và BM11', () => {
  expect(identityFields(identityDraft(customer), '', '')).toMatchObject({ Gender: 'female', SpouseGender: 'male' });
  expect(newProposal('a', customer, []).values).toMatchObject({ '14.1': 'X', '15.0': 'X' });
  const draft = manualProposal('b', 'An', 'Bình', []);
  Object.assign(draft.values, { '14.1': 'X', '15.0': 'X' });
  expect(proposalCustomer(draft, '001', 'Đã kết hôn', '002')).toMatchObject({ Gender: 'female', SpouseGender: 'male' });
});

it('đổi khách không mang theo xưng hô cũ và không đoán theo tên', () => {
  const first = buyer(customer);
  expect(partyTitle(first)).toBe('Bà');
  const next = { ...first, ...buyer({ ...customer, FullName: 'Lê Thị An', Gender: null }) };
  expect(partyTitle(next)).toBe('Ông/Bà');
  expect(partyTitle({ ...next, gender: 'male' })).toBe('Ông');
  expect(identityFields(identityDraft(), '', '')).toMatchObject({ Gender: null, SpouseGender: null });
});

it('migration giữ nguyên khách cũ và cho phép để trống giới tính', async () => {
  const db = new PGlite();
  try {
    await db.exec('create table public."Customers" ("Id" int primary key); insert into public."Customers" values (1)');
    const sql = readFileSync('supabase/migrations/20261224170000_customer_gender.sql', 'utf8');
    await db.exec(sql);
    await db.exec(sql);
    expect((await db.query('select * from public."Customers"')).rows).toEqual([{ Id: 1, Gender: null, SpouseGender: null }]);
    await db.exec(`update public."Customers" set "Gender"='female', "SpouseGender"='male'`);
    await expect(db.exec(`update public."Customers" set "Gender"='invalid'`)).rejects.toThrow();
  } finally {
    await db.close();
  }
}, 20000);
