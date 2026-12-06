export const STATUSES = ['backlog', 'todo', 'in_progress', 'in_review', 'done', 'canceled'] as const;
export type Status = (typeof STATUSES)[number];

export const PRIORITIES = [0, 1, 2, 3, 4] as const;
/** 0 = no priority, 1 = urgent, 2 = high, 3 = medium, 4 = low */
export type Priority = (typeof PRIORITIES)[number];

export interface Member {
  id: string;
  name: string;
  initials: string;
  hue: number;
}

export interface Label {
  id: string;
  name: string;
  hue: number;
}

export interface Issue {
  id: string;
  /** Human-readable key such as "CLN-12". Stable for the life of the issue. */
  key: string;
  title: string;
  description: string;
  status: Status;
  priority: Priority;
  assigneeId: string | null;
  labelIds: string[];
  createdAt: number;
  updatedAt: number;
  /** Fractional order inside a status column. */
  sortOrder: number;
}

export interface Workspace {
  teamKey: string;
  nextNumber: number;
  issues: Record<string, Issue>;
  members: Record<string, Member>;
  labels: Record<string, Label>;
}

export interface Filters {
  query: string;
  statuses: Status[];
  priorities: Priority[];
  assigneeIds: string[];
  labelIds: string[];
}

export const EMPTY_FILTERS: Filters = {
  query: '',
  statuses: [],
  priorities: [],
  assigneeIds: [],
  labelIds: [],
};

export const STATUS_LABEL: Record<Status, string> = {
  backlog: 'Backlog',
  todo: 'Todo',
  in_progress: 'In Progress',
  in_review: 'In Review',
  done: 'Done',
  canceled: 'Canceled',
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  0: 'No priority',
  1: 'Urgent',
  2: 'High',
  3: 'Medium',
  4: 'Low',
};
