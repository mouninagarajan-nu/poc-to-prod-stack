import type { OrderStatus } from '@nulogic/contracts';

export function formatMoney(minor: number, currency: string): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(minor / 100);
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(new Date(iso));
}

export const STATUS_TONE: Record<OrderStatus, 'neutral' | 'success' | 'warning' | 'info' | 'danger'> = {
  pending: 'warning',
  paid: 'info',
  shipped: 'success',
  cancelled: 'neutral',
};
