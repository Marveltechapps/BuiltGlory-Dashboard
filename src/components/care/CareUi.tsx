import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon, type IconName } from '../ui/Icon';
import { duration, durationShort } from '../../lib/careFormat';
import type { PillTone } from '../../types/care';
import { useNow } from './careStore';
import s from './CareUi.module.css';

const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ');
export const toneClass = (tone: PillTone) => s[`t-${tone}`];
export const iconToneClass = (tone: PillTone) => s[`i-${tone}`];

export const inputClass = s.input;
export const selectClass = cx(s.input, s.select);
export const textareaClass = s.textarea;

export function Pill({ tone = 'slate', children, className, icon, pulse }: { tone?: PillTone; children: ReactNode; className?: string; icon?: IconName; pulse?: boolean }) {
  return (
    <span className={cx(s.pill, toneClass(tone), pulse && s.pulse, className)}>
      {icon && <Icon name={icon} size={12} />}
      {children}
    </span>
  );
}

export function CareCard({
  icon,
  tone = 'blue',
  title,
  subtitle,
  actions,
  children,
  className,
  bodyClassName,
  id,
}: {
  icon?: IconName;
  tone?: PillTone;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
}) {
  return (
    <div className={cx(s.card, className)} id={id}>
      <div className={s.cardHead}>
        <div className={s.cardHeadMain}>
          {icon && (
            <span className={cx(s.cardIcon, iconToneClass(tone))}>
              <Icon name={icon} size={18} />
            </span>
          )}
          <div className={s.minW0}>
            <h3 className={s.cardTitle}>{title}</h3>
            {subtitle && <p className={s.cardSub}>{subtitle}</p>}
          </div>
        </div>
        {actions && <div className={s.cardActions}>{actions}</div>}
      </div>
      {children !== undefined && <div className={cx(s.cardBody, s.stack, bodyClassName)}>{children}</div>}
    </div>
  );
}

export function Field({ label, hint, children, className, htmlFor }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string; htmlFor?: string }) {
  return (
    <div className={cx(s.field, className)}>
      <label htmlFor={htmlFor} className={s.label}>{label}</label>
      {children}
      {hint && <p className={s.hint}>{hint}</p>}
    </div>
  );
}

export function KV({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className={s.minW0}>
      <dt className={s.kvLabel}>{label}</dt>
      <dd className={s.kvValue}>{children}</dd>
    </div>
  );
}

