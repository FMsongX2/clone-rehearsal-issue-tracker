import { priorityRank } from './actions';
import {
  EMPTY_FILTERS,
  PRIORITIES,
  STATUSES,
  type Filters,
  type Issue,
  type Priority,
  type Status,
  type Workspace,
} from './types';

export function matchesQuery(issue: Issue, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return issue.key.toLowerCase() === q || issue.key.toLowerCase().startsWith(q) || issue.title.toLowerCase().includes(q);
}

export function filterIssues(ws: Workspace, filters: Filters): Issue[] {
  return Object.values(ws.issues).filter(
    (issue) =>
      matchesQuery(issue, filters.query) &&
      (filters.statuses.length === 0 || filters.statuses.includes(issue.status)) &&
      (filters.priorities.length === 0 || filters.priorities.includes(issue.priority)) &&
      (filters.assigneeIds.length === 0 ||
        filters.assigneeIds.includes(issue.assigneeId ?? 'none')) &&
      (filters.labelIds.length === 0 || filters.labelIds.some((l) => issue.labelIds.includes(l))),
  );
}

export function compareInGroup(a: Issue, b: Issue): number {
  return a.sortOrder - b.sortOrder || priorityRank(a.priority) - priorityRank(b.priority) || a.createdAt - b.createdAt;
}

export interface Group {
  status: Status;
  issues: Issue[];
}

export function groupByStatus(issues: Issue[]): Group[] {
  return STATUSES.map((status) => ({
    status,
    issues: issues.filter((i) => i.status === status).sort(compareInGroup),
  }));
}

/** Flat order used for J/K navigation in the list view; matches what is rendered. */
export function listOrder(groups: Group[], collapsed: ReadonlySet<Status>): Issue[] {
  return groups.filter((g) => !collapsed.has(g.status)).flatMap((g) => g.issues);
}

export function hasActiveFilters(filters: Filters): boolean {
  return (
    filters.query.trim() !== '' ||
    filters.statuses.length > 0 ||
    filters.priorities.length > 0 ||
    filters.assigneeIds.length > 0 ||
    filters.labelIds.length > 0
  );
}

export function filtersToParams(filters: Filters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query) params.set('q', filters.query);
  if (filters.statuses.length) params.set('status', filters.statuses.join(','));
  if (filters.priorities.length) params.set('priority', filters.priorities.join(','));
  if (filters.assigneeIds.length) params.set('assignee', filters.assigneeIds.join(','));
  if (filters.labelIds.length) params.set('label', filters.labelIds.join(','));
  return params;
}

/** Parses filters from the URL, dropping unknown values so a hand-edited link cannot break the view. */
export function filtersFromParams(params: URLSearchParams, ws: Workspace): Filters {
  const list = (key: string) => (params.get(key) ?? '').split(',').filter(Boolean);
  return {
    ...EMPTY_FILTERS,
    query: params.get('q') ?? '',
    statuses: list('status').filter((s): s is Status => (STATUSES as readonly string[]).includes(s)),
    priorities: list('priority')
      .map(Number)
      .filter((p): p is Priority => (PRIORITIES as readonly number[]).includes(p)),
    assigneeIds: list('assignee').filter((a) => a === 'none' || a in ws.members),
    labelIds: list('label').filter((l) => l in ws.labels),
  };
}
