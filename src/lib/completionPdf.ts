import type { Proposal } from './appraisal/proposal';
import type { Data } from './disbursement/draft';
import type { DossierKind, SyncedDossier } from './dossierStore';
import { TEMPLATE_BY_ID } from '../components/documents/registry/templates';
import { DOSSIERS } from '../components/documents/registry/dossiers';
import { drawPdf } from './disbursement/pdf';
import { documents } from './disbursement/output';
import { readTemplate } from './appraisal/readTemplate';
import { applicantFields, applicantOutput } from './appraisal/bm11Layout';
import { editableMap } from './appraisal/proposalParts';
import { soloFields, supportsPartner } from './appraisal/partner';
import { exportPdf } from './appraisal/exportForm';
import type { TemplateMap } from '../types/appraisal';

export async function proposalPdf(row: Proposal) {
  const id=row.form ?? 'BM11';
  const map:TemplateMap=JSON.parse(new TextDecoder().decode(await readTemplate(id,'json')));
  if (map.id!==id) throw Error('Sai mã biểu mẫu '+id);
  const solo=supportsPartner(id) && !row.values.partner;
  if (solo) map.fields=soloFields(id,map.fields);
  if (id==='BM11') map.fields=applicantFields(map.fields,solo);
  return exportPdf(new Uint8Array(),id==='BM11'?editableMap(map):map,id==='BM11'?applicantOutput(row.values):row.values);
}

export function disbursementPdf(data:Data) {
  return drawPdf(documents(data,data.selected,TEMPLATE_BY_ID));
}

export function dossierPdf(kind:DossierKind,row:SyncedDossier) {
  const ids = kind==='card' ? DOSSIERS.find(group=>group.id==='the_tin_dung')!.documents.map(doc=>doc.templateId)
    : kind==='repair' ? ['construction','payment_request_const',...(row.specific.commitment===false?[]:['cam_ket'])]
    : [row.template];
  return drawPdf(ids.map(id=>{
    const t=TEMPLATE_BY_ID[id];
    return {id,name:t.label,html:t.buildHtml(row.common,kind==='card'?t.specificDefaults:row.specific)};
  }));
}
