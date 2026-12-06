import { Dialog } from 'radix-ui';
import { useEffect, useRef, useState } from 'react';
import { TITLE_MAX, validateTitle } from '../model/actions';
import { PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL, type Priority, type Status } from '../model/types';
import { useStoreApis, useUi, useWorkspace } from '../store/context';
import { Kbd } from './glyphs';
import { useActions } from './useActions';

const DRAFT_KEY = 'cln.createDraft';

interface Draft {
  title: string;
  description: string;
  status: Status;
  priority: Priority;
  assigneeId: string | null;
}

const EMPTY_DRAFT: Draft = { title: '', description: '', status: 'todo', priority: 0, assigneeId: null };

function readDraft(): Draft {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    return raw ? { ...EMPTY_DRAFT, ...(JSON.parse(raw) as Partial<Draft>) } : EMPTY_DRAFT;
  } catch {
    return EMPTY_DRAFT;
  }
}

export function CreateIssueDialog() {
  const { ui } = useStoreApis();
  const open = useUi((s) => s.createOpen);
  return (
    <Dialog.Root open={open} onOpenChange={(o) => ui.getState().setCreateOpen(o)}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        {/* The form mounts on open, so its state starts from the saved draft every time. */}
        <CreateForm />
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function CreateForm() {
  const { ui } = useStoreApis();
  const members = useWorkspace((s) => s.ws.members);
  const nextKey = useWorkspace((s) => `${s.ws.teamKey}-${s.ws.nextNumber}`);
  const actions = useActions();
  const [draft, setDraft] = useState<Draft>(readDraft);
  const [error, setError] = useState<string | null>(null);
  const [createMore, setCreateMore] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  // Keep an unsent draft so closing the dialog by accident does not lose typing.
  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Draft persistence is best effort.
    }
  }, [draft]);

  const submit = () => {
    const problem = validateTitle(draft.title);
    setError(problem);
    if (problem) {
      titleRef.current?.focus();
      return;
    }
    const created = actions.createIssue({ ...draft, labelIds: [] });
    if (!created) return;
    sessionStorage.removeItem(DRAFT_KEY);
    if (createMore) {
      setDraft({ ...EMPTY_DRAFT, status: draft.status, priority: draft.priority, assigneeId: draft.assigneeId });
      titleRef.current?.focus();
    } else {
      ui.getState().setCreateOpen(false);
      actions.openIssue(created.key);
    }
  };

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  return (
        <Dialog.Content
          className="dialog create-dialog"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            titleRef.current?.focus();
          }}
        >
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                submit();
              }
            }}
          >
            <div className="dialog-head">
              <span className="row-key">{nextKey}</span>
              <Dialog.Title className="dialog-title">New issue</Dialog.Title>
            </div>
            <Dialog.Description className="visually-hidden">
              Title is required. Press Command or Control and Enter to create.
            </Dialog.Description>
            <label className="visually-hidden" htmlFor="create-title">
              Issue title
            </label>
            <input
              id="create-title"
              ref={titleRef}
              className="create-title"
              placeholder="Issue title"
              maxLength={TITLE_MAX + 20}
              value={draft.title}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'create-title-error' : undefined}
              onChange={(e) => {
                set('title', e.target.value);
                if (error) setError(validateTitle(e.target.value));
              }}
            />
            {error && (
              <p id="create-title-error" className="field-error" role="alert">
                {error}
              </p>
            )}
            <label className="visually-hidden" htmlFor="create-description">
              Description
            </label>
            <textarea
              id="create-description"
              className="create-description"
              placeholder="Add description…"
              value={draft.description}
              onChange={(e) => set('description', e.target.value)}
            />
            <div className="create-props">
              <label>
                <span className="visually-hidden">Status</span>
                <select value={draft.status} onChange={(e) => set('status', e.target.value as Status)}>
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABEL[s]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="visually-hidden">Priority</span>
                <select value={draft.priority} onChange={(e) => set('priority', Number(e.target.value) as Priority)}>
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {PRIORITY_LABEL[p]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="visually-hidden">Assignee</span>
                <select
                  value={draft.assigneeId ?? ''}
                  onChange={(e) => set('assigneeId', e.target.value || null)}
                >
                  <option value="">Unassigned</option>
                  {Object.values(members).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="dialog-foot">
              <label className="toggle">
                <input type="checkbox" checked={createMore} onChange={(e) => setCreateMore(e.target.checked)} />
                Create more
              </label>
              <Dialog.Close asChild>
                <button type="button" className="secondary-button">
                  Cancel
                </button>
              </Dialog.Close>
              <button type="submit" className="primary-button">
                Create issue <Kbd>⌘↵</Kbd>
              </button>
            </div>
          </form>
        </Dialog.Content>
  );
}
