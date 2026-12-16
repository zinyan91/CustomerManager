const integer = /^-?\d{1,30}$/;

export function isDeclarationAmount(key: string) {
  return (
    /^ct[A-I]\d*[ab]?$/.test(key) ||
    ['ctC2_soThuNhap', 'ctC7_thuNhap', 'thueTNDN_tamnop_sxkd', 'thueTNDN_tamnop_cnbds'].includes(key) ||
    /^(PLuc_03_1A_TNDN\/ct\d+|NghiaVuThue\/(?:CtE[125]\/(?:soKK|tieuMuc\d+)|tong\d+))$/.test(key) ||
    /^detail\/\d+\/(?:ct0[456]|ct7)$/.test(key) ||
    /^PL01(?:_1)?_KHBS\/.*\/(?:tongCong_(?:ct)?\d+|ct3|ct7|ct3b|ct3a_2|ct_[12])$/.test(key)
  );
}

export function validAmendment(v: Record<string, string>, html: string) {
  if (!/^[1-4]$/.test(v.detailCount) || !/^[1-9]\d*$/.test(v.soLan)) return false;
  for (const annex of ['PL01_KHBS', 'PL01_1_KHBS']) {
    const header = annex + '/Header/';
    if (
      v[annex + '/ma_DonViTien'] !== 'VND' ||
      v[header + 'soLan'] !== v.soLan ||
      v[header + 'mst'] !== v.mst ||
      v[header + 'maTKhai'] !== v.maTKhai ||
      v[header + 'KyKKhaiThue/kyKKhai'] !== v.kyKKhai
    )
      return false;
  }
  for (let i = 0; i < Number(v.detailCount); i++) {
    const prefix = 'detail/' + i + '/';
    if (
      !v[prefix + 'ct3_ma'] ||
      !v[prefix + 'ct3_ten'] ||
      ['ct04', 'ct05', 'ct06', 'ct7'].some((k) => !integer.test(v[prefix + k]))
    )
      return false;
  }
  for (const [, key] of html.matchAll(/\{\{([\w/]+)\}\}/g)) {
    if (key.startsWith('PL01') && isDeclarationAmount(key) && !integer.test(v[key])) return false;
  }
  return !Object.keys(v).some(
    (key) =>
      key.startsWith('PL01_KHBS/Muc_A/') &&
      key.includes('/ChiTiet/') &&
      !isDeclarationAmount(key) &&
      !!v[key],
  );
}

export function incomeValues(v: Record<string, string>, html: string) {
  if (
    v.kieuKy !== 'Y' ||
    !v.tenTKhai?.includes('03/TNDN') ||
    v.ctC7_thueSuat !== '20' ||
    !/^\d{1,3}(?:\.\d{1,2})?$/.test(v.ct05) ||
    !v.kyKKhaiTuNgay ||
    !v.kyKKhaiDenNgay
  )
    return;
  for (const [, key] of html.matchAll(/\{\{([\w/]+)\}\}/g)) {
    if (isDeclarationAmount(key) && !integer.test(v[key])) return;
  }
  for (const group of ['CtE1', 'CtE2', 'CtE5']) {
    const keys =
      group === 'CtE2'
        ? ['soKK', 'tieuMuc1053']
        : ['soKK', 'tieuMuc1052', 'tieuMuc1056', 'tieuMuc1057', 'tieuMuc1099'];
    if (keys.some((key) => !integer.test(v['NghiaVuThue/' + group + '/' + key]))) return;
  }
  const dates = 'từ ' + v.kyKKhaiTuNgay + ' đến ' + v.kyKKhaiDenNgay;
  return {
    initial: 'X',
    period: 'Năm ' + v.kyKKhai,
    range: v.kyKKhai + ' ' + dates,
    annexRange: '[01] Kỳ tính thuế:  Từ ' + v.kyKKhaiTuNgay + ' đến ' + v.kyKKhaiDenNgay,
    industry: 'Ngành nghề có tỷ lệ doanh thu cao nhất: ' + v.ct04_ten,
  };
}
