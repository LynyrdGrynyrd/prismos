import { useState, useCallback, useRef } from 'react';

export function useSortState<T extends string = string>(defaultField: T, defaultDirection: 'asc' | 'desc' = 'asc') {
  const [sortField, setSortField] = useState<T>(defaultField);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>(defaultDirection);
  const sortFieldRef = useRef(sortField);
  sortFieldRef.current = sortField;

  const handleSort = useCallback((field: T) => {
    if (field === sortFieldRef.current) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  }, []);

  return { sortField, sortDirection, handleSort } as const;
}
