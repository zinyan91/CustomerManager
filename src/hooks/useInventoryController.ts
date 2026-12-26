import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  computeInventorySummary, nextItemId, toTemplateItems,
  type InventoryItem,
} from '../lib/inventory';
import {
  loadInventoryTemplates, addInventoryTemplate, updateInventoryTemplate,
  deleteInventoryTemplate, resetInventoryTemplates, fetchInventoryTemplatesFromCloud,
  overwriteInventoryTemplateItems,
} from '../lib/templateStore';
import { sortRows } from '../lib/tableSort';
import { INVENTORY_SORT_ACCESSORS, DEBT_SORT_ACCESSORS } from '../lib/inventoryLedgerSort';
import { useInventoryDebts } from './useInventoryDebts';
import { useInventoryLedgerSorts } from './useInventoryLedgerSorts';
import {
  fetchInventoryCategoryCounts, fetchInventoryItemsDb, saveInventoryItemDb, saveAllInventoryItemsDb, deleteInventoryItemDb, deleteInventoryItemsDb,
} from '../lib/inventoryDb';
import { type InventoryCategoryTemplate, type TemplateItem } from '../data/inventoryTemplates';
import {
  buildInventoryLedgerDocHtml, buildInventoryLedgerTabXlsx, buildInventoryLedgerWorkbookXlsx,
  inventoryLedgerFileName, INVENTORY_LEDGER_TITLES, type InventoryLedgerTab,
} from '../lib/inventoryLedgerExport';
import { downloadBytes } from '../lib/xlsExport';
import { MIME_XLSX } from '../lib/xlsxWriter';
import { printHtmlDoc } from '../lib/printHtmlDoc';
import { parseMoneyDecimalInput, todayIso } from '../lib/utils';
import { useConfirm } from '../context/ConfirmContext';

