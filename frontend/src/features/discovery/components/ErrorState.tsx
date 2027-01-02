import { CircleAlert, RefreshCw, WifiOff } from 'lucide-react';
import { Button } from '../../../components/ui/Button';

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  const offline = !navigator.onLine;
  return (
    <div role="alert" className="empty failure">
      {offline ? <WifiOff aria-hidden="true" /> : <CircleAlert aria-hidden="true" />}
      <h3>{offline ? 'You’re offline' : 'Search couldn’t finish'}</h3>
      <p>{offline ? 'Reconnect to search again. Your filters and shortlist are still here.' : message}</p>
      <Button onClick={onRetry} variant="primary">
        <RefreshCw size={16} aria-hidden="true" />
        Try Again
      </Button>
    </div>
  );
}
