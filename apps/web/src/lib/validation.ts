/** Checks of the sign-up form, run live in the browser (the API runs its own, looser ones). */

export const MIN_PASSWORD_LENGTH = 12;
export const EMAIL_MAX_LENGTH = 254;

export type EmailProblem = 'required' | 'invalid' | 'tooLong';

/**
 * What is wrong with an email address, or null. Stricter than the API (which only wants `something@something`): the
 * domain must have a dot, to catch typos like `name@gmail`.
 */
export const emailProblem = (email: string): EmailProblem | null => {
  const value = email.trim();
  if (value === '') return 'required';
  if (value.length > EMAIL_MAX_LENGTH) return 'tooLong';
  if (!/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(value)) return 'invalid';
  return null;
};

export interface PasswordRules {
  /** At least MIN_PASSWORD_LENGTH characters, counted as the user sees them. */
  length: boolean;
  /** An uppercase and a lowercase letter, accented ones included (É, ß…). */
  uppercase: boolean;
  lowercase: boolean;
  /** A digit. */
  digit: boolean;
  /** A character that is neither a letter, a digit nor a space: !, @, -, €… */
  special: boolean;
}

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** Characters as the user sees them: a composed emoji (👩‍💻) or an accented letter counts as one. */
export const passwordLength = (password: string) => [...graphemes.segment(password)].length;

export const checkPassword = (password: string): PasswordRules => ({
  length: passwordLength(password) >= MIN_PASSWORD_LENGTH,
  uppercase: /\p{Lu}/u.test(password),
  lowercase: /\p{Ll}/u.test(password),
  digit: /\p{Nd}/u.test(password),
  special: /[^\p{L}\p{N}\s]/u.test(password),
});

export const isPasswordValid = (rules: PasswordRules) => Object.values(rules).every(Boolean);
