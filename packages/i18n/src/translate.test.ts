import { describe, expect, it } from 'vitest';
import { createTranslator } from './translate';

const fr = {
  hello: 'Bonjour {name}',
  onlyFr: 'Seulement en français',
  nested: { deep: { title: 'Titre' } },
  count: { zero: 'Aucune candidature', one: '{count} candidature', other: '{count} candidatures' },
};
const en = {
  hello: 'Hello {name}',
  nested: { deep: { title: 'Title' } },
  count: { one: '{count} application', other: '{count} applications' },
};

describe('createTranslator', () => {
  const t = createTranslator('en', en, fr);

  it('reads nested keys and fills placeholders', () => {
    expect(t('nested.deep.title')).toBe('Title');
    expect(t('hello', { name: 'Ada' })).toBe('Hello Ada');
  });

  it('leaves unknown placeholders as they are', () => {
    expect(t('hello')).toBe('Hello {name}');
  });

  it('falls back to the default locale, then to the key', () => {
    expect(t('onlyFr')).toBe('Seulement en français');
    expect(t('does.not.exist')).toBe('does.not.exist');
    expect(t('nested.deep')).toBe('nested.deep');
  });

  it('picks the plural form from count, with the rules of the locale', () => {
    expect(t('count', { count: 1 })).toBe('1 application');
    expect(t('count', { count: 0 })).toBe('0 applications');
    expect(t('count', { count: 5 })).toBe('5 applications');

    const tFr = createTranslator('fr', fr, fr);
    expect(tFr('count', { count: 0 })).toBe('Aucune candidature');
    expect(tFr('count', { count: 1 })).toBe('1 candidature');
    expect(tFr('count', { count: 2 })).toBe('2 candidatures');
  });
});
