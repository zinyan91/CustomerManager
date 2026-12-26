import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  fetchDisbursementPayeesDb,
  upsertDisbursementPayeeDb,
  deleteDisbursementPayeeDb,
  type DisbursementPayee,
} from '../disbursementDb';
import { scopedCacheKey, setActiveCacheUserId } from '../localCacheScope';

const dbState = vi.hoisted(() => ({
  shouldFail: true,
  rows: [] as Record<string, unknown>[],
  deletedRows: [{ Id: 'payee_sync' }] as Record<string, unknown>[],
}));

vi.mock('../supabase', () => {
  const dbError = { message: 'CSDL khong kha dung trong moi truong test' };
  const makeFrom = () => {
    let op: 'select' | 'delete' = 'select';
    const chain: any = {
      select: () => {
        if (op === 'delete') {
          return Promise.resolve(
            dbState.shouldFail
              ? { data: null, error: dbError }
              : { data: dbState.deletedRows, error: null },
          );
        }
        return chain;
      },
      order: () => chain,
      range: () => Promise.resolve(
        dbState.shouldFail
          ? { data: null, error: dbError }
          : { data: dbState.rows, error: null },
      ),
      delete: () => {
        op = 'delete';
        return chain;
      },
      eq: () => chain,
      upsert: () => Promise.resolve(
        dbState.shouldFail
          ? { data: null, error: dbError }
          : { data: null, error: null },
      ),
    };
    return chain;
  };
  return {
    supabase: {
      from: () => makeFrom(),
    },
  };
});

describe('disbursementDb store and offline fallback', () => {
  const store: Record<string, string> = {};

  beforeEach(() => {
    for (const k in store) delete store[k];
    dbState.shouldFail = true;
    dbState.rows = [];
    dbState.deletedRows = [{ Id: 'payee_sync' }];
    setActiveCacheUserId(null);
    globalThis.localStorage = {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => { store[k] = String(v); },
      removeItem: (k: string) => { delete store[k]; },
      clear: () => { for (const k in store) delete store[k]; },
      get length() { return Object.keys(store).length; },
      key: (i: number) => Object.keys(store)[i] ?? null,
    };
  });

  afterEach(() => {
    setActiveCacheUserId(null);
    vi.restoreAllMocks();
  });

  it('saves and retrieves payees through fallback storage when DB is offline', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const newPayee: DisbursementPayee = {
      Id: '',
      FullName: 'NGUYỄN VĂN AN',
      NationalId: '079090123456',
      IdCardIssueDate: '2023-05-15',
      IdCardIssuePlace: 'CCS QLHC về TTXH',
      AccountNumber: '19033481284',
      BankName: 'Techcombank',
      BankBranch: 'Chi nhánh Sài Gòn',
    };

    const { payee: saved } = await upsertDisbursementPayeeDb(newPayee);
    expect(saved.Id).toBeTruthy();
    expect(saved.FullName).toBe('NGUYỄN VĂN AN');

    const list = await fetchDisbursementPayeesDb();
    expect(list.length).toBe(1);
    expect(list[0].FullName).toBe('NGUYỄN VĂN AN');
    expect(list[0].AccountNumber).toBe('19033481284');
    expect(list[0].BankName).toBe('Techcombank');
  });

  it('updates existing payee', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const initial: DisbursementPayee = {
      Id: 'payee_1',
      FullName: 'TRẦN THỊ MAI',
      NationalId: '080123456789',
      AccountNumber: '0123456789',
      BankName: 'Vietcombank',
    };

    await upsertDisbursementPayeeDb(initial);

    const { payee: updated } = await upsertDisbursementPayeeDb({
      ...initial,
      BankBranch: 'Chi nhánh Bến Thành',
    });

    expect(updated.BankBranch).toBe('Chi nhánh Bến Thành');

    const list = await fetchDisbursementPayeesDb();
    expect(list.length).toBe(1);
    expect(list[0].BankBranch).toBe('Chi nhánh Bến Thành');
  });

  it('deletes payee by id', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const p1: DisbursementPayee = {
      Id: 'payee_del_1',
      FullName: 'LÊ VĂN TÁM',
      NationalId: '079111222333',
      AccountNumber: '99887766',
      BankName: 'ACB',
    };

    await upsertDisbursementPayeeDb(p1);
    let list = await fetchDisbursementPayeesDb();
    expect(list.length).toBe(1);

    await deleteDisbursementPayeeDb('payee_del_1');
    list = await fetchDisbursementPayeesDb();
    expect(list.length).toBe(0);
  });

  it('returns payees sorted alphabetically A-Z by FullName in Vietnamese', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await upsertDisbursementPayeeDb({ Id: '1', FullName: 'VŨ THỊ YẾN', NationalId: '1', AccountNumber: '1', BankName: 'A' });
    await upsertDisbursementPayeeDb({ Id: '2', FullName: 'AN VĂN HÙNG', NationalId: '2', AccountNumber: '2', BankName: 'B' });
    await upsertDisbursementPayeeDb({ Id: '3', FullName: 'ĐẶNG VĂN LÂM', NationalId: '3', AccountNumber: '3', BankName: 'C' });

    const list = await fetchDisbursementPayeesDb();
    expect(list.map(p => p.FullName)).toEqual(['AN VĂN HÙNG', 'ĐẶNG VĂN LÂM', 'VŨ THỊ YẾN']);
  });

  it('handles multiple bank accounts and backward compatibility with single AccountNumber', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const multiAccountPayee: DisbursementPayee = {
      Id: 'payee_multi',
      FullName: 'LÊ VĂN LONG',
      NationalId: '079999888777',
      BankAccounts: [
        { accountNumber: '111111', bankName: 'Vietcombank', bankBranch: 'CN 1' },
        { accountNumber: '222222', bankName: 'BIDV', bankBranch: 'CN 2' },
      ],
    };

    const { payee: saved } = await upsertDisbursementPayeeDb(multiAccountPayee);
    expect(saved.AccountNumber).toBe('111111');
    expect(saved.BankName).toBe('Vietcombank');
    expect(saved.BankAccounts?.length).toBe(2);

    const list = await fetchDisbursementPayeesDb();
    const found = list.find((p) => p.Id === 'payee_multi');
    expect(found).toBeDefined();
    expect(found?.BankAccounts?.length).toBe(2);
    expect(found?.BankAccounts?.[1].accountNumber).toBe('222222');
  });
});

