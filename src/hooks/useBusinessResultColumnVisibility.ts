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
  const [preferences, setHiddenColumns] = useState(readHiddenColumns);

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

  return (defaults: ReadonlySet<string>) => {
    const hiddenColumns = new Set(preferences);
    for (const id of defaults) {
      if (!preferences.has('show:' + id)) hiddenColumns.add(id);
    }
    return {
      hiddenColumns,
      toggleColumn: (id: string) => {
        const next = new Set(preferences);
        next.delete(id);
        next.delete('show:' + id);
        if (!hiddenColumns.has(id)) next.add(id);
        else if (defaults.has(id)) next.add('show:' + id);
        save(next);
      },
      showAllColumns: () => save(new Set([...defaults].map(id => 'show:' + id))),
    };
  };
}
