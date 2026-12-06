import { Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { validateTitle } from '../model/actions';
import { PRIORITY_LABEL, STATUS_LABEL, type Issue } from '../model/types';
import { useStoreApis, useWorkspace } from '../store/context';
import type { PickerKind } from '../store/ui';
import { Avatar, Kbd, LabelDot, PriorityIcon, StatusIcon } from './glyphs';
import { useActions } from './useActions';

const timeFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });

export function IssuePanel({ issue, missingKey }: { issue: Issue | null; missingKey: string | null }) {
  const actions = useActions();
  const open = Boolean(issue || missingKey);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (open) headingRef.current?.focus({ preventScroll: true });
  }, [open, issue?.id]);

  return (
    <aside className="panel" data-open={open} aria-hidden={!open} aria-labelledby="panel-heading" inert={!open}>
      {missingKey && !issue && (
        <div className="panel-body">
          <div className="panel-head">
            <h2 id="panel-heading" ref={headingRef} tabIndex={-1}>
              {missingKey}
            </h2>
            <CloseButton onClose={actions.closeIssue} />
          </div>
          <div className="empty" role="status">
            <h2>Issue not found</h2>
            <p>It may have been deleted, or the link has a typo.</p>
          </div>
        </div>
      )}
      {issue && <IssueDetail key={issue.id} issue={issue} headingRef={headingRef} />}
    </aside>
  );
}

function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button type="button" className="icon-button" aria-label="Close issue (Esc)" onClick={onClose}>
      <X size={16} />
    </button>
  );
}

function IssueDetail({ issue, headingRef }: { issue: Issue; headingRef: React.RefObject<HTMLHeadingElement | null> }) {
  const actions = useActions();
  const { ui } = useStoreApis();
  const members = useWorkspace((s) => s.ws.members);
  const labels = useWorkspace((s) => s.ws.labels);
  // Drafts exist only while a field is being edited; otherwise the store value shows,
  // so undo/redo and other-tab updates appear immediately.
  const [titleDraft, setTitleDraft] = useState<string | null>(null);
  const [descriptionDraft, setDescriptionDraft] = useState<string | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);
  const title = titleDraft ?? issue.title;
  const description = descriptionDraft ?? issue.description;

  const commitTitle = () => {
    if (titleDraft === null) return;
    const error = validateTitle(titleDraft);
    setTitleError(error);
    if (error) return;
    if (titleDraft.trim() !== issue.title) actions.update([issue.id], { title: titleDraft });
    setTitleDraft(null);
  };

  const pick = (kind: PickerKind) => ui.getState().openPalette(kind, [issue.id]);
  const assignee = issue.assigneeId ? members[issue.assigneeId] ?? null : null;

  return (
    <div className="panel-body">
      <div className="panel-head">
        <h2 id="panel-heading" ref={headingRef} tabIndex={-1} className="panel-key">
          {issue.key}
        </h2>
        <button
          type="button"
          className="icon-button danger"
          aria-label={`Delete ${issue.key}`}
          onClick={() => actions.remove([issue.id])}
        >
          <Trash2 size={15} />
        </button>
        <CloseButton onClose={actions.closeIssue} />
      </div>

      <label className="visually-hidden" htmlFor="detail-title">
        Title
      </label>
      <textarea
        id="detail-title"
        className="detail-title"
        rows={1}
        value={title}
        aria-invalid={Boolean(titleError)}
        aria-describedby={titleError ? 'detail-title-error' : undefined}
        onChange={(e) => {
          setTitleDraft(e.target.value);
          if (titleError) setTitleError(validateTitle(e.target.value));
        }}
        onBlur={commitTitle}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commitTitle();
          }
        }}
      />
      {titleError && (
        <p id="detail-title-error" className="field-error" role="alert">
          {titleError}
        </p>
      )}
      <label className="visually-hidden" htmlFor="detail-description">
        Description
      </label>
      <textarea
        id="detail-description"
        className="detail-description"
        placeholder="Add a description…"
        value={description}
        onChange={(e) => setDescriptionDraft(e.target.value)}
        onBlur={() => {
          if (descriptionDraft !== null && descriptionDraft !== issue.description) {
            actions.update([issue.id], { description: descriptionDraft });
          }
          setDescriptionDraft(null);
        }}
      />

      <dl className="props">
        <dt>Status</dt>
        <dd>
          <button type="button" className="prop-button" onClick={() => pick('status')}>
            <StatusIcon status={issue.status} /> {STATUS_LABEL[issue.status]} <Kbd>S</Kbd>
          </button>
        </dd>
        <dt>Priority</dt>
        <dd>
          <button type="button" className="prop-button" onClick={() => pick('priority')}>
            <PriorityIcon priority={issue.priority} /> {PRIORITY_LABEL[issue.priority]} <Kbd>P</Kbd>
          </button>
        </dd>
        <dt>Assignee</dt>
        <dd>
          <button type="button" className="prop-button" onClick={() => pick('assignee')}>
            <Avatar member={assignee} size={16} /> {assignee?.name ?? 'Unassigned'} <Kbd>A</Kbd>
          </button>
        </dd>
        <dt>Labels</dt>
        <dd>
          <button type="button" className="prop-button" onClick={() => pick('label')}>
            {issue.labelIds.length === 0 && 'Add label'}
            {issue.labelIds.map((id) =>
              labels[id] ? (
                <span key={id} className="label-chip">
                  <LabelDot hue={labels[id].hue} />
                  {labels[id].name}
                </span>
              ) : null,
            )}
            <Kbd>L</Kbd>
          </button>
        </dd>
      </dl>
      <p className="meta">
        Created {timeFormat.format(issue.createdAt)} · Updated {timeFormat.format(issue.updatedAt)}
      </p>
    </div>
  );
}
