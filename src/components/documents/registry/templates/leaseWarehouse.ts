import { contractParties } from '../../../../lib/dossier';
import { Warehouse } from 'lucide-react';
import { buildLeaseWarehouseHtml } from '../../../../lib/documentHtml';
import type { DocTemplate, DossierCommon } from '../types';

export interface LeaseWarehouseSpecific {
  area: string;
  warehouseAddress: string;
  paymentDay: string;
  monthlyPrice: string;
  signPlace: string;
}

export const DEFAULT_LEASE_WAREHOUSE_SPECIFIC: LeaseWarehouseSpecific = {
  area: '65',
  warehouseAddress: '',
  paymentDay: '25',
  monthlyPrice: '',
  signPlace: 'TP.HCM',
};

export const leaseWarehouseTemplate: DocTemplate<LeaseWarehouseSpecific> = {
  id: 'lease_warehouse',
  label: 'HĐ Thuê Nhà Kho',
  icon: Warehouse,
  specificDefaults: DEFAULT_LEASE_WAREHOUSE_SPECIFIC,
  buildHtml: (common: DossierCommon, s: LeaseWarehouseSpecific) =>
    buildLeaseWarehouseHtml({
      ...contractParties(common),
      area: s.area,
      warehouseAddress: s.warehouseAddress,
      startDate: common.startDate,
      endDate: common.endDate,
      monthlyPrice: s.monthlyPrice,
      paymentDay: s.paymentDay,
      signPlace: s.signPlace,
      signDate: common.contractDate,
    }),
};
