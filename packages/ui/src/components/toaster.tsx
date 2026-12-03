'use client';
import { Toaster as Sonner, toast } from 'sonner';

/** Mount once in the root layout. Colors come from the theme tokens. */
export function Toaster() {
  return (
    <Sonner
      position="top-center"
      toastOptions={{
        classNames: {
          toast: 'bg-popover text-popover-foreground border border-border shadow-md',
          description: 'text-muted-foreground',
          error: 'border-danger',
          success: 'border-success',
        },
      }}
    />
  );
}

export { toast };
