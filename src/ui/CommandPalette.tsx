import { Command } from 'cmdk';
import { Check } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { displayKeys, SHORTCUTS, type ShortcutId } from '../keys/keymap';
import { matchesQuery } from '../model/query';
import { PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL, type Issue } from '../model/types';
import { useStoreApis, useUi, useWorkspace } from '../store/context';
import type { PickerKind } from '../store/ui';
import { Avatar, Kbd, LabelDot, PriorityIcon, StatusIcon } from './glyphs';
import { useActions } from './useActions';

const PICKER_TITLE: Record<PickerKind, string> = {
  status: 'Change status…',
  priority: 'Change priority…',
  assignee: 'Assign to…',
  label: 'Change labels…',
};

function shortcutFor(id: ShortcutId): ReactNode {
  const def = SHORTCUTS.find((s) => s.id === id);
  if (!def) return null;
  return (
    <span className="cmd-keys">
      {displayKeys(def.keys).map((k) => (
        <Kbd key={k}>{k}</Kbd>
      ))}
    </span>
  );
}

export function CommandPalette() {
  const { ui, workspace } = useStoreApis();
  const palette = useUi((s) => s.palette);
  const ws = useWorkspace((s) => s.ws);
  const actions = useActions();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [search, setSearch] = useState('');

  const close = () => {
    setSearch('');
    ui.getState().closePalette();
  };
  const run = (fn: () => void) => () => {
    close();
    fn();
  };
  const targets = palette.targetIds.filter((id) => ws.issues[id]);
  const targetIssues = targets.map((id) => ws.issues[id]);
  const all = <T,>(pred: (i: Issue) => T) => targetIssues.length > 0 && targetIssues.every((i) => pred(i));

  const issueMatches = search.trim()
    ? Object.values(ws.issues)
        .filter((i) => matchesQuery(i, search))
        .slice(0, 8)
    : [];

  const placeholder = palette.picker
    ? `${PICKER_TITLE[palette.picker]} ${targets.length > 1 ? `(${targets.length} issues)` : ws.issues[targets[0]]?.key ?? ''}`
    : 'Type a command or search issues…';

  return (
    <Command.Dialog
      open={palette.open}
      onOpenChange={(open) => (open ? ui.getState().openPalette() : close())}
      label={palette.picker ? PICKER_TITLE[palette.picker] : 'Command menu'}
      className="palette"
      overlayClassName="overlay"
      contentClassName="palette-content"
      shouldFilter
      loop
    >
      <Command.Input value={search} onValueChange={setSearch} placeholder={placeholder} autoFocus />
      <Command.List className="palette-list">
        <Command.Empty className="palette-empty">No results</Command.Empty>

        {palette.picker === 'status' &&
          STATUSES.map((s) => (
            <Command.Item key={s} value={STATUS_LABEL[s]} onSelect={run(() => actions.update(targets, { status: s }))}>
              <StatusIcon status={s} />
              {STATUS_LABEL[s]}
              {all((i) => i.status === s) && <Check size={14} className="cmd-check" aria-label="current" />}
            </Command.Item>
          ))}

        {palette.picker === 'priority' &&
          PRIORITIES.map((p) => (
            <Command.Item key={p} value={PRIORITY_LABEL[p]} onSelect={run(() => actions.update(targets, { priority: p }))}>
              <PriorityIcon priority={p} />
              {PRIORITY_LABEL[p]}
              {all((i) => i.priority === p) && <Check size={14} className="cmd-check" aria-label="current" />}
            </Command.Item>
          ))}

        {palette.picker === 'assignee' && (
          <>
            <Command.Item value="Unassigned" onSelect={run(() => actions.update(targets, { assigneeId: null }))}>
              <Avatar member={null} size={16} />
              Unassigned
              {all((i) => i.assigneeId === null) && <Check size={14} className="cmd-check" aria-label="current" />}
            </Command.Item>
            {Object.values(ws.members).map((m) => (
              <Command.Item key={m.id} value={m.name} onSelect={run(() => actions.update(targets, { assigneeId: m.id }))}>
                <Avatar member={m} size={16} />
                {m.name}
                {all((i) => i.assigneeId === m.id) && <Check size={14} className="cmd-check" aria-label="current" />}
              </Command.Item>
            ))}
          </>
        )}

        {palette.picker === 'label' &&
          Object.values(ws.labels).map((l) => (
            // Labels toggle in place so several can be set without reopening the menu.
            <Command.Item key={l.id} value={l.name} onSelect={() => actions.toggleLabel(targets, l.id)}>
              <LabelDot hue={l.hue} />
              {l.name}
              {all((i) => i.labelIds.includes(l.id)) && <Check size={14} className="cmd-check" aria-label="applied" />}
            </Command.Item>
          ))}

        {palette.picker === null && (
          <>
            {issueMatches.length > 0 && (
              <Command.Group heading="Issues">
                {issueMatches.map((i) => (
                  <Command.Item key={i.id} value={`${i.key} ${i.title}`} onSelect={run(() => actions.openIssue(i.key))}>
                    <StatusIcon status={i.status} />
                    <span className="row-key">{i.key}</span>
                    <span className="cmd-title">{i.title}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
            <Command.Group heading="Issue">
              <Command.Item value="Create new issue" onSelect={run(() => ui.getState().setCreateOpen(true))}>
                Create new issue {shortcutFor('create')}
              </Command.Item>
              {(['status', 'priority', 'assignee', 'label'] as const).map((kind) => (
                <Command.Item
                  key={kind}
                  value={PICKER_TITLE[kind]}
                  onSelect={() => {
                    const ids = actions.targets();
                    if (ids.length === 0) {
                      close();
                      workspace.getState().notify({ tone: 'info', text: 'Focus or open an issue first' });
                      return;
                    }
                    setSearch('');
                    ui.getState().openPalette(kind, ids);
                  }}
                >
                  {PICKER_TITLE[kind]} {shortcutFor(kind)}
                </Command.Item>
              ))}
            </Command.Group>
            <Command.Group heading="Navigation">
              <Command.Item value="Go to list" onSelect={run(() => navigate({ pathname: '/', search: params.toString() }))}>
                Go to list {shortcutFor('goList')}
              </Command.Item>
              <Command.Item
                value="Go to board"
                onSelect={run(() => navigate({ pathname: '/board', search: params.toString() }))}
              >
                Go to board {shortcutFor('goBoard')}
              </Command.Item>
              <Command.Item
                value="Search issues"
                onSelect={run(() => document.querySelector<HTMLInputElement>('#search')?.focus())}
              >
                Search issues {shortcutFor('search')}
              </Command.Item>
            </Command.Group>
            <Command.Group heading="General">
              <Command.Item value="Undo" onSelect={run(() => workspace.getState().undo())}>
                Undo {shortcutFor('undo')}
              </Command.Item>
              <Command.Item value="Redo" onSelect={run(() => workspace.getState().redo())}>
                Redo {shortcutFor('redo')}
              </Command.Item>
              <Command.Item value="Keyboard shortcuts help" onSelect={run(() => ui.getState().setHelpOpen(true))}>
                Keyboard shortcuts {shortcutFor('help')}
              </Command.Item>
            </Command.Group>
          </>
        )}
      </Command.List>
    </Command.Dialog>
  );
}
