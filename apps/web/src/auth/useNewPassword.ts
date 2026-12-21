import { useId, useState } from 'react';
import { checkPassword, isPasswordValid } from '../lib/validation';

/**
 * State of a new password and its confirmation, checked live: broken rules and a mismatch show once the user has left
 * the field, or tried to submit. Rendered by {@link NewPasswordFields}.
 */
export const useNewPassword = () => {
  const id = useId();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [touched, setTouched] = useState({ password: false, confirm: false });
  const [submitted, setSubmitted] = useState(false);
  const valid = isPasswordValid(checkPassword(password));

  return {
    id,
    password,
    setPassword,
    confirm,
    setConfirm,
    valid,
    showPassword: touched.password || submitted,
    showConfirm: touched.confirm || submitted,
    touch: (field: keyof typeof touched) => {
      if (!touched[field]) setTouched({ ...touched, [field]: true });
    },
    /** To call on submit: shows every problem, focuses the first (unless `focus` is off), and tells if all is well. */
    check: ({ focus = true } = {}) => {
      setSubmitted(true);
      const wrong = !valid ? 'password' : confirm !== password ? 'confirm' : null;
      if (wrong && focus) document.getElementById(`${id}-${wrong}`)?.focus();
      return wrong === null;
    },
  };
};

export type NewPassword = ReturnType<typeof useNewPassword>;
