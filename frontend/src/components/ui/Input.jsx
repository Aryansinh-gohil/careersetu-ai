import { forwardRef, useId } from 'react';
import { cn } from '../../utils/security.js';

export const Input = forwardRef(function Input(
  { label, error, helperText, className = '', id: providedId, required = false, ...props },
  ref
) {
  const autoId = useId();
  const id = providedId || autoId;

  return (
    <div className="space-y-1.5 w-full">
      {label && (
        <label htmlFor={id} className="block text-xs font-medium text-ink-secondary">
          {label}
          {required && <span className="text-status-danger ml-0.5" aria-hidden="true">*</span>}
        </label>
      )}
      <input
        ref={ref}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : helperText ? `${id}-help` : undefined}
        className={cn(
          'w-full h-9 rounded-lg border border-border bg-background px-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none disabled:opacity-50',
          error && 'border-status-danger',
          className
        )}
        {...props}
      />
      {error && (
        <p id={`${id}-error`} className="text-xs text-status-danger">
          {error}
        </p>
      )}
      {!error && helperText && (
        <p id={`${id}-help`} className="text-xs text-ink-muted">
          {helperText}
        </p>
      )}
    </div>
  );
});

export const Textarea = forwardRef(function Textarea(
  { label, error, helperText, className = '', id: providedId, required = false, ...props },
  ref
) {
  const autoId = useId();
  const id = providedId || autoId;

  return (
    <div className="space-y-1.5 w-full">
      {label && (
        <label htmlFor={id} className="block text-xs font-medium text-ink-secondary">
          {label}
          {required && <span className="text-status-danger ml-0.5" aria-hidden="true">*</span>}
        </label>
      )}
      <textarea
        ref={ref}
        id={id}
        aria-invalid={Boolean(error)}
        className={cn(
          'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none disabled:opacity-50',
          error && 'border-status-danger',
          className
        )}
        {...props}
      />
      {error && <p className="text-xs text-status-danger">{error}</p>}
      {!error && helperText && <p className="text-xs text-ink-muted">{helperText}</p>}
    </div>
  );
});

export const Select = forwardRef(function Select(
  { label, error, children, className = '', id: providedId, ...props },
  ref
) {
  const autoId = useId();
  const id = providedId || autoId;

  return (
    <div className="space-y-1.5 w-full">
      {label && (
        <label htmlFor={id} className="block text-xs font-medium text-ink-secondary">
          {label}
        </label>
      )}
      <select
        ref={ref}
        id={id}
        className={cn(
          'w-full h-9 rounded-lg border border-border bg-background px-3 text-sm text-ink focus:border-accent focus:outline-none disabled:opacity-50',
          error && 'border-status-danger',
          className
        )}
        {...props}
      >
        {children}
      </select>
      {error && <p className="text-xs text-status-danger">{error}</p>}
    </div>
  );
});
