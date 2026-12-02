import { de } from 'birka/locales/de';
import { en } from 'birka/locales/en';
import { ru } from 'birka/locales/ru';
import type { LocaleCode } from './types.ts';

export const MESSAGES = { en, de, ru } as const satisfies Record<LocaleCode, unknown>;
