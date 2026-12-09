import type { MessageParams, MessageTree, PluralMessage } from './types';

const lookup = (tree: unknown, key: string): unknown =>
  key.split('.').reduce<unknown>((node, part) => (node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined), tree);

const isPlural = (value: unknown): value is PluralMessage =>
  typeof value === 'object' && value !== null && typeof (value as PluralMessage).other === 'string';

const interpolate = (text: string, params: MessageParams | undefined) =>
  params ? text.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match)) : text;

/**
 * Returns `t(key, params)` for a locale: the message from `messages`, else from `fallback` (the default locale), else
 * the key itself so a missing message shows up on screen instead of breaking it.
 */
export const createTranslator = (locale: string, messages: unknown, fallback: MessageTree) => {
  const plurals = new Intl.PluralRules(locale);
  return (key: string, params?: MessageParams): string => {
    let message = lookup(messages, key);
    if (typeof message !== 'string' && !isPlural(message)) message = lookup(fallback, key);
    if (isPlural(message)) {
      const count = Number(params?.count ?? 0);
      message = (count === 0 ? message.zero : undefined) ?? message[plurals.select(count)] ?? message.other;
    }
    if (typeof message !== 'string') {
      if (import.meta.env.DEV) console.warn(`[i18n] missing message "${key}"`);
      return key;
    }
    return interpolate(message, params);
  };
};
