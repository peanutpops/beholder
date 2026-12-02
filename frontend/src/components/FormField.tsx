import { useId, type InputHTMLAttributes } from 'react';

interface FormFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export default function FormField({ label, ...inputProps }: FormFieldProps) {
  const inputId = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      <input
        id={inputId}
        className="rounded border border-slate-300 px-3 py-2 focus-visible:outline-2 focus-visible:outline-indigo-600"
        {...inputProps}
      />
    </div>
  );
}
