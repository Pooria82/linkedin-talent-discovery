import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/helpers/cn';

type Variant = 'primary' | 'secondary' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

export function Button({ variant = 'secondary', className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cn(`btn-${variant}`, className)} {...props} />;
}
