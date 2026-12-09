import { navigation, type NavSection } from './nav';

export type AdminPermission =
  | 'properties.read' | 'properties.write' | 'properties.publish'
  | 'users.read' | 'users.write' | 'users.kyc.review' | 'users.fema.review'
  | 'enquiries.read' | 'enquiries.write'
  | 'acquisitions.read' | 'acquisitions.write'
  | 'sales.read' | 'sales.write'
  | 'support.read' | 'support.write'
  | 'admin.access.manage' | 'audit.read'
  | 'visits.read' | 'visits.write'
  | 'nri.read' | 'nri.write' | 'nri.quote' | 'maintenance.jobs'
  | 'content.write' | 'monitoring.read' | 'monitoring.write' | 'leads.organic';

export const ALL_PERMISSIONS: AdminPermission[] = [
  'properties.read', 'properties.write', 'properties.publish', 'users.read', 'users.write', 'users.kyc.review', 'users.fema.review',
  'enquiries.read', 'enquiries.write', 'acquisitions.read', 'acquisitions.write', 'sales.read', 'sales.write', 'support.read', 'support.write',
  'admin.access.manage', 'audit.read', 'visits.read', 'visits.write', 'nri.read', 'nri.write', 'nri.quote', 'maintenance.jobs',
  'content.write', 'monitoring.read', 'monitoring.write', 'leads.organic',
];

export const ROLES = [
  'super_admin', 'admin', 'operations', 'support', 'sales_manager', 'sales_executive', 'relationship_manager', 'designer',
  'senior_advisor', 'nri_rm', 'maintenance_coordinator', 'technician_vendor', 'content_editor', 'monitoring_operator', 'organic_advisor',
] as const;

export const DEFAULT_ROLE_PERMISSIONS: Record<string, AdminPermission[]> = {
  super_admin: ALL_PERMISSIONS,
  admin: ALL_PERMISSIONS.filter((p) => p !== 'admin.access.manage'),
  operations: ['nri.read', 'properties.read', 'properties.write', 'enquiries.read', 'enquiries.write', 'acquisitions.read', 'acquisitions.write', 'support.read', 'support.write'],
  support: ['users.read', 'support.read', 'support.write'],
  sales_manager: ['properties.read', 'enquiries.read', 'enquiries.write', 'sales.read', 'sales.write', 'visits.read', 'visits.write'],
  sales_executive: ['properties.read', 'enquiries.read', 'enquiries.write', 'sales.read', 'sales.write'],
  relationship_manager: ['users.read', 'users.write', 'users.kyc.review', 'users.fema.review', 'support.read', 'support.write', 'sales.read', 'nri.read', 'nri.write'],
  designer: ['support.read', 'support.write'],
  senior_advisor: ['properties.read', 'enquiries.read', 'enquiries.write', 'visits.read', 'visits.write', 'users.read'],
  nri_rm: ['nri.read', 'nri.write', 'nri.quote', 'enquiries.read', 'enquiries.write', 'visits.read', 'visits.write', 'users.read', 'users.write', 'users.fema.review'],
  maintenance_coordinator: ['nri.read', 'nri.write', 'maintenance.jobs'],
  technician_vendor: ['maintenance.jobs'],
  /** Edits the Organic page and Built Glory Bytes. */
  content_editor: ['content.write'],
  /** Devices, readings, healthy ranges and alerts. */
  monitoring_operator: ['monitoring.read', 'monitoring.write'],
  /** Organic construction advisor: organic leads only. */
  organic_advisor: ['enquiries.read', 'enquiries.write', 'leads.organic'],
};

const SECTION_PERMISSIONS: Record<string, AdminPermission[]> = {
  enquiries: ['enquiries.read'], livechat: ['support.read'], acquisition: ['acquisitions.read'], sales: ['sales.read'], properties: ['properties.read'], users: ['users.read'],
  nri: ['nri.read', 'maintenance.jobs'], site: ['properties.write', 'admin.access.manage'], content: ['content.write', 'admin.access.manage'], monitoring: ['monitoring.read'],
  reports: ['sales.read', 'audit.read'], tools: ['properties.write', 'support.write', 'admin.access.manage'], admin: ['support.read', 'admin.access.manage', 'audit.read'],
};

