import { useId, type SelectHTMLAttributes } from 'react';

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
}

export default function SelectField({ label, children, ...selectProps }: SelectFieldProps) {
  const selectId = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={selectId} className="text-sm font-medium text-violet-200">
        {label}
      </label>
      <select
        id={selectId}
        className="rounded border border-beholder-purple bg-beholder-night px-3 py-2 text-violet-50 focus-visible:outline-2 focus-visible:outline-beholder-pink disabled:opacity-50"
        {...selectProps}
      >
        {children}
      </select>
    </div>
  );
}
