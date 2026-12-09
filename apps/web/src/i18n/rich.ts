import { createElement, Fragment, type ReactNode } from 'react';

/**
 * Puts React nodes in place of `{name}` placeholders of a translated text, for markup inside a sentence:
 * `richText(t('auth.checkEmail.text'), { email: <strong>{email}</strong> })`. Call `t()` without those parameters,
 * so the placeholders are still there.
 */
export const richText = (text: string, nodes: Record<string, ReactNode>): ReactNode[] =>
  text.split(/(\{\w+\})/).map((part, i) => {
    const name = /^\{(\w+)\}$/.exec(part)?.[1];
    return name !== undefined && name in nodes ? createElement(Fragment, { key: i }, nodes[name]) : part;
  });
