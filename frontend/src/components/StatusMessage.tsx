type StatusKind = 'loading' | 'error' | 'empty';

const KIND_CLASSES: Record<StatusKind, string> = {
  loading: 'text-slate-600',
  error: 'border border-red-300 bg-red-50 text-red-800',
  empty: 'text-slate-500 italic',
};

interface StatusMessageProps {
  kind: StatusKind;
  message: string;
}

export default function StatusMessage({ kind, message }: StatusMessageProps) {
  // role="alert" anuncia o erro no leitor de tela; "status" anuncia sem interromper.
  return (
    <p role={kind === 'error' ? 'alert' : 'status'} className={`rounded p-4 ${KIND_CLASSES[kind]}`}>
      {message}
    </p>
  );
}
