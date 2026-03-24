import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useSortState } from '../use-sort-state';

describe('useSortState', () => {
  it('initializes with default field and asc direction', () => {
    const { result } = renderHook(() => useSortState('name'));
    expect(result.current.sortField).toBe('name');
    expect(result.current.sortDirection).toBe('asc');
  });

  it('initializes with provided default direction', () => {
    const { result } = renderHook(() => useSortState('name', 'desc'));
    expect(result.current.sortField).toBe('name');
    expect(result.current.sortDirection).toBe('desc');
  });

  it('toggles direction from asc to desc when same field is sorted', () => {
    const { result } = renderHook(() => useSortState('name'));
    act(() => {
      result.current.handleSort('name');
    });
    expect(result.current.sortField).toBe('name');
    expect(result.current.sortDirection).toBe('desc');
  });

  it('toggles direction from desc to asc when same field is sorted again', () => {
    const { result } = renderHook(() => useSortState('name', 'desc'));
    act(() => {
      result.current.handleSort('name');
    });
    expect(result.current.sortField).toBe('name');
    expect(result.current.sortDirection).toBe('asc');
  });

  it('resets direction to asc when switching to a new field', () => {
    const { result } = renderHook(() => useSortState<'name' | 'date'>('name', 'desc'));
    act(() => {
      result.current.handleSort('date');
    });
    expect(result.current.sortField).toBe('date');
    expect(result.current.sortDirection).toBe('asc');
  });

  it('changes sort field on new field sort', () => {
    const { result } = renderHook(() => useSortState<'name' | 'date' | 'stage'>('name'));
    act(() => {
      result.current.handleSort('stage');
    });
    expect(result.current.sortField).toBe('stage');
  });

  it('subsequent toggle on new field works correctly', () => {
    const { result } = renderHook(() => useSortState<'name' | 'date'>('name'));
    act(() => {
      result.current.handleSort('date');
    });
    expect(result.current.sortDirection).toBe('asc');
    act(() => {
      result.current.handleSort('date');
    });
    expect(result.current.sortDirection).toBe('desc');
    expect(result.current.sortField).toBe('date');
  });
});
