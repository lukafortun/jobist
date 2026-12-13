import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';

interface Common {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Note under the field, read with it by screen readers. */
  hint?: string | undefined;
}

type Own = 'value' | 'onChange' | 'className' | 'aria-describedby';

/** The label around a control, and the hint under both: outside the label, so as not to become part of its name. */
function Labelled({ label, hint, hintId, children }: { label: string; hint: string | undefined; hintId: string; children: ReactNode }) {
  return (
    <div className="field-group">
      <label className="field">
        {label}
        {children}
      </label>
      {hint && (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      )}
    </div>
  );
}

/** A labelled text field, controlled: `onChange` gets the new value. */
export function Field({ label, value, onChange, hint, ...props }: Common & Omit<InputHTMLAttributes<HTMLInputElement>, Own>) {
  const hintId = useId();
  return (
    <Labelled label={label} hint={hint} hintId={hintId}>
      <input
        {...props}
        className="input"
        aria-describedby={hint && hintId}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
        }}
      />
    </Labelled>
  );
}

/** The same as {@link Field}, for long text. */
export function TextArea({ label, value, onChange, hint, ...props }: Common & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, Own>) {
  const hintId = useId();
  return (
    <Labelled label={label} hint={hint} hintId={hintId}>
      <textarea
        {...props}
        className="input"
        aria-describedby={hint && hintId}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
        }}
      />
    </Labelled>
  );
}
