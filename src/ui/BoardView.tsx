import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  rectIntersection,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useState } from 'react';
import { hasActiveFilters, type Group } from '../model/query';
import { STATUS_LABEL, type Filters, type Issue, type Status } from '../model/types';
import { useStoreApis, useUi, useWorkspace } from '../store/context';
import { EmptyState } from './EmptyState';
import { Avatar, LabelDot, PriorityIcon, StatusIcon } from './glyphs';
import { useActions } from './useActions';

// Overlap first, so a card moved over a column (by pointer or by arrow keys) lands there even when the
// column is tall or empty; fall back to corner distance when nothing overlaps.
const collisionDetection: CollisionDetection = (args) => {
  const hits = rectIntersection(args);
  return hits.length > 0 ? hits : closestCorners(args);
};

export function BoardView({ groups, hydrated, filters }: { groups: Group[]; hydrated: boolean; filters: Filters }) {
  const actions = useActions();
  const [activeId, setActiveId] = useState<string | null>(null);
  const issues = useWorkspace((s) => s.ws.issues);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  if (!hydrated) return <div className="board" aria-hidden="true" />;
  const total = groups.reduce((n, g) => n + g.issues.length, 0);
  if (total === 0 && hasActiveFilters(filters)) return <EmptyState filtered />;

  const columnOf = (id: string): Status | null => {
    if (groups.some((g) => g.status === id)) return id as Status;
    return groups.find((g) => g.issues.some((i) => i.id === id))?.status ?? null;
  };

  const onDragStart = (event: DragStartEvent) => setActiveId(String(event.active.id));

  const onDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;
    const id = String(active.id);
    const toStatus = columnOf(String(over.id));
    if (!toStatus) return;
    const column = groups.find((g) => g.status === toStatus)!.issues.filter((i) => i.id !== id);
    let index = column.findIndex((i) => i.id === over.id);
    if (index === -1) index = column.length;
    else {
      // Dropping on a card below the dragged one inserts after it.
      const fromIndex = groups.find((g) => g.status === toStatus)!.issues.findIndex((i) => i.id === id);
      const overIndex = groups.find((g) => g.status === toStatus)!.issues.findIndex((i) => i.id === over.id);
      if (fromIndex !== -1 && fromIndex < overIndex) index += 1;
    }
    const before = column[index - 1]?.id ?? null;
    const after = column[index]?.id ?? null;
    const issue = issues[id];
    if (issue.status === toStatus && issue.id === over.id) return;
    actions.move(id, toStatus, before, after);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveId(null)}
      accessibility={{
        announcements: {
          onDragStart: ({ active }) => `Picked up ${issues[String(active.id)]?.key}.`,
          onDragOver: ({ over }) => (over ? `Over ${STATUS_LABEL[columnOf(String(over.id)) ?? 'todo']}.` : ''),
          onDragEnd: ({ active, over }) =>
            over ? `Moved ${issues[String(active.id)]?.key} to ${STATUS_LABEL[columnOf(String(over.id)) ?? 'todo']}.` : 'Cancelled.',
          onDragCancel: () => 'Cancelled.',
        },
      }}
    >
      <div className="board">
        {groups.map((group) => (
          <Column key={group.status} group={group} />
        ))}
      </div>
      <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.25, 1, 0.5, 1)' }}>
        {activeId && issues[activeId] ? <Card issue={issues[activeId]} overlay /> : null}
      </DragOverlay>
    </DndContext>
  );
}

function Column({ group }: { group: Group }) {
  const { setNodeRef, isOver } = useDroppable({ id: group.status });
  return (
    <section className="column" aria-label={`${STATUS_LABEL[group.status]}, ${group.issues.length} issues`} data-over={isOver}>
      <h2 className="column-head">
        <StatusIcon status={group.status} />
        <span>{STATUS_LABEL[group.status]}</span>
        <span className="group-count">{group.issues.length}</span>
      </h2>
      <SortableContext items={group.issues.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <ul className="cards" ref={setNodeRef}>
          {group.issues.map((issue) => (
            <SortableCard key={issue.id} issue={issue} />
          ))}
        </ul>
      </SortableContext>
    </section>
  );
}

function SortableCard({ issue }: { issue: Issue }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: issue.id });
  const style = {
    transform: transform ? `translate3d(${Math.round(transform.x)}px, ${Math.round(transform.y)}px, 0)` : undefined,
    transition,
  };
  return (
    <li ref={setNodeRef} style={style} data-dragging={isDragging} {...attributes} {...listeners} className="card-slot">
      <Card issue={issue} />
    </li>
  );
}

function Card({ issue, overlay = false }: { issue: Issue; overlay?: boolean }) {
  const { ui } = useStoreApis();
  const actions = useActions();
  const focused = useUi((s) => s.focusedId === issue.id);
  const assignee = useWorkspace((s) => (issue.assigneeId ? s.ws.members[issue.assigneeId] ?? null : null));
  const labels = useWorkspace((s) => s.ws.labels);
  return (
    <article
      className="card"
      data-overlay={overlay}
      data-focused={focused}
      data-issue-id={overlay ? undefined : issue.id}
      tabIndex={-1}
      onMouseEnter={() => ui.getState().setFocused(issue.id)}
      onFocus={() => ui.getState().setFocused(issue.id)}
      onClick={() => actions.openIssue(issue.key)}
    >
      <div className="card-top">
        <span className="row-key">{issue.key}</span>
        <Avatar member={assignee} size={16} />
      </div>
      <p className="card-title">{issue.title}</p>
      <div className="card-meta">
        <PriorityIcon priority={issue.priority} />
        {issue.labelIds.map((id) =>
          labels[id] ? (
            <span key={id} className="label-chip">
              <LabelDot hue={labels[id].hue} />
              {labels[id].name}
            </span>
          ) : null,
        )}
      </div>
    </article>
  );
}
