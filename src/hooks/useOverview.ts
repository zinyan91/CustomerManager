import type {DocsState} from './useDocsWorkspace';
import { drawTitle, drawParty, drawPart } from '../lib/disbursement/forms';
import { formTitle, proposalParts } from '../lib/appraisal/reportParts';
import { sections } from '../lib/disbursement/draft';

export function useOverview(c:DocsState) {
  const { gn } = c;
  const groups = [c.lease, c.repair, c.card, c.vhtt];
  const completed = new Set(c.completed.rows.map(row=>row.source_key));
  const rows = [
    ...c.rows.map((row) => ({
      key: 'proposal:'+row.id+':'+row.saved,
      pdf: async()=> (await import('../lib/completionPdf')).proposalPdf(row),
      name: row.name,
      cif: row.cif,
      label: formTitle(row.form ?? 'BM11'),
      part: proposalParts(row).tabs[proposalParts(row).index].title,
      saved: row.saved,
      view: () => c.navigate('view', row),
      edit: () => c.navigate('edit', row),
      remove: () => c.remove(row),
    })),
    ...groups.flatMap(group => group.rows.map(row => ({
      key: group.kind+':'+row.id+':'+row.revision,
      pdf: async()=> (await import('../lib/completionPdf')).dossierPdf(group.kind,row),
      name: group.party(row).name || 'Khách hàng mới',
      cif: group.party(row).cif,
      label: group.title(row),
      part: group.parts[row.part],
      saved: row.saved,
      view: () => group.open(row, true),
      edit: () => group.open(row),
      remove: () => group.remove(row),
    }))),
    ...gn.rows.map((row) => ({
      key: 'draw:'+row.id+':'+row.revision,
      pdf: async()=> (await import('../lib/completionPdf')).disbursementPdf(row.payload),
      name: drawParty(row.payload).name || 'Khách hàng mới',
      cif: drawParty(row.payload).cif,
      label: drawTitle(row.payload),
      part: sections[drawPart(row.payload)],
      saved: Date.parse(row.updated_at),
      view: () => gn.open(row, true),
      edit: () => gn.open(row),
      remove: () => gn.remove(row),
    })),
  ]
    .filter(row=>!completed.has(row.key))
    .sort((a, b) => b.saved - a.saved);
  const loading = c.completed.loading || c.legacy.loadingCustomers || gn.loading || groups.some(group => group.loading);
  return {gn,groups,rows,loading};
}