export function useInventoryController() {
  const [activeSubTab, setActiveSubTab] = useState<InventoryLedgerTab>('inventory');

  // Industry Templates State
  const [templates, setTemplates] = useState<InventoryCategoryTemplate[]>(loadInventoryTemplates);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState<boolean>(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(() => templates[0]?.id || 'htk-lua-gao');

  // Customer & Context State
  const [categoryName, setCategoryName] = useState<string>(() => templates[0]?.name || 'HTK Lúa Gạo');
  const [customerName, setCustomerName] = useState<string>('');
  const [recordDate, setRecordDate] = useState<string>(() => todayIso());

  const [items, setItems] = useState<InventoryItem[]>([]);
  const [counts, setCounts] = useState(new Map<string, number>());
  const [templatesReady, setTemplatesReady] = useState(false);
  const applyTemplateRef = useRef(false);
  const [loadedCategory, setLoadedCategory] = useState<string | null>(null);
  const [inventoryError, setInventoryError] = useState('');
  const inventoryReady = loadedCategory === categoryName;

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // New item form state
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newUnit, setNewUnit] = useState('Cái');
  const [newPriceStr, setNewPriceStr] = useState('');
  const [newBegQtyStr, setNewBegQtyStr] = useState('');
  const [newImpQtyStr, setNewImpQtyStr] = useState('');
  const [newExpQtyStr, setNewExpQtyStr] = useState('');

  const showNotify = useCallback((type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), type === 'error' ? 8000 : 4000);
  }, []);

  useEffect(() => {
    let active = true;
    fetchInventoryCategoryCounts().then(result => {
      if (active) setCounts(current => new Map([...result, ...current]));
    }).catch(error => {
      if (active) showNotify('error', error.message);
    });
    fetchInventoryTemplatesFromCloud().then(list => {
      if (!active) return;
      if (list.length) {
        setTemplates(list);
        setSelectedTemplateId(list[0].id);
        setCategoryName(list[0].name);
      }
      setTemplatesReady(true);
    });
    return () => { active = false; };
  }, [showNotify]);

  useEffect(() => {
    if (inventoryReady && categoryName && (items.length || selectedTemplateId)) {
      setCounts(previous => new Map(previous).set(categoryName, items.length));
    }
  }, [inventoryReady, categoryName, items.length, selectedTemplateId]);

  const options = useMemo(() => [
    ...templates.map(t => ({ id: t.id, name: t.name, count: counts.get(t.name) ?? t.items.length })),
    ...Array.from(counts, ([name, count]) => ({ id: 'saved:' + name, name, count }))
      .filter(row => row.count && !templates.some(t => t.name === row.name)),
  ], [templates, counts]);

  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const refresh = (event: Event) => {
      if ((event as CustomEvent<string>).detail === categoryName) setRevision(value => value + 1);
      fetchInventoryCategoryCounts().then(setCounts).catch(error => showNotify('error', error.message));
    };
    window.addEventListener('inventory-saved', refresh);
    return () => window.removeEventListener('inventory-saved', refresh);
  }, [categoryName, showNotify]);

  const selectedTemplate = templates.find(t => t.id === selectedTemplateId);
  useEffect(() => {
    if (!templatesReady) return;
    let active = true;
    const shouldApplyTemplate = applyTemplateRef.current;
    applyTemplateRef.current = false;
    setLoadedCategory(null);
    setInventoryError('');
    setItems([]);
    setSearchTerm('');
    async function load() {
      const saved = await fetchInventoryItemsDb(categoryName);
      if (!active) return;
      let rows = saved;
      if (!saved.length && shouldApplyTemplate && selectedTemplate?.name === categoryName) {
        rows = selectedTemplate.items.map(item => ({ ...item, id: nextItemId() }));
        if (rows.length) {
          try {
            await saveAllInventoryItemsDb(rows, categoryName);
          } catch (error) {
            if (active) showNotify('error', error instanceof Error ? error.message : String(error));
          }
        }
      }
      if (active) {
        setItems(rows);
        setLoadedCategory(categoryName);
      }
    }
    load().catch(error => {
      if (active) setInventoryError(error.message);
    });
    return () => { active = false; };
  }, [templatesReady, categoryName, selectedTemplate, showNotify, revision]);

  const handleSelectTemplate = useCallback((templateId: string) => {
    const template = options.find(t => t.id === templateId);
    if (!template) return;
    applyTemplateRef.current = true;
    setSelectedTemplateId(template.id);
    setCategoryName(template.name);
  }, [options]);

  // Template CRUD actions
  const handleSaveTemplate = useCallback((name: string, tplItems: TemplateItem[], templateId?: string) => {
    let updated: InventoryCategoryTemplate[];
    if (templateId) {
      updated = updateInventoryTemplate(templateId, name, tplItems);
      if (selectedTemplateId === templateId) setCategoryName(name.trim());
      showNotify('success', `Đã cập nhật Mẫu ngành hàng: ${name}`);
    } else {
      const res = addInventoryTemplate(name, tplItems);
      updated = res.templates;
      applyTemplateRef.current = true;
      setSelectedTemplateId(res.newTemplate.id);
      setCategoryName(res.newTemplate.name);
      showNotify('success', `Đã tạo mới Mẫu ngành hàng: ${name}`);
    }
    setTemplates(updated);
  }, [selectedTemplateId, showNotify]);

  const handleDeleteTemplate = useCallback((id: string) => {
    const updated = deleteInventoryTemplate(id);
    setTemplates(updated);
    if (selectedTemplateId === id) {
      const first = updated[0];
      if (first) {
        setSelectedTemplateId(first.id);
        setCategoryName(first.name);
      } else {
        setSelectedTemplateId('');
        setCategoryName('');
      }
    }
    showNotify('success', 'Đã xóa ngành hàng.');
  }, [selectedTemplateId, showNotify]);

  const handleResetTemplates = useCallback(() => {
    const defaultTpls = resetInventoryTemplates();
    setTemplates(defaultTpls);
    if (defaultTpls[0]) {
      setSelectedTemplateId(defaultTpls[0].id);
      setCategoryName(defaultTpls[0].name);
    }
    showNotify('success', 'Đã khôi phục về danh mục 8 ngành hàng mặc định.');
  }, [showNotify]);

  const handleAddItem = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      showNotify('error', 'Vui lòng nhập tên sản phẩm.');
      return;
    }
    const item: InventoryItem = {
      id: nextItemId(),
      code: newCode.trim() || `SP${items.length + 1}`,
      name: newName.trim(),
      unit: newUnit.trim() || 'Cái',
      unitPrice: parseMoneyDecimalInput(newPriceStr),
      beginningQty: parseMoneyDecimalInput(newBegQtyStr),
      importQty: parseMoneyDecimalInput(newImpQtyStr),
      exportQty: parseMoneyDecimalInput(newExpQtyStr),
    };
    setItems(prev => [item, ...prev]);
    setNewCode('');
    setNewName('');
    setNewPriceStr('');
    setNewBegQtyStr('');
    setNewImpQtyStr('');
    setNewExpQtyStr('');
    const res = await saveInventoryItemDb(item, categoryName);
    if (res && !res.syncedToServer) {
      showNotify('error', `Chưa lưu được "${item.name}" lên CSDL: ${res.error || 'lỗi kết nối'}`);
      return;
    }
    showNotify('success', `Đã thêm mặt hàng (đã lưu CSDL): ${item.name}`);
  }, [newName, newCode, items.length, newUnit, newPriceStr, newBegQtyStr, newImpQtyStr, newExpQtyStr, categoryName, showNotify]);

  const updateItem = useCallback((id: string, patch: Partial<InventoryItem>) => {
    const current = items.find(it => it.id === id);
    if (!current) return;
    const updated = { ...current, ...patch };
    setItems(prev => prev.map(it => (it.id === id ? updated : it)));
    void Promise.resolve(saveInventoryItemDb(updated, categoryName)).then(res => {
      if (res && !res.syncedToServer) {
        showNotify('error', `Chưa lưu được "${updated.name}" lên CSDL: ${res.error || 'lỗi kết nối'}`);
      }
    });
  }, [items, categoryName, showNotify]);

  const removeItem = useCallback(async (id: string) => {
    applyTemplateRef.current = false;
    const removed = items.find(it => it.id === id);
    setItems(prev => prev.filter(it => it.id !== id));
    const res = await deleteInventoryItemDb(id);
    if (res && !res.syncedToServer) {
      if (removed) setItems(prev => [removed, ...prev]);
      showNotify('error', res.error || 'Chưa xóa được mặt hàng trên CSDL.');
    }
  }, [items, showNotify]);

  const confirm = useConfirm();

  const clearAllItems = useCallback(async () => {
    const ok = await confirm({
      title: 'Xóa toàn bộ mặt hàng',
      message: 'Bạn có chắc chắn muốn xóa toàn bộ mặt hàng khỏi danh mục này?',
      confirmText: 'Xóa toàn bộ',
      tone: 'danger',
    });
    if (!ok) return;
    applyTemplateRef.current = false;
    const ids = items.map(it => it.id);
    const res = await deleteInventoryItemsDb(ids);
    if (res && !res.syncedToServer) {
      showNotify('error', res.error || 'Chưa xóa được toàn bộ mặt hàng trên CSDL.');
      setRevision(v => v + 1);
      return;
    }
    setItems([]);
    showNotify('success', 'Đã xóa toàn bộ bảng dữ liệu trong CSDL.');
  }, [confirm, items, showNotify]);

  const {
    inventorySort, receivableSort, payableSort,
    toggleInventorySort, toggleReceivableSort, togglePayableSort,
  } = useInventoryLedgerSorts();
  const debts = useInventoryDebts(categoryName, showNotify);
  const { receivables, payables } = debts;

  const sortedItems = useMemo(() => sortRows(items, inventorySort, INVENTORY_SORT_ACCESSORS), [items, inventorySort]);
  const sortedReceivables = useMemo(() => sortRows(receivables, receivableSort, DEBT_SORT_ACCESSORS), [receivables, receivableSort]);
  const sortedPayables = useMemo(() => sortRows(payables, payableSort, DEBT_SORT_ACCESSORS), [payables, payableSort]);

  const filteredItems = useMemo(() => {
    if (!searchTerm.trim()) return sortedItems;
    const term = searchTerm.toLowerCase().trim();
    return sortedItems.filter(
      it => it.code.toLowerCase().includes(term) || it.name.toLowerCase().includes(term) || it.unit.toLowerCase().includes(term)
    );
  }, [sortedItems, searchTerm]);

  const summary = useMemo(() => computeInventorySummary(items), [items]);

  const handleOverwriteTemplate = useCallback(async () => {
    const template = templates.find(t => t.id === selectedTemplateId);
    if (!template) {
      showNotify('error', 'Chưa chọn mẫu ngành hàng để lưu đè.');
      return;
    }
    const ok = await confirm({
      title: 'Lưu đè mẫu ngành hàng',
      message: `${sortedItems.length} mặt hàng đang có trong bảng sẽ thay toàn bộ danh sách của mẫu "${template.name}" (${template.items.length} mặt hàng).`,
      confirmText: 'Lưu đè mẫu',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      setTemplates(await overwriteInventoryTemplateItems(templates, template.id, toTemplateItems(sortedItems)));
      showNotify('success', `Đã lưu đè mẫu "${template.name}" với ${sortedItems.length} mặt hàng.`);
    } catch (err: any) {
      showNotify('error', `Lưu đè mẫu thất bại: ${err.message}`);
    }
  }, [templates, selectedTemplateId, sortedItems, confirm, showNotify]);

  const exportContext = useMemo(
    () => ({ categoryName, customerName: customerName.trim() || undefined, recordDate }),
    [categoryName, customerName, recordDate],
  );
  const ledgerData = useMemo(
    () => ({ items: sortedItems, receivables: sortedReceivables, payables: sortedPayables }),
    [sortedItems, sortedReceivables, sortedPayables],
  );

  const handleExportExcel = useCallback((scope: 'tab' | 'all') => {
    try {
      const bytes = scope === 'all'
        ? buildInventoryLedgerWorkbookXlsx(ledgerData, exportContext)
        : buildInventoryLedgerTabXlsx(activeSubTab, ledgerData, exportContext);
      const fn = inventoryLedgerFileName(scope === 'all' ? 'all' : activeSubTab, exportContext, 'xlsx');
      downloadBytes(bytes, fn, MIME_XLSX);
      showNotify('success', `Đã xuất file Excel: ${fn}`);
    } catch (err: any) {
      showNotify('error', `Lỗi xuất file Excel: ${err.message}`);
    }
  }, [activeSubTab, ledgerData, exportContext, showNotify]);

  const handlePrintHtml = useCallback(() => {
    try {
      const html = buildInventoryLedgerDocHtml(activeSubTab, ledgerData, exportContext);
      if (!printHtmlDoc(html, INVENTORY_LEDGER_TITLES[activeSubTab])) {
        showNotify('error', 'Trình duyệt không mở được khung in.');
      }
    } catch (err: any) {
      showNotify('error', `Lỗi in ấn: ${err.message}`);
    }
  }, [activeSubTab, ledgerData, exportContext, showNotify]);

  return {
    activeSubTab,
    setActiveSubTab,
    templates,
    inventoryReady, inventoryError, templatesReady, options,
    canOverwrite: inventoryReady && selectedTemplate?.name === categoryName,
    isTemplateModalOpen,
    setIsTemplateModalOpen,
    selectedTemplateId: options.find(t => t.name === categoryName)?.id ?? '',
    categoryName,
    setCategoryName: (name: string) => {
      applyTemplateRef.current = false;
      setSelectedTemplateId(options.find(t => t.name === name)?.id ?? '');
      setCategoryName(name);
    },
    customerName,
    setCustomerName,
    recordDate,
    setRecordDate,
    items,
    setItems,
    debts,
    searchTerm,
    setSearchTerm,
    notification,
    setNotification,
    showNotify,
    newCode,
    setNewCode,
    newName,
    setNewName,
    newUnit,
    setNewUnit,
    newPriceStr,
    setNewPriceStr,
    newBegQtyStr,
    setNewBegQtyStr,
    newImpQtyStr,
    setNewImpQtyStr,
    newExpQtyStr,
    setNewExpQtyStr,
    filteredItems,
    sortedReceivables,
    sortedPayables,
    inventorySort,
    receivableSort,
    payableSort,
    toggleInventorySort,
    toggleReceivableSort,
    togglePayableSort,
    handleOverwriteTemplate,
    summary,
    handleSelectTemplate,
    handleSaveTemplate,
    handleDeleteTemplate,
    handleResetTemplates,
    handleAddItem,
    updateItem,
    removeItem,
    clearAllItems,
    handleExportExcel,
    handlePrintHtml,
  };
}
