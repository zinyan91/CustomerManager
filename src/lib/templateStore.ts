import { INVENTORY_TEMPLATES, type InventoryCategoryTemplate, type TemplateItem } from '../data/inventoryTemplates';
import { allPages } from './api/paging';
import { safeLocalStorage, scopedCacheKey } from './localCacheScope';
import { supabase } from './supabase';

const STORAGE_KEY = 'customer_manager_inventory_templates_v1';

export const DEFAULT_TEMPLATE_IDS: readonly string[] = INVENTORY_TEMPLATES.map(t => t.id);
const DEFAULT_TEMPLATE_ID_SET = new Set<string>(DEFAULT_TEMPLATE_IDS);

export interface TemplateSyncResult {
  syncedToServer: boolean;
  error?: string;
}

export function loadInventoryTemplates(): InventoryCategoryTemplate[] {
  const storage = safeLocalStorage();
  if (!storage) return INVENTORY_TEMPLATES;
  try {
    const raw = storage.getItem(scopedCacheKey(STORAGE_KEY));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('loadInventoryTemplates storage parse error:', err);
  }
  return INVENTORY_TEMPLATES;
}

export function saveInventoryTemplates(templates: InventoryCategoryTemplate[]): void {
  const storage = safeLocalStorage();
  if (!storage) return;
  try {
    storage.setItem(scopedCacheKey(STORAGE_KEY), JSON.stringify(templates));
  } catch {
    // ignore storage quota errors
  }
}

export function addInventoryTemplate(
  name: string,
  items: TemplateItem[],
): { templates: InventoryCategoryTemplate[]; newTemplate: InventoryCategoryTemplate } {
  const current = loadInventoryTemplates();
  const newId = `tpl_custom_${Date.now()}`;
  const newTemplate: InventoryCategoryTemplate = {
    id: newId,
    name: name.trim() || 'Ngành hàng mới',
    items: items || [],
  };
  const updated = [...current, newTemplate];
  saveInventoryTemplates(updated);
  void saveInventoryTemplateToCloud(newTemplate);
  return { templates: updated, newTemplate };
}

export function updateInventoryTemplate(
  id: string,
  name: string,
  items: TemplateItem[],
): InventoryCategoryTemplate[] {
  const current = loadInventoryTemplates();
  let updatedTemplate: InventoryCategoryTemplate | undefined;
  const updated = current.map(t => {
    if (t.id === id) {
      updatedTemplate = { ...t, name: name.trim(), items };
      return updatedTemplate;
    }
    return t;
  });
  saveInventoryTemplates(updated);

  if (updatedTemplate) {
    void saveInventoryTemplateToCloud(updatedTemplate);
  }

  return updated;
}

export function deleteInventoryTemplate(id: string): InventoryCategoryTemplate[] {
  const current = loadInventoryTemplates();
  const updated = current.filter(t => t.id !== id);
  saveInventoryTemplates(updated);
  void deleteInventoryTemplateFromCloud(id);
  return updated;
}

export function resetInventoryTemplates(): InventoryCategoryTemplate[] {
  const customTemplates = loadInventoryTemplates().filter(t => !DEFAULT_TEMPLATE_ID_SET.has(t.id));
  const merged = [...INVENTORY_TEMPLATES, ...customTemplates];
  saveInventoryTemplates(merged);
  void resetInventoryTemplatesToCloud();
  return merged;
}

export async function seedDefaultTemplatesToCloud(): Promise<TemplateSyncResult> {
  try {
    const now = new Date().toISOString();
    const payloads = INVENTORY_TEMPLATES
      .filter(tpl => DEFAULT_TEMPLATE_ID_SET.has(tpl.id))
      .map(tpl => ({
        Id: tpl.id,
        Name: tpl.name,
        Items: tpl.items,
        UpdatedAt: now,
      }));
    const { error } = await supabase
      .from('InventoryCategoryTemplates')
      .upsert(payloads);
    if (error) {
      console.error('seedDefaultTemplatesToCloud error:', error);
      return { syncedToServer: false, error: error.message };
    }
    return { syncedToServer: true };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.error('seedDefaultTemplatesToCloud error:', err);
    return { syncedToServer: false, error };
  }
}

export async function fetchInventoryTemplatesFromCloud(): Promise<InventoryCategoryTemplate[]> {
  try {
    const data = await allPages<Record<string, any>>((from, to) =>
      supabase
        .from('InventoryCategoryTemplates')
        .select('*')
        .order('CreatedAt', { ascending: true })
        .order('Id', { ascending: true })
        .range(from, to),
    );

    const cloudList: InventoryCategoryTemplate[] = data.map(row => ({
      id: row.Id,
      name: row.Name,
      items: Array.isArray(row.Items) ? row.Items : [],
    }));
    saveInventoryTemplates(cloudList);
    return cloudList;
  } catch (err) {
    console.error('fetchInventoryTemplatesFromCloud fallback to local:', err);
    return loadInventoryTemplates();
  }
}

async function upsertInventoryTemplateCloud(tpl: InventoryCategoryTemplate): Promise<void> {
  const { error } = await supabase
    .from('InventoryCategoryTemplates')
    .upsert([{ Id: tpl.id, Name: tpl.name, Items: tpl.items, UpdatedAt: new Date().toISOString() }]);
  if (error) throw new Error(error.message);
}

export async function saveInventoryTemplateToCloud(tpl: InventoryCategoryTemplate): Promise<TemplateSyncResult> {
  try {
    await upsertInventoryTemplateCloud(tpl);
    return { syncedToServer: true };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.error('saveInventoryTemplateToCloud error:', err);
    return { syncedToServer: false, error };
  }
}

export async function overwriteInventoryTemplateItems(
  current: InventoryCategoryTemplate[],
  id: string,
  items: TemplateItem[],
): Promise<InventoryCategoryTemplate[]> {
  const target = current.find(t => t.id === id);
  if (!target) throw new Error('Không tìm thấy mẫu ngành hàng đang chọn.');
  const replaced: InventoryCategoryTemplate = { ...target, items };
  const updated = current.map(t => (t.id === id ? replaced : t));
  await upsertInventoryTemplateCloud(replaced);
  saveInventoryTemplates(updated);
  return updated;
}

export async function deleteInventoryTemplateFromCloud(id: string): Promise<TemplateSyncResult> {
  try {
    const { data, error } = await supabase
      .from('InventoryCategoryTemplates')
      .delete()
      .eq('Id', id)
      .select('Id');
    if (error) {
      console.error('deleteInventoryTemplateFromCloud error:', error);
      return { syncedToServer: false, error: error.message };
    }
    if (!data || data.length === 0) {
      const msg = 'Không xóa được mẫu ngành hàng trên máy chủ (không có quyền hoặc bản ghi không tồn tại).';
      console.error('deleteInventoryTemplateFromCloud:', msg);
      return { syncedToServer: false, error: msg };
    }
    return { syncedToServer: true };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.error('deleteInventoryTemplateFromCloud error:', err);
    return { syncedToServer: false, error };
  }
}

export async function resetInventoryTemplatesToCloud(): Promise<TemplateSyncResult> {
  return seedDefaultTemplatesToCloud();
}