export function Switch({ checked, onChange, label, description, disabled, id }: { checked: boolean; onChange: (next: boolean) => void; label: ReactNode; description?: ReactNode; disabled?: boolean; id?: string }) {
  return (
    <div className={s.switchRow}>
      <div className={s.minW0}>
        <p id={id ? `${id}-label` : undefined} className={s.switchLabel}>{label}</p>
        {description && <p className={s.switchDesc}>{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id ? `${id}-label` : undefined}
        aria-label={id ? undefined : typeof label === 'string' ? label : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx(s.switch, checked && s.switchOn)}
      >
        <span className={s.knob} />
      </button>
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label, size = 'md' }: { value: T; options: { key: T; label: ReactNode }[]; onChange: (v: T) => void; label: string; size?: 'sm' | 'md' }) {
  return (
    <div role="radiogroup" aria-label={label} className={s.seg}>
      {options.map((o) => (
        <button key={o.key} type="button" role="radio" aria-checked={value === o.key} onClick={() => onChange(o.key)} className={cx(s.segBtn, size === 'sm' ? s.segSm : s.segMd, value === o.key && s.segOn)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Tabs<T extends string>({ value, tabs, onChange, label }: { value: T; tabs: { key: T; label: ReactNode; count?: number; tone?: 'red' }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className={s.tabs}>
      {tabs.map((t) => (
        <button key={t.key} type="button" role="tab" aria-selected={value === t.key} onClick={() => onChange(t.key)} className={cx(s.tab, value === t.key && s.tabOn)}>
          {t.label}
          {t.count !== undefined && <span className={cx(s.tabCount, t.tone === 'red' && t.count > 0 && s.tabCountRed)}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Live SLA countdown. Stops when `doneAt` is set. */
export function SlaChip({ startAt, windowMs, doneAt, compact }: { startAt: string | null | undefined; windowMs: number; doneAt?: string | null; compact?: boolean }) {
  const now = useNow(15_000);
  if (!startAt) return null;
  const due = new Date(startAt).getTime() + windowMs;
  if (doneAt) {
    const took = new Date(doneAt).getTime() - new Date(startAt).getTime();
    const met = new Date(doneAt).getTime() <= due;
    const late = new Date(doneAt).getTime() - due;
    return (
      <Pill tone={met ? 'green' : 'amber'} icon={met ? 'check' : 'clock'}>
        {met ? `Met · ${compact ? durationShort(took) : duration(took)}` : `Late ${compact ? durationShort(late) : `by ${duration(late)}`}`}
      </Pill>
    );
  }
  const left = due - now;
  if (left <= 0) {
    return (
      <Pill tone="red" icon="clock" pulse>
        {compact ? `Overdue ${durationShort(left)}` : `SLA overdue by ${duration(left)}`}
      </Pill>
    );
  }
  const risk = left < windowMs * 0.34;
  return (
    <Pill tone={risk ? 'amber' : 'green'} icon="clock">
      {compact ? `${durationShort(left)} left` : `${duration(left)} left of ${duration(windowMs)}`}
    </Pill>
  );
}

export function Stepper<T extends string>({ steps, current, onSelect, terminal }: { steps: { key: T; label: string }[]; current: T; onSelect?: (key: T) => void; terminal?: { label: string; tone: 'red' | 'slate' } | null }) {
  const idx = steps.findIndex((st) => st.key === current);
  return (
    <ol className={s.steps} aria-label="Progress">
      {steps.map((st, i) => {
        const done = idx > i || (idx === i && i === steps.length - 1);
        const active = idx === i && !done;
        const content = (
          <>
            <span className={cx(s.dot, done && s.dotDone, active && s.dotActive, terminal && active && (terminal.tone === 'red' ? s.dotRed : s.dotSlate))}>
              {done ? <Icon name="check" size={14} /> : terminal && active ? <Icon name="x" size={14} /> : i + 1}
            </span>
            <span className={cx(s.stepLabel, active && s.stepLabelOn)}>{terminal && active ? terminal.label : st.label}</span>
          </>
        );
        return (
          <li key={st.key} className={s.step}>
            {i > 0 && <span aria-hidden="true" className={cx(s.stepLine, idx >= i && s.stepLineOn)} />}
            {onSelect ? (
              <button type="button" onClick={() => onSelect(st.key)} className={s.stepInner} aria-current={active ? 'step' : undefined}>{content}</button>
            ) : (
              <span className={s.stepInner} aria-current={active ? 'step' : undefined}>{content}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function EmptyNote({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className={s.empty}>
      <p>{children}</p>
      {action}
    </div>
  );
}

export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const show = useCallback((m: string) => {
    setMsg(m);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(null), 2600);
  }, []);
  const node = msg ? <div role="status" className={s.toast}>{msg}</div> : null;
  return [node, show] as const;
}

export function CareModal({ title, onClose, children, footer, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className={s.modalWrap}>
      <button type="button" aria-label="Close dialog" className={s.backdrop} onClick={onClose} />
      <div role="dialog" aria-modal="true" className={cx(s.dialog, wide && s.dialogWide)}>
        <div className={s.dialogHead}>
          <h3 className={s.dialogTitle}>{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className={s.dialogClose}><Icon name="x" size={16} /></button>
        </div>
        <div className={s.dialogBody}>{children}</div>
        {footer && <div className={s.dialogFoot}>{footer}</div>}
      </div>
    </div>
  );
}

/** Reads image files, downsizes them and returns small JPEG data URLs. */
export async function filesToDataUrls(files: FileList | File[], maxSide = 960): Promise<string[]> {
  const list = Array.from(files).filter((f) => f.type.startsWith('image/'));
  return Promise.all(
    list.map(
      (file) =>
        new Promise<string>((resolve) => {
          const url = URL.createObjectURL(file);
          const img = new Image();
          img.onload = () => {
            const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
            URL.revokeObjectURL(url);
            resolve(canvas.toDataURL('image/jpeg', 0.72));
          };
          img.onerror = () => resolve(url);
          img.src = url;
        }),
    ),
  );
}
