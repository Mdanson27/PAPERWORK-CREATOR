// src/components/PlanBadge.jsx
import React from 'react';

/**
 * Tiny, accessible tier badge shown in the header and elsewhere.
 * - Supports plans: basic | standard | premium | exclusive
 * - Status override: deactivated (turns badge red + “DEACTIVATED” label)
 * - Sizes: xs | sm | md | lg
 * - Optional `titleText` to customize tooltip
 */

const PLAN_META = {
  basic:     { color: '#6B7280', bg: '#F3F4F6', icon: '●', label: 'BASIC' },
  standard:  { color: '#3B82F6', bg: '#EFF6FF', icon: '★', label: 'STANDARD' },
  premium:   { color: '#F59E0B', bg: '#FFFBEB', icon: '⭐', label: 'PREMIUM' },
  exclusive: { color: '#8B5CF6', bg: '#F5F3FF', icon: '👑', label: 'EXCLUSIVE' }
};

const STATUS_META = {
  deactivated: { color: '#EF4444', bg: '#FEF2F2', label: 'DEACTIVATED', icon: '⛔' }
};

const SIZE_META = {
  xs: { pad: '2px 6px',   font: 10, dot: 6, gap: 6 },
  sm: { pad: '3px 8px',   font: 11, dot: 7, gap: 6 },
  md: { pad: '6px 10px',  font: 12, dot: 8, gap: 8 },
  lg: { pad: '8px 12px',  font: 13, dot: 9, gap: 8 }
};

function PlanBadge({
  plan = 'basic',
  status = 'active',
  size = 'sm',
  titleText,
  className,
  style
}) {
  const sz = SIZE_META[size] || SIZE_META.sm;

  const activeMeta =
    status === 'deactivated'
      ? STATUS_META.deactivated
      : PLAN_META[plan] || PLAN_META.basic;

  const label =
    status === 'deactivated'
      ? STATUS_META.deactivated.label
      : (PLAN_META[plan]?.label || 'BASIC');

  const icon =
    status === 'deactivated'
      ? STATUS_META.deactivated.icon
      : (PLAN_META[plan]?.icon || '●');

  const color = activeMeta.color;
  const bg = activeMeta.bg;

  const title =
    titleText ||
    (status === 'deactivated'
      ? 'Account is deactivated'
      : `Current plan: ${label}`);

  return (
    <span
      role="status"
      aria-label={label}
      data-plan={plan}
      data-status={status}
      title={title}
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: sz.gap,
        padding: sz.pad,
        borderRadius: 999,
        fontWeight: 800,
        fontSize: sz.font,
        letterSpacing: '.3px',
        background: bg,
        color,
        border: `1px solid ${color}33`,
        lineHeight: 1,
        boxShadow:
          status === 'deactivated'
            ? 'inset 0 0 0 1px #ef444480'
            : (plan === 'exclusive' ? '0 0 0 2px #8b5cf61a' : 'none'),
        ...style
      }}
    >
      {/* dot/icon */}
      <span
        aria-hidden="true"
        style={{
          width: sz.dot,
          height: sz.dot,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: sz.font,
          lineHeight: 1,
          color
        }}
      >
        {icon}
      </span>
      {label}
    </span>
  );
}

export default React.memo(PlanBadge);
