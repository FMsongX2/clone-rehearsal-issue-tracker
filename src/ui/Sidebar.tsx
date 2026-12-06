import { Columns3, Keyboard, List, PanelLeftClose, RotateCcw, SquarePen } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { NavLink, useSearchParams } from 'react-router';
import { useStoreApis, useUi, useWorkspace } from '../store/context';
import { Kbd } from './glyphs';

function subscribeOnline(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

export function Sidebar({ total }: { total: number }) {
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine);
  const { ui, workspace } = useStoreApis();
  const open = useUi((s) => s.sidebarOpen);
  const storageMode = useWorkspace((s) => s.storageMode);
  const [params] = useSearchParams();
  const search = params.toString() ? `?${params.toString()}` : '';
  const closeOnMobile = () => {
    if (window.matchMedia('(max-width: 767px)').matches) ui.getState().setSidebarOpen(false);
  };

  return (
    <>
      <div className="scrim" hidden={!open} onClick={() => ui.getState().setSidebarOpen(false)} aria-hidden="true" />
      <nav className="sidebar" aria-label="Workspace" data-open={open}>
        <div className="sidebar-head">
          <span className="workspace-mark" aria-hidden="true">
            C
          </span>
          <span className="workspace-name">Clone Rehearsal</span>
          <button
            type="button"
            className="icon-button sidebar-close"
            aria-label="Close sidebar"
            onClick={() => ui.getState().setSidebarOpen(false)}
          >
            <PanelLeftClose size={16} />
          </button>
        </div>
        <button type="button" className="new-issue" onClick={() => ui.getState().setCreateOpen(true)}>
          <SquarePen size={15} aria-hidden="true" />
          <span>New issue</span>
          <Kbd>C</Kbd>
        </button>
        <ul className="nav-list">
          <li>
            <NavLink to={{ pathname: '/', search }} end className="nav-item" onClick={closeOnMobile}>
              <List size={15} aria-hidden="true" />
              <span>Issues</span>
              <span className="nav-count">{total}</span>
            </NavLink>
          </li>
          <li>
            <NavLink to={{ pathname: '/board', search }} className="nav-item" onClick={closeOnMobile}>
              <Columns3 size={15} aria-hidden="true" />
              <span>Board</span>
            </NavLink>
          </li>
        </ul>
        <div className="sidebar-foot">
          {!online && (
            <p className="offline-note" role="status">
              Offline: everything still works and is saved in this browser
            </p>
          )}
          {storageMode === 'memory' && (
            <p className="storage-warning" role="status">
              Not saving: storage unavailable
            </p>
          )}
          <button type="button" className="nav-item" onClick={() => ui.getState().setHelpOpen(true)}>
            <Keyboard size={15} aria-hidden="true" />
            <span>Shortcuts</span>
            <Kbd>?</Kbd>
          </button>
          <button
            type="button"
            className="nav-item"
            onClick={() => {
              if (window.confirm('Replace all issues with the sample data?')) workspace.getState().resetDemo();
            }}
          >
            <RotateCcw size={15} aria-hidden="true" />
            <span>Reset sample data</span>
          </button>
        </div>
      </nav>
    </>
  );
}
