/**
 * A message with plural forms, chosen with Intl.PluralRules from the `count` parameter:
 * `{ one: '{count} candidature', other: '{count} candidatures' }`. `zero`, if present, is used for a count of 0.
 */
export type PluralMessage = { other: string } & Partial<Record<Exclude<Intl.LDMLPluralRule, 'other'>, string>>;

/** Messages, grouped in nested objects. A group must not have an `other` key: it would read as a plural message. */
export interface MessageTree {
  [key: string]: string | PluralMessage | MessageTree;
}

/** Dot paths to the messages of a tree: `'landing.hero.title'`. */
export type MessageKey<T> = {
  [K in keyof T & string]: T[K] extends string | PluralMessage
    ? K
    : T[K] extends MessageTree
      ? `${K}.${MessageKey<T[K]>}`
      : never;
}[keyof T & string];

/** A translation that may lack messages: missing ones fall back to the default locale. */
export type PartialMessages<T> = {
  [K in keyof T]?: T[K] extends string ? string : T[K] extends PluralMessage ? PluralMessage : PartialMessages<T[K]>;
};

/** Values for `{name}` placeholders. `count` also selects the plural form. */
export type MessageParams = Record<string, string | number>;
