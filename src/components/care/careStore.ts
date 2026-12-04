import { useCallback, useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryClient } from '../../lib/queryClient';
import { careApi } from '../../services/care';
import type { CareAlert, CareEntityType, CareSettings, CareStaff, StaffRole } from '../../types/care';

/* Shared ['care', …] query cache so list rows, detail panels and tiles stay in sync without prop plumbing.
   A failed request (endpoint not served yet) leaves an empty value, so screens show their empty states. */

const KEYS = {
  ext: (type: CareEntityType) => ['care', 'ext', type] as const,
  staff: ['care', 'staff'] as const,
  settings: ['care', 'settings'] as const,
  alerts: ['care', 'alerts'] as const,
};

const soft = <T,>(p: Promise<T>, fallback: T) => p.then((x) => x ?? fallback).catch(() => fallback);

export function refreshAlerts() {
  return queryClient.invalidateQueries({ queryKey: KEYS.alerts });
}

export function useCareMap<T>(type: CareEntityType): Record<string, T> {
  const { data } = useQuery({ queryKey: KEYS.ext(type), queryFn: () => soft(careApi.extMap<T>(type), {} as Record<string, T>), staleTime: 60_000 });
  return (data ?? {}) as Record<string, T>;
}

export function useCareRecord<T extends object>(type: CareEntityType, id: string | undefined | null) {
  const qc = useQueryClient();
  const { data, isSuccess } = useQuery({ queryKey: KEYS.ext(type), queryFn: () => soft(careApi.extMap<T>(type), {} as Record<string, T>), staleTime: 60_000 });
  const map = (data ?? {}) as Record<string, T>;
  const record = (id ? map[id] : undefined) ?? ({} as T);
  const [saving, setSaving] = useState(false);
  const save = useCallback(
    async (patch: Partial<T>) => {
      if (!id) return;
      const key = KEYS.ext(type);
      qc.setQueryData<Record<string, T>>(key, (cur = {}) => ({ ...cur, [id]: { ...(cur[id] ?? ({} as T)), ...patch } }));
      setSaving(true);
      try {
        const saved = await careApi.saveExt<T>(type, id, patch);
        qc.setQueryData<Record<string, T>>(key, (cur = {}) => ({ ...cur, [id]: saved }));
        void refreshAlerts();
      } finally {
        setSaving(false);
      }
    },
    [qc, type, id],
  );
  return { record, save, saving, ready: isSuccess };
}

export function useStaff(role?: StaffRole | StaffRole[]) {
  const { data } = useQuery({ queryKey: KEYS.staff, queryFn: () => soft(careApi.staff(), [] as CareStaff[]), staleTime: 5 * 60_000 });
  const roles = role ? [role].flat() : null;
  return (data ?? []).filter((s) => !roles || roles.includes(s.role));
}

export function staffName(id: string | null | undefined) {
  if (!id) return null;
  return queryClient.getQueryData<CareStaff[]>(KEYS.staff)?.find((s) => s.id === id)?.name ?? null;
}

export function useCareSettings() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: KEYS.settings, queryFn: () => careApi.settings().catch(() => null), staleTime: 60_000 });
  const save = useCallback(
    async (patch: Partial<CareSettings>) => {
      const saved = await careApi.saveSettings(patch);
      qc.setQueryData(KEYS.settings, saved);
      void refreshAlerts();
      return saved;
    },
    [qc],
  );
  return { settings: data ?? null, save };
}

export function useCareAlerts(kinds?: CareAlert['kind'][]) {
  const { data } = useQuery({ queryKey: KEYS.alerts, queryFn: () => soft(careApi.alerts(), [] as CareAlert[]), refetchInterval: 60_000 });
  const list = data ?? [];
  return kinds ? list.filter((a) => kinds.includes(a.kind)) : list;
}

/** Re-renders every `ms` so SLA countdowns stay live. */
export function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(t);
  }, [ms]);
  return now;
}
