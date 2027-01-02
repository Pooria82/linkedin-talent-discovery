import type { ReactNode } from 'react';
import { cn } from '../../lib/helpers/cn';

interface BadgeProps {
  children: ReactNode;
  tone?: 'default' | 'cad' | 'sage' | 'iris';
  className?: string;
}

export function Badge({ children, tone = 'default', className }: BadgeProps) {
  const toneClass =
    tone === 'cad' ? 'badge-cad' : tone === 'sage' ? 'badge-sage' : tone === 'iris' ? 'badge-blue' : '';
  return <span className={cn('badge', toneClass, className)}>{children}</span>;
}
