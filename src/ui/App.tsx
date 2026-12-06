import { useEffect, useMemo } from 'react';
import { Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router';
import { filterIssues, filtersFromParams, groupByStatus, listOrder } from '../model/query';
import { useStoreApis, useUi, useWorkspace } from '../store/context';
import { BoardView } from './BoardView';
import { CommandPalette } from './CommandPalette';
import { CreateIssueDialog } from './CreateIssueDialog';
import { HelpDialog } from './HelpDialog';
import { IssuePanel } from './IssuePanel';
import { ListView } from './ListView';
import { MeasureOverlay } from './MeasureOverlay';
import { Sidebar } from './Sidebar';
import { Toasts } from './Toasts';
import { Toolbar } from './Toolbar';
import { useActions } from './useActions';
import { useShortcuts } from './useShortcuts';

export function App() {
  const { workspace, ui } = useStoreApis();
  const ws = useWorkspace((s) => s.ws);
  const hydrated = useWorkspace((s) => s.hydrated);
  const sidebarOpen = useUi((s) => s.sidebarOpen);
  const collapsed = useUi((s) => s.collapsed);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const actions = useActions();

  useEffect(() => {
    workspace.getState().hydrate();
    if (window.matchMedia('(max-width: 767px)').matches) ui.getState().setSidebarOpen(false);
  }, [workspace, ui]);

  const filters = useMemo(() => filtersFromParams(params, ws), [params, ws]);
  const visible = useMemo(() => filterIssues(ws, filters), [ws, filters]);
  const groups = useMemo(() => groupByStatus(visible), [visible]);
  const isBoard = location.pathname.startsWith('/board');
  const order = useMemo(
    () => (isBoard ? groups.flatMap((g) => g.issues) : listOrder(groups, new Set(collapsed))),
    [groups, collapsed, isBoard],
  );
  const openKey = params.get('issue');
  const openIssue = openKey ? Object.values(ws.issues).find((i) => i.key === openKey) ?? null : null;

  // Drop selection entries that no longer exist or are filtered out.
  useEffect(() => {
    const { selectedIds, focusedId, setSelected, setFocused } = ui.getState();
    const ids = new Set(order.map((i) => i.id));
    const kept = selectedIds.filter((id) => ids.has(id));
    if (kept.length !== selectedIds.length) setSelected(kept);
    if (focusedId && !ws.issues[focusedId]) setFocused(null);
  }, [order, ws, ui]);

  const modalOpen = () => {
    const s = ui.getState();
    return s.palette.open || s.createOpen || s.helpOpen;
  };

  const step = (delta: number) => {
    if (modalOpen() || order.length === 0) return false;
    const { focusedId, setFocused } = ui.getState();
    const index = order.findIndex((i) => i.id === focusedId);
    const nextIndex = index === -1 ? (delta > 0 ? 0 : order.length - 1) : Math.min(order.length - 1, Math.max(0, index + delta));
    const next = order[nextIndex];
    setFocused(next.id);
    if (openIssue) actions.openIssue(next.key);
    document.querySelector<HTMLElement>(`[data-issue-id="${next.id}"]`)?.focus();
  };

  const withTargets = (fn: (ids: string[]) => void) => () => {
    if (modalOpen()) return false;
    const ids = actions.targets();
    if (ids.length === 0) {
      workspace.getState().notify({ tone: 'info', text: 'Focus an issue first (J/K)' });
      return;
    }
    fn(ids);
  };

  useShortcuts({
    palette: () => {
      const s = ui.getState();
      if (s.palette.open) s.closePalette();
      else if (!s.createOpen) s.openPalette();
    },
    search: () => {
      if (modalOpen()) return false;
      document.querySelector<HTMLInputElement>('#search')?.focus();
    },
    create: () => {
      if (modalOpen()) return false;
      ui.getState().setCreateOpen(true);
    },
    help: () => {
      if (ui.getState().palette.open || ui.getState().createOpen) return false;
      ui.getState().setHelpOpen(!ui.getState().helpOpen);
    },
    undo: () => {
      if (modalOpen()) return false;
      workspace.getState().undo();
    },
    redo: () => {
      if (modalOpen()) return false;
      workspace.getState().redo();
    },
    close: (event) => {
      if (modalOpen()) return false; // the dialog closes itself
      const target = event.target as HTMLElement;
      if (target.id === 'search' && (target as HTMLInputElement).value === '') {
        target.blur();
        return;
      }
      if (target.closest('input, textarea')) {
        (target as HTMLElement).blur();
        return;
      }
      if (openKey) {
        actions.closeIssue();
        if (openIssue) {
          requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-issue-id="${openIssue.id}"]`)?.focus());
        }
        return;
      }
      if (ui.getState().selectedIds.length) {
        ui.getState().setSelected([]);
        return;
      }
      return false;
    },
    toggleSidebar: () => ui.getState().setSidebarOpen(!ui.getState().sidebarOpen),
    goList: () => {
      if (modalOpen()) return false;
      navigate({ pathname: '/', search: params.toString() });
    },
    goBoard: () => {
      if (modalOpen()) return false;
      navigate({ pathname: '/board', search: params.toString() });
    },
    next: () => step(1),
    prev: () => step(-1),
    open: (event) => {
      if (modalOpen()) return false;
      const row = (event.target as HTMLElement).closest<HTMLElement>('[data-issue-id]');
      const issue = row ? ws.issues[row.dataset.issueId ?? ''] : null;
      if (!issue) return false;
      actions.openIssue(issue.key);
    },
    select: withTargets(() => {
      const { focusedId, toggleSelected } = ui.getState();
      if (focusedId) toggleSelected(focusedId);
    }),
    status: withTargets((ids) => ui.getState().openPalette('status', ids)),
    priority: withTargets((ids) => ui.getState().openPalette('priority', ids)),
    assignee: withTargets((ids) => ui.getState().openPalette('assignee', ids)),
    label: withTargets((ids) => ui.getState().openPalette('label', ids)),
    delete: withTargets((ids) => actions.remove(ids)),
  });

  return (
    <div className={`app ${sidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
      <Sidebar total={Object.keys(ws.issues).length} />
      <main className="main" aria-busy={!hydrated}>
        <Toolbar filters={filters} isBoard={isBoard} count={visible.length} />
        <div className="view">
          <Routes>
            <Route path="/board" element={<BoardView groups={groups} hydrated={hydrated} filters={filters} />} />
            <Route path="*" element={<ListView groups={groups} hydrated={hydrated} filters={filters} />} />
          </Routes>
        </div>
        <p className="attribution" role="note">
          Clone Hackathon practice build · independent clean-room rehearsal, not affiliated with Linear · data stays in
          this browser
        </p>
      </main>
      <IssuePanel issue={openIssue} missingKey={openKey && !openIssue ? openKey : null} />
      <CommandPalette />
      <CreateIssueDialog />
      <HelpDialog />
      <Toasts />
      <MeasureOverlay />
    </div>
  );
}
