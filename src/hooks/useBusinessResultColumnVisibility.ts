import { useState } from 'react';

const STORAGE_KEY = 'cm_kqkd_hidden_columns';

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

  const save = (next: Set<string>) => {
    setHiddenColumns(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]));
    } catch {
      // Giữ lựa chọn trong phiên khi trình duyệt chặn bộ nhớ.
    }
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
