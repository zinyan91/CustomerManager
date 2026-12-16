import { collateralAssetTypeGroups as groups } from '../../lib/collateralAssetOptions';

export function CollateralAssetTypeOptions({ currentValue }: { currentValue: string }) {
  const known = groups.some(group => group.options.some(option => option.value === currentValue));

  return (
    <>
      {!currentValue && <option value="">Chọn loại tài sản</option>}
      {currentValue && !known && <option value={currentValue}>{currentValue}</option>}
      {groups.map(group => (
        <optgroup key={group.label} label={group.label}>
          {group.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </optgroup>
      ))}
    </>
  );
}
