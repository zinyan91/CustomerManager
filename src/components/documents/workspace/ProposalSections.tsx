import {ProposalTabs} from './ProposalTabs';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import {proposalParts,reportFields} from '../../../lib/appraisal/reportParts';
import {BM06} from '../appraisal/BM06';
import {BM07} from '../appraisal/BM07';
import {BM08} from '../appraisal/BM08';
import {BM09} from '../appraisal/BM09';
import {PartnerPicker} from '../appraisal/AppraisalCustomers';
import type { Proposal } from '../../../lib/appraisal/proposal';
import type { DocsState } from '../../../hooks/useDocsWorkspace';
import { BM11 } from '../appraisal/BM11';
import type { FormField } from '../../../types/appraisal';
import { Button } from '../../ui/Button';

export function ProposalSections({c,row,fields}:{c:DocsState;row:Proposal;fields:FormField[]}) {
  const {tabs,index}=proposalParts(row);
  const Report=({BM06,BM07,BM08,BM09} as Record<string,typeof BM06>)[c.selected];
  const part=tabs[index].id;
  const select=(part:number)=>{
    c.selectPart(tabs[part].id);
    window.scrollTo(0,0);
  };
  return <>
    <ProposalTabs tabs={tabs} index={index} select={select}/>
    <section role="tabpanel" id="proposal-part" aria-labelledby={'part-'+(index)} className="proposal-body w-full min-w-0">
      <div className="proposal-sheet bg-panel space-y-5 [&_legend]:text-sm [&_legend]:normal-case [&_legend]:tracking-normal [&_label_span]:text-xs [&_input]:rounded-lg [&_input]:text-sm">
        {Report?<>
          {index===0 && <PartnerPicker id={c.selected} customers={c.legacy.customers} customerId={row.customerId} values={row.values} change={c.change}/>}
          <Report fields={reportFields(c.selected,fields,index)} values={row.values} change={c.change} focus={()=>{}}/>
        </>:<BM11 customer={c.customer} fields={fields.filter(f=>f.section===part)} values={row.values} change={c.change} focus={()=>{}}/>}
      </div>
      <div className="flex justify-between mt-4">
        <Button leftIcon={<ChevronLeft size={16}/>} variant="ghost" disabled={part===1} onClick={()=>select(index-1)}>Phần trước</Button>
        {index<tabs.length-1 && <Button rightIcon={<ChevronRight size={16}/>} onClick={()=>select(index+1)}>Phần tiếp theo</Button>}
      </div>
    </section>
  </>;
}
