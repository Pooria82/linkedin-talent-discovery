import type { MouseEvent, ReactNode } from 'react';
import { cn } from '../../lib/helpers/cn';

export type SkillPillTone = 'default' | 'soft' | 'matched';

interface SkillPillProps {
  children: ReactNode;
  tone?: SkillPillTone;
  pressed?: boolean;
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
  title?: string;
  ariaLabel?: string;
  className?: string;
}

/**
 * Single reusable skill pill primitive for both interactive filter chips
 * (ProfileCard / ProfileTable) and read-only display chips (Studio / Drawer / Shortlist).
 */
export function SkillPill({
  children,
  tone = 'default',
  pressed,
  onClick,
  title,
  ariaLabel,
  className,
}: SkillPillProps) {
  const classes = cn(
    'skill',
    tone === 'soft' && 'skill--sage-soft',
    tone === 'matched' && 'skill--solid-sage',
    className,
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={classes}
        aria-pressed={pressed}
        aria-label={ariaLabel}
        title={title}
        onClick={onClick}
      >
        {children}
      </button>
    );
  }

  return <span className={classes}>{children}</span>;
}
