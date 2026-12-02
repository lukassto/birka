export interface Ids {
  root: string;
  label: string;
  input: string;
  listbox: string;
  error: string;
  status: string;
  limit: string;
  tagList: string;
  hint: string;
  option: (index: number) => string;
  optionDescription: (index: number) => string;
  groupLabel: (id: string) => string;
  groupCount: (id: string) => string;
  tag: (id: string) => string;
  tagLabel: (id: string) => string;
}

/** Deterministic ids derived from one base id (for example from `useId`). */
export function buildIds(base: string): Ids {
  return {
    root: base,
    label: `${base}-label`,
    input: `${base}-input`,
    listbox: `${base}-listbox`,
    error: `${base}-error`,
    status: `${base}-status`,
    limit: `${base}-limit`,
    tagList: `${base}-tags`,
    hint: `${base}-hint`,
    option: (index) => `${base}-opt-${String(index)}`,
    optionDescription: (index) => `${base}-opt-${String(index)}-desc`,
    groupLabel: (id) => `${base}-group-${encodeURIComponent(id)}-label`,
    groupCount: (id) => `${base}-group-${encodeURIComponent(id)}-count`,
    tag: (id) => `${base}-tag-${encodeURIComponent(id)}`,
    tagLabel: (id) => `${base}-tag-${encodeURIComponent(id)}-label`,
  };
}
