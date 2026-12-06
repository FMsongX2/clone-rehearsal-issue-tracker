import { Dialog } from 'radix-ui';
import { displayKeys, SHORTCUTS } from '../keys/keymap';
import { useStoreApis, useUi } from '../store/context';
import { Kbd } from './glyphs';

const GROUPS = ['General', 'Navigation', 'Issue'] as const;

export function HelpDialog() {
  const { ui } = useStoreApis();
  const open = useUi((s) => s.helpOpen);
  return (
    <Dialog.Root open={open} onOpenChange={(o) => ui.getState().setHelpOpen(o)}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="dialog help-dialog">
          <Dialog.Title className="dialog-title">Keyboard shortcuts</Dialog.Title>
          <Dialog.Description className="dialog-sub">Single keys work when no text field is focused.</Dialog.Description>
          <div className="help-grid">
            {GROUPS.map((group) => (
              <section key={group}>
                <h3>{group}</h3>
                <dl>
                  {SHORTCUTS.filter((s) => s.group === group).map((s) => (
                    <div key={s.id} className="help-row">
                      <dt>{s.description}</dt>
                      <dd>
                        {displayKeys(s.keys).map((k, i) => (
                          <span key={k + i}>
                            {i > 0 && <span className="then">then</span>}
                            <Kbd>{k}</Kbd>
                          </span>
                        ))}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
