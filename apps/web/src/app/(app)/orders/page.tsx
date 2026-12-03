// Orders list: server-rendered per request (it depends on who is signed in), streamed behind a skeleton.
import { ListOrdersInput } from '@nulogic/contracts';
import { Button } from '@nulogic/ui/components/button';
import { Alert, EmptyState, Skeleton } from '@nulogic/ui/components/feedback';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { PageHeader } from '@/components/page-header';
import { OrdersList } from '@/features/orders/components/orders-list';
import { requireActor } from '@/server/auth/session';
import { container } from '@/server/container';

export const metadata: Metadata = { title: 'Orders' };

export default function OrdersPage({ searchParams }: PageProps<'/orders'>) {
  return (
    <>
      <PageHeader
        title="Orders"
        description="Newest first."
        actions={
          <Suspense>
            <NewOrderButton />
          </Suspense>
        }
      />
      <Suspense fallback={<Skeleton className="h-80" />}>
        <OrdersContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function NewOrderButton() {
  const actor = await requireActor();
  if (!actor.can('order:create')) return null;
  return (
    <Button asChild>
      <Link href="/orders/new">New order</Link>
    </Button>
  );
}

async function OrdersContent({ searchParams }: Pick<PageProps<'/orders'>, 'searchParams'>) {
  const actor = await requireActor();
  const { cursor } = await searchParams;
  const app = await container();
  const result = await app.listOrders.execute(
    actor,
    ListOrdersInput.parse({ cursor: typeof cursor === 'string' ? cursor : undefined }),
  );
  if (!result.ok) return <Alert tone="danger" title={"You don't have access to orders."} />;

  const { items, nextCursor } = result.value;
  if (items.length === 0) {
    return <EmptyState title="No orders yet" description="Orders you place will show up here." />;
  }
  return (
    <div className="flex flex-col gap-4">
      <OrdersList orders={items} />
      <div className="flex justify-between gap-2">
        {cursor ? (
          <Button asChild variant="ghost">
            <Link href="/orders">Back to newest</Link>
          </Button>
        ) : (
          <span />
        )}
        {nextCursor ? (
          <Button asChild variant="secondary">
            <Link href={{ pathname: '/orders', query: { cursor: nextCursor } }}>Older orders</Link>
          </Button>
        ) : null}
      </div>
    </div>
  );
}
