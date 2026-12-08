import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/security.js';

const VARIANT_CLASSES = {
  primary: 'bg-accent text-accent-foreground hover:bg-accent-hover border border-transparent',
  secondary: 'bg-surface-elevated text-ink hover:bg-surface-hover border border-border',
  ghost: 'bg-transparent text-ink-secondary hover:text-ink hover:bg-surface-hover border border-transparent',
  danger: 'bg-status-danger/15 text-status-danger hover:bg-status-danger/25 border border-status-danger/30',
};

const SIZE_CLASSES = {
  sm: 'h-8 px-3 text-xs rounded-md',
  md: 'h-9 px-4 text-sm rounded-lg',
  lg: 'h-10 px-5 text-sm rounded-lg',
  icon: 'h-9 w-9 p-0 rounded-lg',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50 disabled:pointer-events-none select-none',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
