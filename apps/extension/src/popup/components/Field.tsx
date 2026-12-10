import type { InputHTMLAttributes } from 'react';

/** A labelled text field, controlled: `onChange` gets the new value. */
export function Field({
  label,
  value,
  onChange,
  ...props
}: { label: string; value: string; onChange: (value: string) => void } & Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange' | 'className'
>) {
  return (
    <label className="field">
      {label}
      <input
        {...props}
        className="input"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
        }}
      />
    </label>
  );
}
