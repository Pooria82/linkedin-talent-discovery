import type { ReactNode } from 'react';
import { CustomCursor } from '../components/ui/CustomCursor';
import { ToastProvider } from '../components/ui/Toast';
import { ErrorBoundary } from '../features/shell/ErrorBoundary';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <CustomCursor />
        {children}
      </ToastProvider>
    </ErrorBoundary>
  );
}
