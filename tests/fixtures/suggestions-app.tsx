import type { ReactNode, SyntheticEvent } from 'react';
import { useState } from 'react';
import { TagsInput } from '../../src';
import type { Tag } from '../../src';
import { groups } from '../../src/groups';
import { reorder } from '../../src/reorder';
import { de } from '../../src/locales/de';

/**
 * A page of component instances for the real-browser specs `e2e/suggestions-*.spec.ts` and
 * `e2e/forms-native.spec.ts`. It imports the sources, so the specs do not depend on the demo.
 */
const LONG = 'Extraordinarily long label that cannot possibly fit into this narrow popup';
const HOSTILE = '<img src=x onerror="window.__pwned=1">';

const FOOD: Tag[] = [
  { id: 'apple', label: 'Apple', group: 'fruit', description: 'Crisp and sweet' },
  { id: 'apricot', label: 'Apricot', group: 'fruit' },
  { id: 'avocado', label: 'Avocado', group: 'fruit' },
  { id: 'banana', label: 'Banana', group: 'fruit' },
  { id: 'artichoke', label: 'Artichoke', group: 'veg' },
  { id: 'asparagus', label: 'Asparagus', group: 'veg', disabled: true },
  { id: 'aubergine', label: 'Aubergine', group: 'veg' },
  { id: 'water', label: 'Aqua' },
];
const FOOD_GROUPS = [
  { id: 'veg', label: 'Vegetables' },
  { id: 'fruit', label: 'Fruits' },
];

const PEOPLE: Tag[] = [
  { id: 'ada', label: 'Ada Lovelace', value: 'u-ada', description: 'Analytical engines' },
  { id: 'alan', label: 'Alan Turing', value: 'u-alan', description: 'Computability' },
  { id: 'long', label: `Al ${LONG}`, value: 'u-long', description: `About ${LONG}` },
  { id: 'evil', label: `Al ${HOSTILE}`, value: 'u-evil', description: HOSTILE },
];

const RTL: Tag[] = [
  { id: 'r1', label: 'שלום React', group: 'כלים', description: 'UI ספריה' },
  { id: 'r2', label: 'שפה TypeScript', group: 'כלים' },
];

const FEATURES = [groups];
const MOVE_FEATURES = [reorder];

function Avatar({ tag }: { tag: Tag }): ReactNode {
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" data-avatar={tag.id}>
      <circle cx="10" cy="10" r="10" fill="currentColor" />
    </svg>
  );
}

function FormDemo(): ReactNode {
  const [result, setResult] = useState('');
  const submit = (e: SyntheticEvent<HTMLFormElement>): void => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setResult(JSON.stringify({ skills: data.getAll('skills'), extern: data.getAll('extern') }));
  };
  return (
    <section>
      <form id="the-form" onSubmit={submit}>
        <TagsInput id="req" label="Skills" name="skills" required defaultValue={['React']} />
        <button type="submit">Save</button>
        <button type="reset">Reset</button>
      </form>
      <TagsInput
        id="extern"
        label="Outside"
        name="extern"
        form="the-form"
        defaultValue={['x']}
        messages={de}
        locale="de"
      />
      <output data-result="">{result}</output>
    </section>
  );
}

export function SuggestionsFixture(): ReactNode {
  return (
    <main style={{ maxWidth: 420, margin: '24px auto', display: 'grid', gap: 220 }}>
      <TagsInput
        id="grouped"
        label="Food"
        valueType="tag"
        suggestions={FOOD}
        features={FEATURES}
        groups={FOOD_GROUPS}
        maxPerGroup={3}
        showGroupCounts
      />
      <div style={{ maxWidth: 240 }}>
        <TagsInput
          id="rich"
          label="People"
          valueType="tag"
          suggestions={PEOPLE}
          renderIcon={(tag) => <Avatar tag={tag} />}
          style={{ ['--ti-icon-radius' as string]: '50%' }}
        />
      </div>
      <TagsInput
        id="custom"
        label="Custom"
        valueType="tag"
        allowCreate={false}
        suggestions={FOOD}
        features={FEATURES}
        groups={FOOD_GROUPS}
        renderSuggestion={(option, ctx) => (
          <span data-rich="">
            {ctx.highlight} <small>{option.tag.id}</small>
          </span>
        )}
        renderGroupHeading={(group, ctx) => (
          <em>
            {group.label} / {ctx.countText}
          </em>
        )}
        renderEmpty={({ query }) => <span data-empty="">Nothing for {query}</span>}
      />
      <TagsInput
        id="rtl"
        dir="rtl"
        label="RTL"
        valueType="tag"
        suggestions={RTL}
        features={FEATURES}
        showGroupCounts
      />
      <TagsInput
        id="move"
        label="Order"
        defaultValue={['one', 'two', 'three']}
        features={MOVE_FEATURES}
        reorderable
        addOnBlur
      />
      <FormDemo />
    </main>
  );
}
