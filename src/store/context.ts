import { createContext, useContext } from 'react';
import { useStore } from 'zustand';
import type { UiState, UiStore } from './ui';
import type { WorkspaceState, WorkspaceStore } from './workspace';

export interface Stores {
  workspace: WorkspaceStore;
  ui: UiStore;
}

export const StoresContext = createContext<Stores | null>(null);

/** Imperative access for event handlers that must read the latest state without re-rendering. */
export function useStoreApis(): Stores {
  const stores = useContext(StoresContext);
  if (!stores) throw new Error('StoresProvider is missing');
  return stores;
}

export function useWorkspace<T>(selector: (s: WorkspaceState) => T): T {
  return useStore(useStoreApis().workspace, selector);
}

export function useUi<T>(selector: (s: UiState) => T): T {
  return useStore(useStoreApis().ui, selector);
}
