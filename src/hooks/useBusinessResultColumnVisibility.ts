import { useEffect, useState } from 'react';

const STORAGE_KEY = 'cm_kqkd_hidden_columns';
const CHANGE_EVENT = 'business-result-columns-changed';

function readHiddenColumns(): Set<string> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    if (Array.isArray(value)) return new Set(value.filter((id): id is string => typeof id === 'string'));
  } catch {
    return new Set();
  }
  return new Set();
}

export function useBusinessResultColumnVisibility() {
  const [hiddenColumns, setHiddenColumns] = useState(readHiddenColumns);

  useEffect(() => {
    const onChange = (event: Event) => setHiddenColumns((event as CustomEvent<Set<string>>).detail);
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) setHiddenColumns(readHiddenColumns());
    };
    window.addEventListener(CHANGE_EVENT, onChange);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CHANGE_EVENT, onChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const save = (next: Set<string>) => {
    setHiddenColumns(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
    } catch {
      // Giữ lựa chọn trong phiên khi trình duyệt chặn bộ nhớ.
    }
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: next }));
  };

  return {
    hiddenColumns,
    toggleColumn: (id: string) => {
      const next = new Set(hiddenColumns);
      if (!next.delete(id)) next.add(id);
      save(next);
    },
    showAllColumns: () => save(new Set()),
  };
}
