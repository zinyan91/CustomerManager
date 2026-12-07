import type { ArchiveCustomerResult as Result } from '../../lib/ai/archiveCustomer';

const unresolved = {
  missing: 'Chưa đọc được thông tin khách hàng trong tệp.',
  ambiguous: 'Có nhiều khách hàng phù hợp hoặc được nêu trong tệp. Chưa xác định được một hồ sơ duy nhất.',
  conflict: 'Tên hoặc mã định danh trong tệp không khớp với hồ sơ tìm được.',
  unmatched: 'Không tìm thấy hồ sơ khớp trong phạm vi tài khoản hiện tại.',
};

function CustomerMatch({ result }: { result: Result }) {
  if (result.kind === 'found') {
    return (
      <>
        {result.by === 'họ tên' ? 'Khách hàng gợi ý' : 'Khách hàng khớp'} <strong>{result.name}</strong>
        {result.cif && ` · CIF ${result.cif}`} · đối chiếu theo {result.by}
      </>
    );
  }
  return <>{result.documentName && <strong>{result.documentName}. </strong>}{unresolved[result.kind]}</>;
}

export function ArchiveCustomerResult({ result }: { result: Result }) {
  return (
    <>
      <CustomerMatch result={result} />
      {result.newAddresses?.map(address => <p key={address} className="mt-1">Địa chỉ mới <strong>{address}</strong></p>)}
    </>
  );
}