const PATH_RULES: Array<[RegExp, AdminPermission[]]> = [
  [/^\/admin\/overview$/, []], [/^\/admin\/enquiries/, ['enquiries.read']], [/^\/admin\/visits/, ['visits.read', 'enquiries.read']], [/^\/admin\/callbacks/, ['enquiries.read']],
  [/^\/admin\/acquisition/, ['acquisitions.read']], [/^\/admin\/sales/, ['sales.read']], [/^\/admin\/properties\/(?:add|upload|categories|photos)/, ['properties.write']],
  [/^\/admin\/nri\/operations/, ['nri.read', 'maintenance.jobs']], [/^\/admin\/nri/, ['nri.read']], [/^\/admin\/site/, ['properties.write', 'admin.access.manage']],
  [/^\/admin\/content/, ['content.write', 'admin.access.manage']], [/^\/admin\/monitoring/, ['monitoring.read']],
  [/^\/admin\/properties/, ['properties.read']], [/^\/admin\/users/, ['users.read']], [/^\/admin\/reports\/acquisition/, ['acquisitions.read']], [/^\/admin\/reports\/export/, ['audit.read']], [/^\/admin\/reports/, ['sales.read']],
  [/^\/admin\/tools/, ['properties.write', 'support.write', 'admin.access.manage']], [/^\/admin\/settings\/access/, ['admin.access.manage']],
  [/^\/admin\/settings\/audit/, ['audit.read']], [/^\/admin\/settings\/feedback/, ['support.read']], [/^\/admin\/settings\/legal/, ['support.write']],
  [/^\/admin\/settings\/support/, ['support.read']], [/^\/admin\/live-chat/, ['support.read']], [/^\/admin\/settings\/general/, ['admin.access.manage']], [/^\/admin\/settings\/sla/, ['admin.access.manage', 'audit.read']],
];

export interface PermissionSubject {
  role: string;
  permissions?: string[];
}

export function grantedPermissions(admin: PermissionSubject | null | undefined): Set<string> {
  if (!admin) return new Set();
  if (admin.role === 'super_admin') return new Set(ALL_PERMISSIONS);
  const explicit = admin.permissions ?? [];
  return new Set(explicit.length ? explicit : DEFAULT_ROLE_PERMISSIONS[admin.role] ?? []);
}

export function hasAny(admin: PermissionSubject | null | undefined, list: AdminPermission[] = []): boolean {
  if (!list.length) return true;
  if (admin?.role === 'super_admin') return true;
  const g = grantedPermissions(admin);
  return list.some((p) => g.has(p));
}

/** Roles with limited access (outside technicians and vendors) only see pages their permissions name. */
const LIMITED_ACCESS_ROLES = new Set(['technician_vendor']);
/** Roles that only work organic leads: Overview, Buy Enquiries and Callbacks. */
const ORGANIC_ONLY_ROLES = new Set(['organic_advisor']);
const ORGANIC_ONLY_PATHS = [/^\/admin\/overview$/, /^\/admin\/enquiries\/buy(?:\/|$)/, /^\/admin\/enquiries\/callbacks$/, /^\/admin\/callbacks\//];

export const isOrganicOnly = (admin: PermissionSubject | null | undefined) => Boolean(admin && ORGANIC_ONLY_ROLES.has(admin.role));

export function isPathAllowed(admin: PermissionSubject | null | undefined, path: string) {
  const required = PATH_RULES.find(([re]) => re.test(path))?.[1] ?? [];
  if (!required.length && admin && LIMITED_ACCESS_ROLES.has(admin.role)) return false;
  if (isOrganicOnly(admin) && !ORGANIC_ONLY_PATHS.some((re) => re.test(path))) return false;
  return hasAny(admin, required);
}

export function allowedSections(admin: PermissionSubject | null | undefined): NavSection[] {
  return navigation
    .filter((s) => hasAny(admin, SECTION_PERMISSIONS[s.id] ?? []))
    .map((s) => ({ ...s, tabs: s.tabs.filter((t) => isPathAllowed(admin, t.path)) }))
    .filter((s) => s.tabs.length > 0);
}

export const firstAllowedPath = (admin: PermissionSubject | null | undefined) => allowedSections(admin)[0]?.tabs[0]?.path ?? '/admin/overview';