describe('disbursementDb bao loi thay vi nuot loi', () => {
  const store: Record<string, string> = {};

  beforeEach(() => {
    for (const k in store) delete store[k];
    setActiveCacheUserId(null);
    globalThis.localStorage = {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => { store[k] = String(v); },
      removeItem: (k: string) => { delete store[k]; },
      clear: () => { for (const k in store) delete store[k]; },
      get length() { return Object.keys(store).length; },
      key: (i: number) => Object.keys(store)[i] ?? null,
    };
    dbState.shouldFail = true;
    dbState.rows = [];
    dbState.deletedRows = [{ Id: 'payee_sync' }];
  });

  afterEach(() => {
    dbState.shouldFail = true;
    setActiveCacheUserId(null);
    vi.restoreAllMocks();
  });

  const mau: DisbursementPayee = {
    Id: 'payee_sync',
    FullName: 'PHẠM VĂN SƠN',
    NationalId: '079555444333',
    AccountNumber: '55554444',
    BankName: 'MB Bank',
  };

  it('luu: bao syncedToServer=false va ghi console.error khi CSDL loi, nhung van giu duoc du lieu local', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await upsertDisbursementPayeeDb(mau);

    expect(res.syncedToServer).toBe(false);
    expect(spy).toHaveBeenCalled();

    const list = await fetchDisbursementPayeesDb();
    expect(list.length).toBe(1);
    expect(list[0].FullName).toBe('PHẠM VĂN SƠN');
  });

  it('luu: bao syncedToServer=true khi CSDL ghi thanh cong', async () => {
    dbState.shouldFail = false;

    const res = await upsertDisbursementPayeeDb(mau);

    expect(res.syncedToServer).toBe(true);
    expect(res.payee.FullName).toBe('PHẠM VĂN SƠN');
  });

  it('xoa: bao syncedToServer=false va ghi console.error khi CSDL loi, nhung van xoa khoi local', async () => {
    await upsertDisbursementPayeeDb(mau);
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await deleteDisbursementPayeeDb('payee_sync');

    expect(res.syncedToServer).toBe(false);
    expect(spy).toHaveBeenCalled();

    const list = await fetchDisbursementPayeesDb();
    expect(list.length).toBe(0);
  });

  it('xoa: bao syncedToServer=true khi CSDL xoa thanh cong', async () => {
    await upsertDisbursementPayeeDb(mau);
    dbState.shouldFail = false;
    dbState.deletedRows = [{ Id: 'payee_sync' }];

    const res = await deleteDisbursementPayeeDb('payee_sync');

    expect(res.syncedToServer).toBe(true);
  });

  it('xoa: phat hien RLS chan 0 dong (syncedToServer=false) va giu nguyen cache local', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    await upsertDisbursementPayeeDb(mau);
    dbState.shouldFail = false;
    dbState.deletedRows = [];

    const res = await deleteDisbursementPayeeDb('payee_sync');

    expect(res.syncedToServer).toBe(false);
    expect(res.error).toBeTruthy();
    expect(spy).toHaveBeenCalled();
    expect(JSON.parse(store['customer_manager_disbursement_payees_db'])).toHaveLength(1);
  });

  it('doc: DB tra thanh cong [] khong lam song lai cache cu', async () => {
    setActiveCacheUserId('user-a');
    store[scopedCacheKey('customer_manager_disbursement_payees_db')] = JSON.stringify([mau]);
    dbState.shouldFail = false;
    dbState.rows = [];

    const list = await fetchDisbursementPayeesDb();

    expect(list).toEqual([]);
    expect(JSON.parse(store[scopedCacheKey('customer_manager_disbursement_payees_db')])).toEqual([]);
  });

  it('doc: ghi console.error khi CSDL loi thay vi im lang', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    await fetchDisbursementPayeesDb();

    expect(spy).toHaveBeenCalled();
  });
});
