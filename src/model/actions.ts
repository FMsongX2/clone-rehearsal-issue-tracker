import { PRIORITY_LABEL, STATUS_LABEL, type Issue, type Priority, type Status, type Workspace } from './types';

export type IssuePatch = Partial<
  Pick<Issue, 'title' | 'description' | 'status' | 'priority' | 'assigneeId' | 'labelIds' | 'sortOrder'>
>;

export type Action =
  | { type: 'issue/create'; issue: Issue }
  | { type: 'issue/update'; ids: string[]; patch: IssuePatch; at: number }
  | { type: 'issue/toggleLabel'; ids: string[]; labelId: string; at: number }
  | { type: 'issue/move'; id: string; status: Status; sortOrder: number; at: number }
  | { type: 'issue/delete'; ids: string[] };

export class ValidationError extends Error {}

export const TITLE_MAX = 255;

export function validateTitle(title: string): string | null {
  const trimmed = title.trim();
  if (trimmed.length === 0) return 'Title is required';
  if (trimmed.length > TITLE_MAX) return `Title must be ${TITLE_MAX} characters or fewer`;
  return null;
}

/**
 * Applies one action to a draft workspace (an immer draft in the store).
 * Pure apart from mutating the draft; throws ValidationError for invalid input
 * so the store can reject the action without recording history.
 */
export function applyAction(ws: Workspace, action: Action): void {
  switch (action.type) {
    case 'issue/create': {
      const error = validateTitle(action.issue.title);
      if (error) throw new ValidationError(error);
      if (ws.issues[action.issue.id]) throw new ValidationError('Duplicate issue id');
      ws.issues[action.issue.id] = { ...action.issue, title: action.issue.title.trim() };
      ws.nextNumber = Math.max(ws.nextNumber, numberOf(action.issue.key) + 1);
      return;
    }
    case 'issue/update': {
      if (action.patch.title !== undefined) {
        const error = validateTitle(action.patch.title);
        if (error) throw new ValidationError(error);
      }
      for (const id of action.ids) {
        const issue = ws.issues[id];
        if (!issue) continue;
        Object.assign(issue, action.patch);
        if (action.patch.title !== undefined) issue.title = action.patch.title.trim();
        issue.updatedAt = action.at;
      }
      return;
    }
    case 'issue/toggleLabel': {
      const targets = action.ids.map((id) => ws.issues[id]).filter(Boolean);
      // Multi-select semantics: if every target already has the label, remove it; otherwise add it.
      const allHave = targets.every((issue) => issue.labelIds.includes(action.labelId));
      for (const issue of targets) {
        const has = issue.labelIds.includes(action.labelId);
        if (allHave) issue.labelIds = issue.labelIds.filter((l) => l !== action.labelId);
        else if (!has) issue.labelIds.push(action.labelId);
        issue.updatedAt = action.at;
      }
      return;
    }
    case 'issue/move': {
      const issue = ws.issues[action.id];
      if (!issue) return;
      issue.status = action.status;
      issue.sortOrder = action.sortOrder;
      issue.updatedAt = action.at;
      return;
    }
    case 'issue/delete': {
      for (const id of action.ids) delete ws.issues[id];
      return;
    }
  }
}

export function numberOf(key: string): number {
  const n = Number(key.split('-').pop());
  return Number.isFinite(n) ? n : 0;
}

export function describeAction(action: Action, ws: Workspace): string {
  const subject = (ids: string[]) => (ids.length === 1 ? (ws.issues[ids[0]]?.key ?? 'issue') : `${ids.length} issues`);
  switch (action.type) {
    case 'issue/create':
      return `Created ${action.issue.key}`;
    case 'issue/update': {
      const p = action.patch;
      const what =
        p.status !== undefined
          ? `Status → ${STATUS_LABEL[p.status]}`
          : p.priority !== undefined
            ? `Priority → ${PRIORITY_LABEL[p.priority]}`
            : p.assigneeId !== undefined
              ? p.assigneeId
                ? `Assigned to ${ws.members[p.assigneeId]?.name ?? 'member'}`
                : 'Unassigned'
              : p.title !== undefined
                ? 'Renamed'
                : 'Edited';
      return `${what} · ${subject(action.ids)}`;
    }
    case 'issue/toggleLabel':
      return `Labels changed · ${subject(action.ids)}`;
    case 'issue/move':
      return `Moved ${subject([action.id])} to ${STATUS_LABEL[action.status]}`;
    case 'issue/delete':
      return `Deleted ${subject(action.ids)}`;
  }
}

/** Sort order that places an item between two neighbours (fractional indexing). */
export function between(before: number | undefined, after: number | undefined): number {
  if (before === undefined && after === undefined) return 1;
  if (before === undefined) return (after as number) - 1;
  if (after === undefined) return before + 1;
  return (before + after) / 2;
}

export function priorityRank(p: Priority): number {
  // Urgent first, "no priority" last.
  return p === 0 ? 5 : p;
}
