import { Alert, Skeleton } from '@nulogic/ui/components/feedback';
import { Card, CardContent } from '@nulogic/ui/components/card';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageHeader } from '@/components/page-header';
import { OrderForm } from '@/features/orders/components/order-form';
import { requireActor } from '@/server/auth/session';
import { container } from '@/server/container';

export const metadata: Metadata = { title: 'New order' };

export default function NewOrderPage() {
  return (
    <>
      <PageHeader title="New order" description="Stock is reserved the moment you place the order." />
      <Card>
        <CardContent className="pt-4 sm:pt-6">
          <Suspense fallback={<Skeleton className="h-48" />}>
            <NewOrderForm />
          </Suspense>
        </CardContent>
      </Card>
    </>
  );
}

async function NewOrderForm() {
  const actor = await requireActor();
  const app = await container();
  const products = await app.listProductOptions.execute(actor);
  if (!products.ok)
    return (
      <Alert
        tone="danger"
        title={
          products.error.code === 'auth.forbidden' ? "Your role can't place orders." : 'Something went wrong.'
        }
      />
    );
  return <OrderForm products={products.value} />;
}
