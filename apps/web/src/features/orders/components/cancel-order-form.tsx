'use client';
import { CancelOrderInput } from '@nulogic/contracts';
import { Button } from '@nulogic/ui/components/button';
import { Field } from '@nulogic/ui/components/field';
import { Textarea } from '@nulogic/ui/components/input';
import { toast } from '@nulogic/ui/components/toaster';
import { useRouter } from 'next/navigation';
import { FormAlert } from '@/components/form-alert';
import { useActionForm } from '@/lib/use-action-form';
import { cancelOrderAction } from '../actions';

export function CancelOrderForm({ orderId }: { orderId: string }) {
  const router = useRouter();
  const { form, onSubmit, formError, isSubmitting } = useActionForm({
    schema: CancelOrderInput,
    action: cancelOrderAction,
    defaultValues: { orderId, reason: '' },
    onSuccess: () => {
      toast.success('Order cancelled');
      router.refresh();
    },
  });

  return (
    <form noValidate onSubmit={(e) => void onSubmit(e)} className="flex flex-col gap-3">
      <FormAlert error={formError} />
      <Field
        label="Reason for cancelling"
        hint="At least 10 characters. The customer sees this."
        error={form.formState.errors.reason?.message}
        required
      >
        <Textarea {...form.register('reason')} />
      </Field>
      <Button
        type="submit"
        variant="danger"
        className="self-start"
        aria-busy={isSubmitting}
        disabled={isSubmitting}
      >
        {isSubmitting ? 'Cancelling…' : 'Cancel order'}
      </Button>
    </form>
  );
}
