import type { Customer } from '../types';

export function identityDraft(c?: Customer) {
  return {
    gender: c?.Gender ?? null,
    spouseGender: c?.SpouseGender ?? null,
    birth: c?.BirthDate?.slice(0, 10) ?? '',
    spouseBirth: c?.SpouseBirthDate?.slice(0, 10) ?? '',
    issued: c?.SpouseIdCardIssueDate?.slice(0, 10) ?? '',
    place: c?.SpouseIdCardIssuePlace ?? '',
    temporary: c?.TemporaryAddress ?? '',
    same: !!c?.Address && c.Address === c.TemporaryAddress,
    spouseTemporary: c?.SpouseTemporaryAddress ?? '',
    spouseSame: !!c?.KhlqAddress && c.KhlqAddress === c.SpouseTemporaryAddress,
  };
}

export type IdentityDraft = ReturnType<typeof identityDraft>;

export function identityFields(d: IdentityDraft, address: string, spouseAddress: string) {
  return {
    Gender: d.gender,
    SpouseGender: d.spouseGender,
    BirthDate: d.birth || null,
    SpouseBirthDate: d.spouseBirth || null,
    SpouseIdCardIssueDate: d.issued || null,
    SpouseIdCardIssuePlace: d.place.trim() || null,
    TemporaryAddress: (d.same ? address : d.temporary).trim() || null,
    SpouseTemporaryAddress: (d.spouseSame ? spouseAddress : d.spouseTemporary).trim() || null,
  };
}
