import type { ButtonHTMLAttributes } from 'react';

export default function Button({
  className = '',
  ...buttonProps
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`rounded bg-beholder-pink px-4 py-2 font-semibold text-beholder-night hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-beholder-pink disabled:opacity-50 ${className}`}
      {...buttonProps}
    />
  );
}
