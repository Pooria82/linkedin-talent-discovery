import type { ReactNode, SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/helpers/cn';

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  leadingIcon?: ReactNode;
  containerClassName?: string;
}

/**
 * Accessible native-select wrapper with outer CAD focus ring (never bisects icons)
 * and progressive CSS appearance: base-select dropdown theming in modern Chromium.
 */
export function Select({ leadingIcon, containerClassName, className, children, ...props }: SelectProps) {
  return (
    <span className={cn('ui-select', leadingIcon ? 'ui-select--icon' : undefined, containerClassName)}>
      {leadingIcon && (
        <span className="ui-select__lead" aria-hidden="true">
          {leadingIcon}
        </span>
      )}
      <select className={cn('ui-select__native', className)} {...props}>
        {children}
      </select>
      <ChevronDown size={13} className="ui-select__chevron" aria-hidden="true" />
    </span>
  );
}
