import { Popover } from 'radix-ui';
import { Command as CommandIcon, ListFilter, PanelLeftOpen, Plus, Search, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { filtersToParams, hasActiveFilters } from '../model/query';
import {
  EMPTY_FILTERS,
  PRIORITIES,
  PRIORITY_LABEL,
  STATUSES,
  STATUS_LABEL,
  type Filters,
} from '../model/types';
import { useStoreApis, useUi, useWorkspace } from '../store/context';
import { Avatar, Kbd, LabelDot, PriorityIcon, StatusIcon } from './glyphs';

interface Option {
  value: string;
  label: string;
  icon: ReactNode;
}

export function Toolbar({ filters, isBoard, count }: { filters: Filters; isBoard: boolean; count: number }) {
  const { ui } = useStoreApis();
  const sidebarOpen = useUi((s) => s.sidebarOpen);
  const members = useWorkspace((s) => s.ws.members);
  const labels = useWorkspace((s) => s.ws.labels);
  const [params, setParams] = useSearchParams();

  const apply = (next: Filters) => {
    const p = filtersToParams(next);
    const issue = params.get('issue');
    if (issue) p.set('issue', issue);
    setParams(p, { replace: true });
  };

  const toggle = <K extends keyof Filters>(key: K, value: Filters[K] extends (infer U)[] ? U : never) => {
    const list = filters[key] as unknown[];
    const next = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
    apply({ ...filters, [key]: next });
  };

  const groups: { key: 'statuses' | 'priorities' | 'assigneeIds' | 'labelIds'; title: string; options: Option[] }[] = [
    {
      key: 'statuses',
      title: 'Status',
      options: STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s], icon: <StatusIcon status={s} /> })),
    },
    {
      key: 'priorities',
      title: 'Priority',
      options: PRIORITIES.map((p) => ({ value: String(p), label: PRIORITY_LABEL[p], icon: <PriorityIcon priority={p} /> })),
    },
    {
      key: 'assigneeIds',
      title: 'Assignee',
      options: [
        { value: 'none', label: 'Unassigned', icon: <Avatar member={null} size={16} /> },
        ...Object.values(members).map((m) => ({ value: m.id, label: m.name, icon: <Avatar member={m} size={16} /> })),
      ],
    },
    {
      key: 'labelIds',
      title: 'Label',
      options: Object.values(labels).map((l) => ({ value: l.id, label: l.name, icon: <LabelDot hue={l.hue} /> })),
    },
  ];

  const isOn = (key: (typeof groups)[number]['key'], value: string) =>
    (filters[key] as unknown[]).map(String).includes(value);

  return (
    <header className="toolbar">
      <div className="toolbar-row">
        {!sidebarOpen && (
          <button type="button" className="icon-button" aria-label="Open sidebar" onClick={() => ui.getState().setSidebarOpen(true)}>
            <PanelLeftOpen size={16} />
          </button>
        )}
        <h1 className="view-title">
          {isBoard ? 'Board' : 'Issues'} <span className="view-count">{count}</span>
        </h1>
        <div className="toolbar-spacer" />
        <label className="search">
          <Search size={14} aria-hidden="true" />
          <span className="visually-hidden">Search issues</span>
          <input
            id="search"
            type="search"
            placeholder="Search or type CLN-12"
            autoComplete="off"
            value={filters.query}
            onChange={(e) => apply({ ...filters, query: e.target.value })}
          />
          <Kbd>/</Kbd>
        </label>
        <button type="button" className="icon-button" aria-label="Open command menu" onClick={() => ui.getState().openPalette()}>
          <CommandIcon size={15} />
        </button>
        <button type="button" className="primary-button" onClick={() => ui.getState().setCreateOpen(true)}>
          <Plus size={15} aria-hidden="true" />
          <span className="hide-sm">New issue</span>
        </button>
      </div>
      <div className="toolbar-row filters" role="group" aria-label="Filters">
        {groups.map((group) => {
          const active = (filters[group.key] as unknown[]).length;
          return (
            <Popover.Root key={group.key}>
              <Popover.Trigger asChild>
                <button type="button" className="chip" data-active={active > 0}>
                  <ListFilter size={13} aria-hidden="true" />
                  {group.title}
                  {active > 0 && <span className="chip-count">{active}</span>}
                </button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content className="popover" align="start" sideOffset={6}>
                  <fieldset className="check-list">
                    <legend className="visually-hidden">{group.title}</legend>
                    {group.options.map((o) => (
                      <label key={o.value} className="check-row">
                        <input
                          type="checkbox"
                          checked={isOn(group.key, o.value)}
                          onChange={() =>
                            toggle(group.key, (group.key === 'priorities' ? Number(o.value) : o.value) as never)
                          }
                        />
                        {o.icon}
                        <span>{o.label}</span>
                      </label>
                    ))}
                  </fieldset>
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          );
        })}
        {hasActiveFilters(filters) && (
          <button type="button" className="chip chip-clear" onClick={() => apply(EMPTY_FILTERS)}>
            <X size={13} aria-hidden="true" />
            Clear
          </button>
        )}
      </div>
    </header>
  );
}
