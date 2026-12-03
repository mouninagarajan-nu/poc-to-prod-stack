'use client';
// useActionForm: React Hook Form + Zod on the client, a Server Action on submit, and ONE way to show errors:
//   field errors → under the field (and focus the first one)
//   anything else → form-level alert; unexpected/conflict → also a toast with the support reference
//   session expired → sign-in, keeping the user's place
import { zodResolver } from '@hookform/resolvers/zod';
import type { ActionResult, AppErrorDTO } from '@nulogic/contracts';
import { toast } from '@nulogic/ui/components/toaster';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm, type DefaultValues, type FieldValues, type Path } from 'react-hook-form';
import type { z } from 'zod';

type Options<S extends z.ZodType<FieldValues, FieldValues>, T> = {
  schema: S;
  action: (input: z.input<S>) => Promise<ActionResult<T>>;
  defaultValues: DefaultValues<z.input<S>>;
  onSuccess?: (data: T) => void;
};

export function useActionForm<S extends z.ZodType<FieldValues, FieldValues>, T>({
  schema,
  action,
  defaultValues,
  onSuccess,
}: Options<S, T>) {
  const router = useRouter();
  const pathname = usePathname();
  const [formError, setFormError] = useState<AppErrorDTO | null>(null);
  const form = useForm<z.input<S>, unknown, z.output<S>>({
    resolver: zodResolver(schema),
    defaultValues,
    mode: 'onTouched',
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    const result = await action(values as z.input<S>);
    if (result.ok) {
      onSuccess?.(result.data);
      return;
    }
    const error = result.error;
    if (error.kind === 'unauthenticated') {
      toast.error(error.message);
      router.push(`/sign-in?next=${encodeURIComponent(pathname)}`);
      return;
    }
    const fields = Object.entries(error.fieldErrors ?? {});
    fields.forEach(([path, messages], index) => {
      form.setError(
        path as Path<z.input<S>>,
        { type: 'server', message: messages[0]?.message },
        { shouldFocus: index === 0 },
      );
    });
    if (fields.length === 0 || error.formErrors?.length) setFormError(error);
    if (error.kind === 'unexpected' || error.kind === 'conflict') {
      toast.error(error.message, { description: `Reference: ${error.requestId}` });
    }
  });

  return { form, onSubmit, formError, isSubmitting: form.formState.isSubmitting };
}
