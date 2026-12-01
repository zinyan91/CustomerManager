export type FeeAppendixId =
  | 'overview'
  | 'pl01'
  | 'pl02'
  | 'pl03'
  | 'pl04'
  | 'pl05'
  | 'pl06'
  | 'pl07'
  | 'pl08'
  | 'pl09';

export interface FeeRow {
  stt?: string;
  item: string;
  customerFee: string;
  staffFee?: string;
  note?: string;
}

export interface FeeSection {
  id: string;
  appendix: FeeAppendixId;
  title: string;
  subtitle?: string;
  columns: { itemLabel: string; customerLabel: string; staffLabel?: string };
  rows: readonly FeeRow[];
  notes?: readonly string[];
}

export interface BeautifulAccountRow {
  length: string;
  freeDigits: string;
  thanTaiLocPhat: string;
  same6789: string;
  sameOthers: string;
  sanh: string;
  lap: string;
  tienLuiDoi: string;
  soiGuong: string;
  tamHoaThanTaiLocPhat: string;
  tamHoaKhac: string;
  honHop: string;
  ngaySinh: string;
  khac: string;
}

export interface CardFeeMatrix {
  id: string;
  title: string;
  vatNote: string;
  cardNames: readonly string[];
  rows: readonly {
    stt: string;
    label: string;
    values: readonly string[];
  }[];
  notes?: readonly string[];
}

export interface ChargeCodeRow {
  group: string;
  stt: string;
  name: string;
  chargeCode: string;
  accountPseudonym: string;
}
