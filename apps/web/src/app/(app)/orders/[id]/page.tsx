import { canCancelOrder } from '@nulogic/core';
import { Badge, Skeleton } from '@nulogic/ui/components/feedback';
import { Card, CardContent, CardHeader, CardTitle } from '@nulogic/ui/components/card';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PageHeader } from '@/components/page-header';
import { CancelOrderForm } from '@/features/orders/components/cancel-order-form';
import { formatDate, formatMoney, STATUS_TONE } from '@/features/orders/format';
import { requireActor } from '@/server/auth/session';
import { container } from '@/server/container';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function OrderPage({ params }: PageProps<'/orders/[id]'>) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <OrderDetail params={params} />
    </Suspense>
  );
}

async function OrderDetail({ params }: Pick<PageProps<'/orders/[id]'>, 'params'>) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const actor = await requireActor();
  const app = await container();
  const result = await app.getOrder.execute(actor, { id });
  if (!result.ok) notFound(); // hidden and missing look the same on purpose
  const order = result.value;
  const cancellable =
    (order.status === 'pending' || order.status === 'paid') &&
    canCancelOrder(actor, { customerId: order.customer.id });

  return (
    <>
      <PageHeader
        title={`Order ${order.number}`}
        description={
          <>
            Placed {formatDate(order.createdAt)} by {order.customer.name}
          </>
        }
        actions={
          <Badge tone={STATUS_TONE[order.status]} className="text-sm">
            {order.status}
          </Badge>
        }
      />
      <Card>
        <CardHeader>
          <CardTitle>Items</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col divide-y divide-border">
            {order.items.map((item, index) => (
              <li key={index} className="flex justify-between gap-4 py-2 text-sm">
                <span>
                  {item.quantity} × {item.productName}
                </span>
                <span className="font-medium">
                  {formatMoney(item.quantity * item.unitPriceMinor, order.currency)}
                </span>
              </li>
            ))}
            <li className="flex justify-between gap-4 pt-3 font-semibold">
              <span>Total</span>
              <span>{formatMoney(order.totalMinor, order.currency)}</span>
            </li>
          </ul>
        </CardContent>
      </Card>
      {order.cancelReason ? (
        <Card>
          <CardHeader>
            <CardTitle>Cancellation reason</CardTitle>
          </CardHeader>
          <CardContent>
            <p>{order.cancelReason}</p>
          </CardContent>
        </Card>
      ) : null}
      {cancellable ? (
        <Card>
          <CardHeader>
            <CardTitle>Cancel this order</CardTitle>
          </CardHeader>
          <CardContent>
            <CancelOrderForm orderId={order.id} />
          </CardContent>
        </Card>
      ) : null}
      <Link href="/orders" className="text-sm">
        ← All orders
      </Link>
    </>
  );
}
