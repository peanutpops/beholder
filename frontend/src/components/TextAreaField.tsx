import { useId, type TextareaHTMLAttributes } from 'react';

interface TextAreaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  // Mensagem do `details` do 400 para este campo.
  error?: string;
}

// Mesmo visual e acessibilidade do FormField, para textos longos (ex.: o texto da nota).
export default function TextAreaField({ label, error, ...textAreaProps }: TextAreaFieldProps) {
  const textAreaId = useId();
  const errorId = `${textAreaId}-error`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={textAreaId} className="text-sm font-medium text-violet-200">
        {label}
      </label>
      <textarea
        id={textAreaId}
        rows={6}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="rounded border border-beholder-purple bg-beholder-night px-3 py-2 text-violet-50 focus-visible:outline-2 focus-visible:outline-beholder-pink aria-invalid:border-beholder-pink"
        {...textAreaProps}
      />
      {error && (
        <p id={errorId} className="text-sm text-beholder-pink">
          {error}
        </p>
      )}
    </div>
  );
}
