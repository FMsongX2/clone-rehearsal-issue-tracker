import type { Issue, Label, Member, Priority, Status, Workspace } from './types';

const members: Member[] = [
  { id: 'm1', name: 'Avery Kim', initials: 'AK', hue: 262 },
  { id: 'm2', name: 'Rui Tanaka', initials: 'RT', hue: 192 },
  { id: 'm3', name: 'Maya Patel', initials: 'MP', hue: 24 },
  { id: 'm4', name: 'Leo Novak', initials: 'LN', hue: 140 },
];

const labels: Label[] = [
  { id: 'l-bug', name: 'Bug', hue: 2 },
  { id: 'l-feature', name: 'Feature', hue: 262 },
  { id: 'l-improvement', name: 'Improvement', hue: 210 },
  { id: 'l-design', name: 'Design', hue: 320 },
  { id: 'l-perf', name: 'Performance', hue: 40 },
];

type Row = [title: string, status: Status, priority: Priority, assignee: string | null, labels: string[]];

const rows: Row[] = [
  ['Command palette loses focus after closing a dialog', 'in_progress', 1, 'm1', ['l-bug']],
  ['Board view: keyboard drag between columns', 'todo', 2, 'm2', ['l-feature']],
  ['Persist list grouping per view', 'todo', 3, 'm1', ['l-improvement']],
  ['Empty state copy for filtered views', 'backlog', 4, null, ['l-design']],
  ['Undo toast should name the action it reverts', 'in_review', 2, 'm3', ['l-improvement']],
  ['Issue title validation: trim and length limit', 'done', 2, 'm4', ['l-bug']],
  ['Sidebar collapse below 768px', 'in_progress', 2, 'm3', ['l-design']],
  ['Virtualize lists above 300 rows', 'backlog', 3, null, ['l-perf']],
  ['Reduced-motion fallback for panel transitions', 'todo', 3, 'm3', ['l-design']],
  ['Multi-tab sync conflicts on simultaneous edits', 'in_review', 1, 'm2', ['l-bug']],
  ['Shortcut help sheet groups by context', 'done', 4, 'm1', ['l-feature']],
  ['Recover from corrupted local storage', 'done', 1, 'm2', ['l-bug']],
  ['Priority icon set: urgent, high, medium, low', 'done', 4, 'm3', ['l-design']],
  ['Search matches issue keys like CLN-12', 'todo', 3, 'm4', ['l-feature']],
  ['Bulk select with X and Shift+arrow', 'in_progress', 2, 'm1', ['l-feature']],
  ['Status menu opens with S on the focused row', 'done', 3, 'm4', ['l-feature']],
  ['Detail panel: Escape returns focus to the row', 'todo', 2, 'm2', ['l-bug']],
  ['Quota exceeded banner when storage is full', 'backlog', 3, null, ['l-improvement']],
  ['Loading skeleton matches row height', 'canceled', 4, null, ['l-design']],
  ['Console hygiene: zero warnings in production build', 'todo', 3, 'm4', ['l-perf']],
  ['Label picker supports typing to filter', 'backlog', 0, null, ['l-feature']],
  ['Assignee avatars fall back to initials', 'done', 4, 'm3', ['l-design']],
];

export function createSeed(now: number): Workspace {
  const issues: Record<string, Issue> = {};
  const perStatus: Record<string, number> = {};
  rows.forEach(([title, status, priority, assigneeId, labelIds], index) => {
    const n = index + 1;
    perStatus[status] = (perStatus[status] ?? 0) + 1;
    const id = `seed-${n}`;
    issues[id] = {
      id,
      key: `CLN-${n}`,
      title,
      description: '',
      status,
      priority,
      assigneeId,
      labelIds,
      createdAt: now - (rows.length - index) * 3_600_000,
      updatedAt: now - (rows.length - index) * 1_800_000,
      sortOrder: perStatus[status],
    };
  });
  return {
    teamKey: 'CLN',
    nextNumber: rows.length + 1,
    issues,
    members: Object.fromEntries(members.map((m) => [m.id, m])),
    labels: Object.fromEntries(labels.map((l) => [l.id, l])),
  };
}
