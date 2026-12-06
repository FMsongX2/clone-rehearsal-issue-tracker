import { createStore, type StoreApi } from 'zustand/vanilla';
import type { Status } from '../model/types';

export type PickerKind = 'status' | 'priority' | 'assignee' | 'label';

export interface PaletteState {
  open: boolean;
  /** null = root command list; otherwise a property picker for `targetIds`. */
  picker: PickerKind | null;
  targetIds: string[];
}

export interface UiState {
  focusedId: string | null;
  selectedIds: string[];
  palette: PaletteState;
  createOpen: boolean;
  helpOpen: boolean;
  sidebarOpen: boolean;
  collapsed: Status[];
  setFocused: (id: string | null) => void;
  toggleSelected: (id: string) => void;
  setSelected: (ids: string[]) => void;
  openPalette: (picker?: PickerKind | null, targetIds?: string[]) => void;
  closePalette: () => void;
  setCreateOpen: (open: boolean) => void;
  setHelpOpen: (open: boolean) => void;
  setSidebarOpen: (open: boolean) => void;
  toggleCollapsed: (status: Status) => void;
}

export type UiStore = StoreApi<UiState>;

export function createUiStore(): UiStore {
  return createStore<UiState>()((set) => ({
    focusedId: null,
    selectedIds: [],
    palette: { open: false, picker: null, targetIds: [] },
    createOpen: false,
    helpOpen: false,
    sidebarOpen: true,
    collapsed: ['canceled'],
    setFocused: (id) => set({ focusedId: id }),
    toggleSelected: (id) =>
      set((s) => ({
        selectedIds: s.selectedIds.includes(id) ? s.selectedIds.filter((x) => x !== id) : [...s.selectedIds, id],
      })),
    setSelected: (ids) => set({ selectedIds: ids }),
    openPalette: (picker = null, targetIds = []) => set({ palette: { open: true, picker, targetIds } }),
    closePalette: () => set((s) => ({ palette: { ...s.palette, open: false } })),
    setCreateOpen: (open) => set({ createOpen: open }),
    setHelpOpen: (open) => set({ helpOpen: open }),
    setSidebarOpen: (open) => set({ sidebarOpen: open }),
    toggleCollapsed: (status) =>
      set((s) => ({
        collapsed: s.collapsed.includes(status) ? s.collapsed.filter((x) => x !== status) : [...s.collapsed, status],
      })),
  }));
}
