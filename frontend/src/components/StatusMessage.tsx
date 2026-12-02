import Button from './Button';

type StatusKind = 'loading' | 'error' | 'empty' | 'success';

const KIND_CLASSES: Record<StatusKind, string> = {
  loading: 'text-violet-200',
  error: 'border border-beholder-pink bg-beholder-pink/10 text-violet-50',
  empty: 'text-violet-300 italic',
  success: 'border border-beholder-purple bg-beholder-purple/20 text-violet-50',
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
