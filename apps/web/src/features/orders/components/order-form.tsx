'use client';
import { CreateOrderInput, type ProductOptionDto } from '@nulogic/contracts';
import { Button } from '@nulogic/ui/components/button';
import { Field } from '@nulogic/ui/components/field';
import { Input, NativeSelect } from '@nulogic/ui/components/input';
import { toast } from '@nulogic/ui/components/toaster';
import { Plus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useFieldArray } from 'react-hook-form';
import { FormAlert } from '@/components/form-alert';
import { useActionForm } from '@/lib/use-action-form';
import { createOrderAction } from '../actions';
import { formatMoney } from '../format';

export function OrderForm({ products }: { products: ProductOptionDto[] }) {
  const router = useRouter();
  const { form, onSubmit, formError, isSubmitting } = useActionForm({
    schema: CreateOrderInput,
    action: createOrderAction,
    defaultValues: { items: [{ productId: '', quantity: 1 }] },
    onSuccess: (order) => {
      toast.success(`Order ${order.number} placed`);
      router.push(`/orders/${order.id}`);
    },
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'items' });
  const errors = form.formState.errors.items;

  return (
    <form noValidate onSubmit={(e) => void onSubmit(e)} className="flex flex-col gap-4">
      <FormAlert error={formError} />
      <ul className="flex flex-col gap-3">
        {fields.map((field, index) => (
          <li
            key={field.id}
            className="grid grid-cols-[1fr_auto] items-start gap-2 rounded-md border border-border p-3 sm:grid-cols-[1fr_8rem_auto]"
          >
            <Field
              label={`Product ${index + 1}`}
              error={errors?.[index]?.productId?.message}
              className="col-span-2 sm:col-span-1"
            >
              <NativeSelect {...form.register(`items.${index}.productId`)}>
                <option value="">Choose a product…</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id} disabled={p.stock === 0}>
                    {p.name} · {formatMoney(p.priceMinor, p.currency)}{' '}
                    {p.stock === 0 ? '(out of stock)' : `(${p.stock} left)`}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Quantity" error={errors?.[index]?.quantity?.message}>
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                max={99}
                {...form.register(`items.${index}.quantity`)}
              />
            </Field>
            <Button
              variant="ghost"
              size="icon"
              className="mt-7"
              aria-label={`Remove product ${index + 1}`}
              disabled={fields.length === 1}
              onClick={() => remove(index)}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
      {(errors?.root?.message ?? errors?.message) ? (
        <p role="alert" className="text-sm text-danger-ink">
          {errors.root?.message ?? errors.message}
        </p>
      ) : null}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        <Button
          variant="secondary"
          onClick={() => append({ productId: '', quantity: 1 })}
          disabled={fields.length >= 20}
        >
          <Plus aria-hidden="true" /> Add product
        </Button>
        <Button type="submit" aria-busy={isSubmitting} disabled={isSubmitting}>
          {isSubmitting ? 'Placing order…' : 'Place order'}
        </Button>
      </div>
    </form>
  );
}
