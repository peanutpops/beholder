import { useId, type InputHTMLAttributes } from 'react';

interface FormFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  // Mensagem do `details` do 400 para este campo.
  error?: string;
}

export default function FormField({ label, error, ...inputProps }: FormFieldProps) {
  const inputId = useId();
  const errorId = `${inputId}-error`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className="text-sm font-medium text-violet-200">
        {label}
      </label>
      {/* aria-describedby faz o leitor de tela ler o erro junto com o rótulo. */}
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="rounded border border-beholder-purple bg-beholder-night px-3 py-2 text-violet-50 focus-visible:outline-2 focus-visible:outline-beholder-pink aria-invalid:border-beholder-pink"
        {...inputProps}
      />
      {error && (
        <p id={errorId} className="text-sm text-beholder-pink">
          {error}
        </p>
      )}
    </div>
  );
}
