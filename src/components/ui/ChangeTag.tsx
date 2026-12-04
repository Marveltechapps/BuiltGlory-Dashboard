import styles from './ChangeTag.module.css';

export type ChangeKind = 'new' | 'update';

interface ChangeTagProps {
  kind: ChangeKind;
  /** Smaller pill used in the sidebar and section tab strip. */
  compact?: boolean;
  /** Inverted colours for a pill sitting on the active (blue) sidebar item. */
  active?: boolean;
  className?: string;
}

/** Marks a screen or control added ("New") or changed ("Update") in the latest release. */
export function ChangeTag({ kind, compact, active, className }: ChangeTagProps) {
  const tone = kind === 'new' ? (active ? styles.newActive : styles.new) : active ? styles.updateActive : styles.update;
  return (
    <span className={[styles.tag, compact ? styles.compact : '', tone, className ?? ''].join(' ')}>
      {kind === 'new' ? 'New' : 'Update'}
    </span>
  );
}

/** Small dot on a collapsed sidebar icon standing in for the pill. */
export function ChangeDot({ kind }: { kind: ChangeKind }) {
  return <span className={[styles.dot, kind === 'new' ? styles.dotNew : styles.dotUpdate].join(' ')} aria-hidden="true" />;
}
