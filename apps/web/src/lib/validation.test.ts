import { describe, expect, it } from 'vitest';
import { checkPassword, emailProblem, isPasswordValid, passwordLength } from './validation';

describe('emailProblem', () => {
  it('accepts ordinary addresses', () => {
    expect(emailProblem('ada@example.com')).toBeNull();
    expect(emailProblem('  ada.lovelace+jobs@mail.example.co.uk ')).toBeNull();
  });

  it('explains what is wrong', () => {
    expect(emailProblem('')).toBe('required');
    expect(emailProblem('   ')).toBe('required');
    expect(emailProblem('ada')).toBe('invalid');
    expect(emailProblem('ada@gmail')).toBe('invalid');
    expect(emailProblem('ada@@example.com')).toBe('invalid');
    expect(emailProblem('ada lovelace@example.com')).toBe('invalid');
    expect(emailProblem('ada@example..com')).toBe('invalid');
    expect(emailProblem(`${'a'.repeat(250)}@example.com`)).toBe('tooLong');
  });
});

describe('checkPassword', () => {
  it('wants 12 characters, as the user sees them', () => {
    expect(checkPassword('short').length).toBe(false);
    expect(checkPassword('correct horse').length).toBe(true);
    expect(checkPassword('🔒🔒🔒🔒🔒🔒🔒🔒🔒🔒🔒').length).toBe(false);
    expect(passwordLength('👩‍💻é')).toBe(2);
  });

  it('wants an uppercase, a lowercase, a digit and a special character', () => {
    expect(checkPassword('ABC')).toMatchObject({ uppercase: true, lowercase: false, digit: false, special: false });
    expect(checkPassword('abc')).toMatchObject({ uppercase: false, lowercase: true });
    expect(checkPassword('Élan')).toMatchObject({ uppercase: true, lowercase: true });
    expect(checkPassword('a1')).toMatchObject({ digit: true, special: false });
    expect(checkPassword('a-b')).toMatchObject({ special: true });
    expect(checkPassword('a€b')).toMatchObject({ special: true });
    // A space alone is not a special character.
    expect(checkPassword('a b')).toMatchObject({ special: false });
  });

  it('is valid when every rule passes', () => {
    expect(isPasswordValid(checkPassword('Correct horse 42!'))).toBe(true);
    expect(isPasswordValid(checkPassword('correct horse battery'))).toBe(false);
  });
});
