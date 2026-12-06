import { ChevronRight } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { hasActiveFilters, type Group } from '../model/query';
import { PRIORITY_LABEL, STATUS_LABEL, type Filters, type Issue } from '../model/types';
import { useStoreApis, useUi, useWorkspace } from '../store/context';
import { EmptyState } from './EmptyState';
import { Avatar, LabelDot, PriorityIcon, StatusIcon } from './glyphs';
import { useActions } from './useActions';

const dateFormat = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });

export function ListView({ groups, hydrated, filters }: { groups: Group[]; hydrated: boolean; filters: Filters }) {
  const collapsed = useUi((s) => s.collapsed);
  const { ui } = useStoreApis();

  if (!hydrated) return <ListSkeleton />;
  const total = groups.reduce((n, g) => n + g.issues.length, 0);
  if (total === 0) return <EmptyState filtered={hasActiveFilters(filters)} />;

  return (
    <div className="list" aria-label="Issues by status">
      {groups
        .filter((g) => g.issues.length > 0)
        .map((group) => {
          const isCollapsed = collapsed.includes(group.status);
          const headingId = `group-${group.status}`;
          return (
            <section key={group.status} className="group" aria-labelledby={headingId}>
              <h2 className="group-head" id={headingId}>
                <button
                  type="button"
                  className="group-toggle"
                  aria-expanded={!isCollapsed}
                  onClick={() => ui.getState().toggleCollapsed(group.status)}
                >
                  <ChevronRight size={13} className="chevron" aria-hidden="true" />
                  <StatusIcon status={group.status} />
                  <span>{STATUS_LABEL[group.status]}</span>
                  <span className="group-count">{group.issues.length}</span>
                </button>
              </h2>
              {!isCollapsed && (
                <ul className="rows">
                  {group.issues.map((issue, index) => (
                    <Row key={issue.id} issue={issue} first={index === 0 && group === groups.find((g) => g.issues.length > 0)} />
                  ))}
                </ul>
              )}
            </section>
          );
        })}
    </div>
  );
}

function Row({ issue, first }: { issue: Issue; first: boolean }) {
  const { ui } = useStoreApis();
  const focused = useUi((s) => s.focusedId === issue.id);
  const anyFocused = useUi((s) => s.focusedId !== null);
  const selected = useUi((s) => s.selectedIds.includes(issue.id));
  const assignee = useWorkspace((s) => (issue.assigneeId ? s.ws.members[issue.assigneeId] ?? null : null));
  const labels = useWorkspace((s) => s.ws.labels);
  const [params] = useSearchParams();
  const open = params.get('issue') === issue.key;
  const actions = useActions();

  return (
    <li className="row" data-focused={focused} data-selected={selected} data-open={open}>
      <label className="row-check">
        <input
          type="checkbox"
          checked={selected}
          onChange={() => ui.getState().toggleSelected(issue.id)}
          aria-label={`Select ${issue.key}`}
        />
      </label>
      <div
        className="row-main"
        role="button"
        tabIndex={focused || (!anyFocused && first) ? 0 : -1}
        data-issue-id={issue.id}
        aria-label={`${issue.key} ${issue.title}, ${STATUS_LABEL[issue.status]}, ${PRIORITY_LABEL[issue.priority]}${
          assignee ? `, assigned to ${assignee.name}` : ''
        }`}
        onFocus={() => ui.getState().setFocused(issue.id)}
        onMouseEnter={() => ui.getState().setFocused(issue.id)}
        onClick={(event) => {
          if (event.shiftKey || event.metaKey || event.ctrlKey) {
            ui.getState().toggleSelected(issue.id);
            return;
          }
          actions.openIssue(issue.key);
        }}
      >
        <PriorityIcon priority={issue.priority} />
        <span className="row-key">{issue.key}</span>
        <StatusIcon status={issue.status} />
        <span className="row-title">{issue.title}</span>
        <span className="row-labels">
          {issue.labelIds.map((id) =>
            labels[id] ? (
              <span key={id} className="label-chip">
                <LabelDot hue={labels[id].hue} />
                {labels[id].name}
              </span>
            ) : null,
          )}
        </span>
        <time className="row-date" dateTime={new Date(issue.createdAt).toISOString()}>
          {dateFormat.format(issue.createdAt)}
        </time>
        <Avatar member={assignee} />
      </div>
    </li>
  );
}

function ListSkeleton() {
  return (
    <div className="list" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="row skeleton">
          <span className="skeleton-bar" style={{ width: `${40 + ((i * 37) % 45)}%` }} />
        </div>
      ))}
    </div>
  );
}
