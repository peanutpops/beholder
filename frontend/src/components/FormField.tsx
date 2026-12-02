import { useId, type InputHTMLAttributes } from 'react';

interface FormFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export default function FormField({ label, ...inputProps }: FormFieldProps) {
  const inputId = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className="text-sm font-medium text-violet-200">
        {label}
      </label>
      <input
        id={inputId}
        className="rounded border border-beholder-purple bg-beholder-night px-3 py-2 text-violet-50 focus-visible:outline-2 focus-visible:outline-beholder-pink"
        {...inputProps}
      />
    </div>
  );
}
