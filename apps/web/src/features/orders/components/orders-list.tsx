import type { OrderListItemDto } from '@nulogic/contracts';
import { Badge } from '@nulogic/ui/components/feedback';
import Link from 'next/link';
import { formatDate, formatMoney, STATUS_TONE } from '../format';

/** Mobile: stacked cards. md+: a table-like grid. Same markup, no duplicated content. */
export function OrdersList({ orders }: { orders: OrderListItemDto[] }) {
  return (
    <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-card">
      <li
        aria-hidden="true"
        className="hidden grid-cols-[8rem_1fr_7rem_6rem_8rem] gap-4 px-4 py-2 text-xs font-medium text-muted-foreground uppercase md:grid"
      >
        <span>Order</span>
        <span>Customer</span>
        <span>Status</span>
        <span className="text-right">Items</span>
        <span className="text-right">Total</span>
      </li>
      {orders.map((o) => (
        <li key={o.id}>
          <Link
            href={`/orders/${o.id}`}
            className="grid grid-cols-2 gap-x-4 gap-y-1 px-4 py-3 text-foreground no-underline hover:bg-subtle-fill focus-visible:outline-2 md:grid-cols-[8rem_1fr_7rem_6rem_8rem] md:items-center"
          >
            <span className="font-medium text-link">{o.number}</span>
            <span className="text-right text-sm text-muted-foreground md:order-none md:text-left md:text-foreground">
              <span className="md:hidden">{formatDate(o.createdAt)}</span>
              <span className="hidden md:inline">{o.customerName}</span>
            </span>
            <span>
              <Badge tone={STATUS_TONE[o.status]}>{o.status}</Badge>
            </span>
            <span className="text-right text-sm text-muted-foreground md:text-foreground">
              {o.itemCount} {o.itemCount === 1 ? 'item' : 'items'}
            </span>
            <span className="col-span-2 text-right font-semibold md:col-span-1">
              {formatMoney(o.totalMinor, o.currency)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
