import { ArrowLeft } from 'lucide-react';

export default function WorldCompletion({message, onExit}: {message?: string; onExit: () => void}) {
  return (
    <div className="reactor-celebration">
      <div role="status">{message && <p>{message}</p>}</div>
      {message && (
        <button className="reactor-icon reactor-exit" type="button" onClick={onExit}>
          <ArrowLeft size={18} aria-hidden="true" /> Back to tasks
        </button>
      )}
    </div>
  );
}
