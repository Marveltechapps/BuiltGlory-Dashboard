import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../ui/Icon';
import { duration } from '../../lib/careFormat';
import type { CareAlert } from '../../types/care';
import { Pill } from './CareUi';
import { useCareAlerts, useNow } from './careStore';
import s from './CareAlertBanner.module.css';

/** Overdue and due-soon SLA items of the given kinds, with a link to SLA & Escalation. Renders nothing when all are on time. */
export function CareAlertBanner({ kinds, title }: { kinds: CareAlert['kind'][]; title: string }) {
  const alerts = useCareAlerts(kinds);
  const now = useNow(30_000);
  const [open, setOpen] = useState(false);
  const breached = alerts.filter((a) => a.breached);
  const risk = alerts.filter((a) => a.atRisk);
  if (breached.length === 0 && risk.length === 0) return null;
  const list = [...breached, ...risk];
  const shown = open ? list : list.slice(0, 3);
  return (
    <div className={[s.banner, breached.length ? s.breached : ''].join(' ')} role="status">
      <div className={s.head}>
        <p className={s.title}>
          <Icon name="alert-triangle" size={16} />
          {title}: {breached.length > 0 && `${breached.length} overdue`}
          {breached.length > 0 && risk.length > 0 && ' · '}
          {risk.length > 0 && `${risk.length} due soon`}
        </p>
        <Link to="/admin/settings/sla" className={s.sla}>SLA &amp; escalation</Link>
      </div>
      <ul className={s.list}>
        {shown.map((a) => {
          const left = new Date(a.dueAt).getTime() - now;
          return (
            <li key={a.id} className={s.row}>
              <Link to={a.route} className={s.rowLink}>{a.title}</Link>
              <span className={s.meta}>
                <Pill tone={a.breached ? 'red' : 'amber'}>{a.breached ? `Overdue ${duration(left)}` : `${duration(left)} left`}</Pill>
                {a.escalation?.toName && (
                  <span className={s.esc}><Icon name="arrow-up-right" size={12} /> {a.escalation.toName}</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      {list.length > 3 && (
        <button type="button" className={s.more} onClick={() => setOpen((o) => !o)}>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={12} />
          {open ? 'Show less' : `Show ${list.length - 3} more`}
        </button>
      )}
    </div>
  );
}
