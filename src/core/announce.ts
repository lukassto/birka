import { warn } from './dev';
import type { Catalog, MessageKey, MessageParams, MessageRef, MessageValue } from './messages';

const PLACEHOLDER = /\{(\w+)\}/g;

function pickForm(value: MessageValue, params: MessageParams, locale: string): string {
  if (typeof value === 'string') return value;
  const count = params.count;
  if (typeof count !== 'number') return value.other;
  const category = new Intl.PluralRules(locale).select(count);
  return value[category] ?? value.other;
}

/**
 * Plural-aware `{name}` interpolation. Unknown placeholders stay visible and warn in development.
 * A text of a feature that is not registered is empty.
 */
export function formatMessage(
  messages: Catalog,
  key: MessageKey,
  params: MessageParams = {},
  locale = 'en',
): string {
  const value = messages[key];
  if (value === undefined) {
    warn(`Message "${key}" belongs to a feature that is not registered.`);
    return '';
  }
  const template = pickForm(value, params, locale);
  return template.replace(PLACEHOLDER, (whole, name: string) => {
    const value = params[name];
    if (value === undefined) {
      warn(`Missing parameter "${name}" for message "${key}".`);
      return whole;
    }
    return String(value);
  });
}

export function resolveRef(ref: MessageRef, messages: Catalog, locale = 'en'): string {
  return formatMessage(messages, ref.key, ref.params, locale);
}
