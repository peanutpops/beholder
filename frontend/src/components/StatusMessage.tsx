import Button from './Button';

type StatusKind = 'loading' | 'error' | 'empty';

const KIND_CLASSES: Record<StatusKind, string> = {
  loading: 'text-slate-600',
  error: 'border border-red-300 bg-red-50 text-red-800',
  empty: 'text-slate-500 italic',
};

interface StatusMessageProps {
  kind: StatusKind;
  message: string;
  // Com onRetry, mostra "Tentar novamente": o Render pode falhar enquanto acorda da hibernação.
  onRetry?: () => void;
}

export default function StatusMessage({ kind, message, onRetry }: StatusMessageProps) {
  // role="alert" anuncia o erro no leitor de tela; "status" anuncia sem interromper.
  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      className={`flex flex-col items-start gap-3 rounded p-4 ${KIND_CLASSES[kind]}`}
    >
      <p>{message}</p>
      {onRetry && <Button onClick={onRetry}>Tentar novamente</Button>}
    </div>
  );
}
