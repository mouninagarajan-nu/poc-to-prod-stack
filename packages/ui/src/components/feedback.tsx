// Badge, Alert, Skeleton, EmptyState: small display primitives.
import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../lib/cn';

export const badgeVariants = cva('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium', {
  variants: {
    tone: {
      neutral: 'bg-subtle-fill-strong text-foreground-subtle',
      success: 'bg-success-subtle text-success-ink',
      warning: 'bg-warning-subtle text-warning-ink',
      info: 'bg-info-subtle text-info-ink',
      danger: 'bg-danger-subtle text-danger-ink',
    },
  },
  defaultVariants: { tone: 'neutral' },
});

export function Badge({
  className,
  tone,
  ...props
}: ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

const alertVariants = cva('flex flex-col gap-1 rounded-md border p-3 text-sm', {
  variants: {
    tone: {
      info: 'border-info bg-info-subtle text-info-ink',
      success: 'border-success bg-success-subtle text-success-ink',
      warning: 'border-warning bg-warning-subtle text-warning-ink',
      danger: 'border-danger bg-danger-subtle text-danger-ink',
    },
  },
  defaultVariants: { tone: 'info' },
});

export function Alert({
  className,
  tone,
  title,
  children,
  ...props
}: Omit<ComponentProps<'div'>, 'title'> & VariantProps<typeof alertVariants> & { title?: ReactNode }) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn(alertVariants({ tone }), className)}
      {...props}
    >
      {title ? <p className="font-semibold">{title}</p> : null}
      {children}
    </div>
  );
}

export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-md bg-subtle-fill-strong', className)}
      {...props}
    />
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border-strong p-8 text-center">
      <p className="font-heading text-base font-semibold text-heading">{title}</p>
      {description ? <p className="max-w-sm text-sm text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
