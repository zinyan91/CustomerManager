import { describe, expect, it } from 'vitest';
import { NAV_ITEMS } from '../navigation';
import { HUB_TASKS } from '../hubTasks';
import { MODULE_IDS, canOpenPath } from '../modules';
import {
  sidebarWorkspaceSections, visibleWorkspaceSections, workspaceItemOfPath, workspaceItemPath, workspaceSectionOfPath,
  legacyHubDestination,
} from '../workspaceNavigation';

describe('workspace navigation', () => {
  it('keeps forecast separate from dashboard and removes reports', () => {
    const sections = visibleWorkspaceSections(['credit'], false);
    expect(sections.find(s => s.id === 'overview')?.items.map(i => i.id)).toEqual(['dashboard']);
    expect(workspaceSectionOfPath('/kpi-forecast')).toBe('forecast');
    for (const path of ['/team-kpi', '/loan-progress', '/hub/reports', '/tools/reports']) {
      expect(workspaceSectionOfPath(path)).toBeUndefined();
    }
    expect(canOpenPath(['dispatch'], '/kpi-forecast')).toBe(false);
    expect(canOpenPath(['dispatch'], '/kpi-dot')).toBe(false);
  });
  it('covers existing navigation and Hub tasks exactly once without changing their URLs', () => {
    const items = visibleWorkspaceSections(MODULE_IDS, true, false).flatMap(section => section.items);
    expect(new Set(items.map(item => item.id)).size).toBe(items.length);
    for (const source of [...NAV_ITEMS, ...HUB_TASKS]) {
      if (source.id === 'reports') continue;
      expect(items.find(item => item.id === source.id)?.path).toBe(source.path);
    }
    for (const item of items) expect(item.screenId).toBeTruthy();
  });

  it.each([
    ['/tools/business-plan', 'finance'], ['/tools/calculators', 'calculators'],
    ['/tools/rate-quote', 'reference'], ['/tools/inventory', 'retail'],
    ['/hub/estimate', 'retail'], ['/hub/toi', 'finance'],
    ['/hub/xml-viewer', 'finance'],
    ['/hub/corporate-financial', 'finance'], ['/hub/documents', 'documents'],
    ['/dispatches', 'dispatch'], ['/storage', 'storage'],
    ['/customers/55/loans/12/schedule', 'credit'], ['/customers/55/profile', 'credit'],
    ['/reference/quiz/', 'reference'], ['/tools/cost-of-funds', 'reference'],
    ['/dashboard', 'overview'], ['/settings', 'system'], ['/admin/users', 'admin'],
    ['/admin/users/u1', 'admin'], ['/admin/teams', 'admin'], ['/admin/kpi', 'admin'],
    ['/admin/storage', 'admin'], ['/admin/transfer', 'admin'], ['/admin/officers', 'admin'],
  ])('resolves %s to %s', (path, section) => {
    expect(workspaceSectionOfPath(path)).toBe(section);
  });

  it('keeps special Hub tasks separate from their generic screen aliases', () => {
    expect(workspaceItemOfPath('/hub/estimate')?.id).toBe('estimate');
    expect(workspaceItemOfPath('/hub/toi')?.id).toBe('toi');
    expect(workspaceItemOfPath('/tools/business-plan')?.id).toBe('business-plan');
  });

  it('separates administration from settings and hides it without Master Admin visibility', () => {
    const sections = visibleWorkspaceSections(MODULE_IDS, true);
    expect(sections.find(section => section.id === 'system')?.items.map(item => item.id)).toEqual(['settings']);
    expect(sections.find(section => section.id === 'admin')?.items.map(item => workspaceItemPath(item, 55)))
      .toEqual(['/admin', '/admin/users', '/admin/modules', '/admin/teams', '/admin/transfer', '/admin/storage', '/admin/ai']);
    expect(visibleWorkspaceSections(MODULE_IDS, false).some(section => section.id === 'admin')).toBe(false);
    expect(sidebarWorkspaceSections(MODULE_IDS, true).some(section => section.id === 'admin' || section.id === 'system')).toBe(false);
    expect(workspaceItemOfPath('/admin/users/u1')?.id).toBe('admin-users');
    expect(workspaceItemOfPath('/administrator')).toBeUndefined();
  });

  it('uses the actual allowed task path, including special TOI and estimate permissions', () => {
    const rates = visibleWorkspaceSections(['rates'], false);
    expect(rates.find(section => section.id === 'finance')?.items.map(item => item.id)).toEqual(['toi']);
    expect(rates.find(section => section.id === 'reference')?.items.map(item => item.id)).toEqual(['rate-quote', 'cof']);
    expect(visibleWorkspaceSections(['dispatch'], false).map(section => section.id)).toEqual(['dispatch', 'system']);
    expect(visibleWorkspaceSections(['dispatch'], false).find(section => section.id === 'dispatch')?.items.map(item => item.id)).toEqual(['dispatches']);
  });
  it('distributes catalog tools once and keeps Reference limited to lookups',()=>{
    const sections=visibleWorkspaceSections(MODULE_IDS,false);
    expect(sections.find(section=>section.id==='reference')?.items.map(item=>item.id)).toEqual(['mdsdv','card-policies','service-fees','blog','rate-quote','cof','quiz-bank']);
    expect(sections.flatMap(section=>section.items).some(item=>item.id==='hub')).toBe(false);
    expect(legacyHubDestination(MODULE_IDS)).toBe('/hub/mdsdv');
    expect(legacyHubDestination(['quiz'])).toBe('/hub/quiz');
    expect(legacyHubDestination(['dispatch'])).toBe('/dispatches');
    expect(legacyHubDestination([])).toBe('/settings');
  });

  it('never exposes a forbidden destination for any module combination', () => {
    for (let mask = 0; mask < 2 ** MODULE_IDS.length; mask++) {
      const allowed = MODULE_IDS.filter((_, index) => mask & (1 << index));
      for (const section of visibleWorkspaceSections(allowed, false)) {
        expect(section.items.length).toBeGreaterThan(0);
        for (const item of section.items) {
          expect(item.adminOnly).not.toBe(true);
          expect(canOpenPath(allowed, item.path), item.path).toBe(true);
        }
      }
    }
  });

  it('keeps customer context on record links and leaves independent task paths intact', () => {
    const items = visibleWorkspaceSections(MODULE_IDS, false).flatMap(section => section.items);
    expect(workspaceItemPath(items.find(item => item.id === 'loans')!, 55)).toBe('/customers/55/loans');
    expect(workspaceItemPath(items.find(item => item.id === 'collaterals')!, 55)).toBe('/customers/55/collaterals');
    expect(workspaceItemPath(items.find(item => item.id === 'toi')!, 55)).toBe('/hub/toi');
  });
});
