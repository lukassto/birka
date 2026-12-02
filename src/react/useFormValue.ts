'use client';

import { useEffect } from 'react';
import * as DEFAULTS from '../core/defaults';
import { tagValue } from '../core/tags';
import type { Tag } from '../core/types';
import type { Serialize } from './types';
import type { Box } from './useLatest';
import { useIsoLayoutEffect, useLatest } from './useLatest';

export interface HiddenInput {
  name: string;
  value: string;
  form: string | undefined;
}

/** One hidden input per tag by default, so `FormData.getAll(name)` returns the values in order. */
function toHiddenInputs(
  tags: readonly Tag[],
  name: string | undefined,
  serialize: Serialize,
  form: string | undefined,
  disabled: boolean,
): HiddenInput[] {
  if (name === undefined || name === '' || disabled) return [];
  const values = tags.map((t) => tagValue(t));
  if (serialize === 'json') return [{ name, value: JSON.stringify(values), form }];
  if (serialize === 'csv') return [{ name, value: values.join(','), form }];
  return values.map((value) => ({ name, value, form }));
}

/** The options that decide how the value takes part in a form. */
export interface FormOptions {
  name?: string | undefined;
  serialize?: Serialize | undefined;
  form?: string | undefined;
  required?: boolean | undefined;
}

export interface FormParts {
  hiddenInputs: HiddenInput[];
}

/**
 * Hidden inputs for the value, and native constraint validation for `required`.
 *
 * "At least one tag" is a custom validity on the text input itself, so the browser focuses the
 * real field and anchors its message there. The message is set whenever the count or the
 * catalogue changes, not in the `invalid` handler: the browser reads it before that event, and
 * a message that is set late would keep the field invalid after a tag was added. Like every
 * native input, a disabled or read-only field is not validated.
 */
export function useFormParts(
  o: FormOptions,
  tags: readonly Tag[],
  disabled: boolean,
  /** Text of the browser's validation message while the value is empty. */
  requiredMessage: string,
  input: Box<HTMLInputElement | null>,
): FormParts {
  const missing = (o.required ?? DEFAULTS.required) && !disabled && tags.length === 0;
  const message = missing ? requiredMessage : '';
  useIsoLayoutEffect(() => {
    input.current?.setCustomValidity(message);
  }, [input, message]);
  return {
    hiddenInputs: toHiddenInputs(tags, o.name, o.serialize ?? DEFAULTS.serialize, o.form, disabled),
  };
}

/**
 * Calls `onReset` after the owning form is reset, by a reset button or `form.reset()`.
 * The event fires before the values change and a later listener may still cancel it, so the
 * check for `defaultPrevented` waits one task. `formId` is the `form` prop: the input finds a
 * form elsewhere in the document through it.
 */
export function useFormReset(
  input: Box<HTMLInputElement | null>,
  formId: string | undefined,
  onReset: () => void,
): void {
  const latest = useLatest(onReset);
  useEffect(() => {
    const form = input.current?.form;
    if (!form) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const handle = (event: Event): void => {
      timer = setTimeout(() => {
        if (!event.defaultPrevented) latest.current();
      }, 0);
    };
    form.addEventListener('reset', handle);
    return () => {
      form.removeEventListener('reset', handle);
      clearTimeout(timer);
    };
  }, [input, latest, formId]);
}
