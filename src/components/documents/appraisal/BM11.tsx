import type {Customer} from '../../../types';
import {BM11Business} from './BM11Business';
import {BM11BankSection} from './BM11BankSection';
import {BM11CreditNeed} from './BM11CreditNeed';
import {BM11CoBorrowers} from './BM11CoBorrowers';
import {BM11Banks} from './BM11Banks';
import {FinancialTable,FundUseTable} from './BM11Tables';
import { BM11Applicant } from './BM11Applicant';
import {BM11Assets} from './BM11Assets';
import type { FormProps } from './InputGroup';
import { Submission } from './Submission';
import { EvidenceList } from './EvidenceList';

export function BM11(props:FormProps & {customer?:Customer}) {
  return <>
    <Submission {...props} id="BM11"/>
    <BM11Applicant {...props}/>
    <FinancialTable {...props}/>
    <BM11CoBorrowers {...props}/>
    <BM11Banks {...props}/>
    <BM11CreditNeed {...props}/>
    <FundUseTable {...props}/>
    <BM11Business {...props}/>
    {props.fields.some(f=>f.section===9) && <BM11Assets {...props}/>}
    <BM11BankSection {...props}/>
    <EvidenceList {...props}/>
  </>;
}


