import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { between, type IssuePatch } from '../model/actions';
import { compareInGroup } from '../model/query';
import type { Issue, Priority, Status } from '../model/types';
import { useStoreApis } from '../store/context';

export interface NewIssueInput {
  title: string;
  description: string;
  status: Status;
  priority: Priority;
  assigneeId: string | null;
  labelIds: string[];
}

export interface Actions {
  createIssue: (input: NewIssueInput) => Issue | null;
  update: (ids: string[], patch: IssuePatch) => void;
  toggleLabel: (ids: string[], labelId: string) => void;
  move: (id: string, status: Status, beforeId: string | null, afterId: string | null) => void;
  remove: (ids: string[]) => void;
  openIssue: (key: string) => void;
  closeIssue: () => void;
  /** Ids an issue command acts on: the selection if any, else the focused or open issue. */
  targets: () => string[];
}

export function useActions(): Actions {
  const { workspace, ui } = useStoreApis();
  const [params, setParams] = useSearchParams();

  return useMemo<Actions>(() => {
    const now = () => Date.now();
    return {
      createIssue(input) {
        const ws = workspace.getState().ws;
        const n = ws.nextNumber;
        const inColumn = Object.values(ws.issues)
          .filter((i) => i.status === input.status)
          .sort(compareInGroup);
        const issue: Issue = {
          id: crypto.randomUUID(),
          key: `${ws.teamKey}-${n}`,
          ...input,
          createdAt: now(),
          updatedAt: now(),
          sortOrder: between(undefined, inColumn[0]?.sortOrder),
        };
        return workspace.getState().dispatch({ type: 'issue/create', issue }) ? issue : null;
      },
      update(ids, patch) {
        if (ids.length) workspace.getState().dispatch({ type: 'issue/update', ids, patch, at: now() });
      },
      toggleLabel(ids, labelId) {
        if (ids.length) workspace.getState().dispatch({ type: 'issue/toggleLabel', ids, labelId, at: now() });
      },
      move(id, status, beforeId, afterId) {
        const issues = workspace.getState().ws.issues;
        const sortOrder = between(
          beforeId ? issues[beforeId]?.sortOrder : undefined,
          afterId ? issues[afterId]?.sortOrder : undefined,
        );
        workspace.getState().dispatch({ type: 'issue/move', id, status, sortOrder, at: now() });
      },
      remove(ids) {
        if (!ids.length) return;
        const openKey = params.get('issue');
        const issues = workspace.getState().ws.issues;
        if (workspace.getState().dispatch({ type: 'issue/delete', ids })) {
          ui.getState().setSelected([]);
          if (openKey && ids.some((id) => issues[id]?.key === openKey)) {
            const next = new URLSearchParams(params);
            next.delete('issue');
            setParams(next);
          }
        }
      },
      openIssue(key) {
        const next = new URLSearchParams(params);
        next.set('issue', key);
        setParams(next);
      },
      closeIssue() {
        const next = new URLSearchParams(params);
        next.delete('issue');
        setParams(next);
      },
      targets() {
        const { selectedIds, focusedId } = ui.getState();
        if (selectedIds.length) return selectedIds;
        const openKey = params.get('issue');
        if (openKey) {
          const open = Object.values(workspace.getState().ws.issues).find((i) => i.key === openKey);
          if (open) return [open.id];
        }
        return focusedId && workspace.getState().ws.issues[focusedId] ? [focusedId] : [];
      },
    };
  }, [workspace, ui, params, setParams]);
}
