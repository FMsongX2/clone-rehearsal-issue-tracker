import type { Member, Priority, Status } from '../model/types';
import { PRIORITY_LABEL, STATUS_LABEL } from '../model/types';

/** Status glyphs drawn for this project: a ring whose fill shows progress. */
export function StatusIcon({ status, size = 14 }: { status: Status; size?: number }) {
  const r = 5.5;
  const c = 2 * Math.PI * 2.75;
  const progress: Record<Status, number> = {
    backlog: 0,
    todo: 0,
    in_progress: 0.5,
    in_review: 0.75,
    done: 1,
    canceled: 0,
  };
  return (
    <svg
      className={`status-icon status-${status}`}
      width={size}
      height={size}
      viewBox="0 0 14 14"
      role="img"
      aria-label={STATUS_LABEL[status]}
    >
      <circle
        cx="7"
        cy="7"
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeDasharray={status === 'backlog' ? '1.4 1.6' : undefined}
      />
      {status === 'done' && (
        <>
          <circle cx="7" cy="7" r={r} fill="currentColor" />
          <path d="M4.6 7.2l1.6 1.6 3.2-3.4" fill="none" stroke="var(--bg-app)" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
      {status === 'canceled' && (
        <>
          <circle cx="7" cy="7" r={r} fill="currentColor" />
          <path d="M5 5l4 4M9 5l-4 4" stroke="var(--bg-app)" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
      {(status === 'in_progress' || status === 'in_review') && (
        <circle
          cx="7"
          cy="7"
          r="2.75"
          fill="none"
          stroke="currentColor"
          strokeWidth="5.5"
          strokeDasharray={`${c * progress[status]} ${c}`}
          transform="rotate(-90 7 7)"
        />
      )}
    </svg>
  );
}

export function PriorityIcon({ priority, size = 14 }: { priority: Priority; size?: number }) {
  const label = PRIORITY_LABEL[priority];
  if (priority === 0) {
    return (
      <svg className="priority-icon" width={size} height={size} viewBox="0 0 14 14" role="img" aria-label={label}>
        {[2, 6, 10].map((x) => (
          <rect key={x} x={x} y="6.25" width="2" height="1.5" rx="0.5" fill="currentColor" opacity="0.6" />
        ))}
      </svg>
    );
  }
  if (priority === 1) {
    return (
      <svg className="priority-icon priority-urgent" width={size} height={size} viewBox="0 0 14 14" role="img" aria-label={label}>
        <rect x="1" y="1" width="12" height="12" rx="3" fill="currentColor" />
        <rect x="6.25" y="3.5" width="1.5" height="4.5" rx="0.75" fill="var(--bg-app)" />
        <circle cx="7" cy="10" r="0.9" fill="var(--bg-app)" />
      </svg>
    );
  }
  const bars = 5 - priority; // high = 3, medium = 2, low = 1
  return (
    <svg className="priority-icon" width={size} height={size} viewBox="0 0 14 14" role="img" aria-label={label}>
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          x={1.5 + i * 4}
          y={9 - i * 3}
          width="3"
          height={3 + i * 3}
          rx="0.75"
          fill="currentColor"
          opacity={i < bars ? 1 : 0.3}
        />
      ))}
    </svg>
  );
}

export function Avatar({ member, size = 18 }: { member: Member | null; size?: number }) {
  if (!member) {
    return (
      <span className="avatar avatar-empty" style={{ width: size, height: size }} aria-label="Unassigned" role="img" />
    );
  }
  return (
    <span
      className="avatar"
      role="img"
      aria-label={member.name}
      title={member.name}
      style={{ width: size, height: size, background: `hsl(${member.hue} 55% 46%)`, fontSize: size * 0.45 }}
    >
      {member.initials}
    </span>
  );
}

export function LabelDot({ hue }: { hue: number }) {
  return <span className="label-dot" style={{ background: `hsl(${hue} 70% 58%)` }} aria-hidden="true" />;
}

export function Kbd({ children }: { children: string }) {
  return <kbd className="kbd">{children}</kbd>;
}
