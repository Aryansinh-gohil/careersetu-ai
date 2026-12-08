import { cn } from '../../utils/security.js';

export function Card({ children, className = '', ...props }) {
  return (
    <div
      className={cn(
        'rounded-xl border border-border bg-surface text-ink',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className = '' }) {
  return <div className={cn('px-4 pt-4 pb-2 flex items-start justify-between gap-3', className)}>{children}</div>;
}

export function CardTitle({ children, className = '' }) {
  return <h3 className={cn('text-sm font-semibold text-ink leading-5', className)}>{children}</h3>;
}

export function CardContent({ children, className = '' }) {
  return <div className={cn('px-4 pb-4', className)}>{children}</div>;
}
