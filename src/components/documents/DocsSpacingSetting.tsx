import {parseSpacing,spacingFields,spacingInput} from '../../lib/docsSpacing';
import {readSpacing,setSpacing} from '../../lib/docsSpacingStore';
import {useSpacingSnapshot} from '../../hooks/useSpacingSnapshot';

export function DocsSpacingSetting(){
  const spacing=parseSpacing(useSpacingSnapshot());
  return <div className="grid grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))] gap-3">
    {spacingFields.map(field=>{
      const {key,label,min,max}=field;
      const value=String(spacing[key]??'').replace('.',',');
      return <label key={key} className="text-xs font-semibold text-ink">
        {label}
        <input key={value} type="text" inputMode="decimal" defaultValue={value} placeholder="Theo mẫu"
          className="mt-2 block w-full rounded-xl border border-line bg-surface px-3 py-2"
          onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}
          onInput={e=>e.currentTarget.setCustomValidity('')}
          onBlur={e=>{
            const input=e.currentTarget;
            const next=spacingInput(input.value,field);
            if(next===null){
              input.setCustomValidity('Nhập giá trị từ '+min.toLocaleString('vi-VN')+' đến '+max+'.');
              input.reportValidity();
              return;
            }
            input.value=String(next??'').replace('.',',');
            if(next!==spacing[key])setSpacing({...readSpacing(),[key]:next});
          }}/>
      </label>;
    })}
  </div>;
}
