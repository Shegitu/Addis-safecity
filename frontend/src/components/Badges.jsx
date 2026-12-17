import { useTranslation } from 'react-i18next';
import {
  Send, Search, CheckCircle2, Users, Siren, CheckCheck, XCircle, AlertOctagon, RotateCcw, Ban,
  ChevronDown, Minus, ChevronUp, AlertTriangle, Flame, Waves, Car, TrafficCone, Building2, HeartPulse,
  Construction, LightbulbOff, Trash2, Wind, Wrench, FlaskConical,
} from 'lucide-react';
import { STATUS_COLORS, PRIORITY_COLORS, ROLE_COLORS, ASSIGNMENT_COLORS } from '../constants/colors';
import { categoryName } from '../i18n';

const STATUS_ICONS = { SUBMITTED: Send, UNDER_VERIFICATION: Search, VERIFIED: CheckCircle2, ASSIGNED: Users, RESPONDING: Siren, RESOLVED: CheckCheck, REJECTED: XCircle, UNABLE_TO_RESOLVE: AlertOctagon, REOPENED: RotateCcw, CANCELLED: Ban };
const PRIORITY_ICONS = { LOW: ChevronDown, MEDIUM: Minus, HIGH: ChevronUp, CRITICAL: AlertTriangle };
export const CATEGORY_ICONS = { flame: Flame, waves: Waves, car: Car, 'traffic-cone': TrafficCone, 'building-2': Building2, 'heart-pulse': HeartPulse, construction: Construction, 'lightbulb-off': LightbulbOff, 'trash-2': Trash2, wind: Wind, wrench: Wrench, 'alert-triangle': AlertTriangle };

// Text stays in the theme foreground colour (guaranteed contrast); colour lives in the tint, border and icon.
// Colour is never the only signal: every badge carries an icon and a label.
function Pill({ color, icon: Icon, children, strike, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm font-bold ${strike ? 'line-through decoration-2' : ''} ${className}`}
      style={{ backgroundColor: `${color}22`, borderColor: `${color}99` }}>
      {Icon && <Icon className="h-4 w-4 shrink-0" style={{ color }} aria-hidden="true" />}
      <span>{children}</span>
    </span>
  );
}

export function StatusBadge({ status }) {
  const { t } = useTranslation();
  return <Pill color={STATUS_COLORS[status] || '#64748B'} icon={STATUS_ICONS[status]} strike={status === 'REJECTED'}>{t(`status.${status}`)}</Pill>;
}
export function AssignmentBadge({ status }) {
  const { t } = useTranslation();
  return <Pill color={ASSIGNMENT_COLORS[status] || '#64748B'}>{t(`assignmentStatus.${status}`)}</Pill>;
}
export function PriorityBadge({ priority }) {
  const { t } = useTranslation();
  return <Pill color={PRIORITY_COLORS[priority] || '#64748B'} icon={PRIORITY_ICONS[priority]}>{t(`priority.${priority}`)}</Pill>;
}
export function RoleBadge({ role }) {
  const { t } = useTranslation();
  return <Pill color={ROLE_COLORS[role] || '#64748B'}>{t(`roles.${role}`)}</Pill>;
}
export function CategoryBadge({ category }) {
  const { i18n } = useTranslation();
  if (!category) return null;
  const Icon = CATEGORY_ICONS[category.icon] || AlertTriangle;
  return <Pill color={category.color || '#64748B'} icon={Icon}>{categoryName(category, i18n.language)}</Pill>;
}
export function CategoryIcon({ category, className = 'h-5 w-5' }) {
  const Icon = CATEGORY_ICONS[category?.icon] || AlertTriangle;
  return <Icon className={className} style={{ color: category?.color }} aria-hidden="true" />;
}
export function SampleTag() {
  const { t } = useTranslation();
  return (
    <span title={t('common.sampleHelp')} className="inline-flex items-center gap-1 rounded border border-dashed border-warning px-2 py-0.5 text-xs font-bold text-warning">
      <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />{t('common.sample')}
    </span>
  );
}
