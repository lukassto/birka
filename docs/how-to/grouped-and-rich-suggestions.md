# Group and enrich suggestions

This page shows how to put suggestions under headings and how to show descriptions, icons and your own markup in the list and in the tags. The props are listed in the [API reference](../reference/api.md#grouped-suggestions).

## How do I group suggestions?

Register the `groups` feature, give each suggestion a `group`, and name the groups in `groups` to fix their order and their heading text.

```tsx
import { groups } from "birka/groups";

const features = [groups];
const people: Tag[] = [
  { id: "ada", label: "Ada Lovelace", group: "eng" },
  { id: "alan", label: "Alan Turing", group: "eng" },
  { id: "grace", label: "Grace Hopper", group: "ops" },
];

<TagsInput
  aria-label="Reviewers"
  valueType="tag"
  features={features}
  suggestions={people}
  groups={[
    { id: "eng", label: "Engineering" },
    { id: "ops", label: "Operations" },
  ]}
  maxPerGroup={5}
  showGroupCounts
/>
```

For plain strings, or when the group is derived, pass `getGroup`. Define it outside the component or with `useCallback`, because a new function rebuilds the list.

```tsx
const byInitial = (tag: Tag) => tag.label.charAt(0).toUpperCase();

<TagsInput aria-label="Cities" features={features} suggestions={cities} getGroup={byInitial} />
```

Suggestions without a group are listed first, without a heading. Groups keep their order while the user types, and the best match of a group is its first row. With an async source, return the `group` with each result.

## How do the limits work with groups?

`maxPerGroup` cuts every group to that many rows. `maxSuggestions` still caps the whole list. It is shared one row per group and round, so with eight rows and three groups the list shows three, three and two rows, not eight rows of the first group. `showGroupCounts` tells the user about a cut: the heading reads "5 of 12". Change both texts through `messages.groupCount` and `messages.groupCountLimited`.

## What do keyboard and screen reader users get?

Headings are skipped by the arrow keys, because they are not options. Each group is a `role="group"` named by its heading, the structure of the Authoring Practices listbox with grouped options. A screen reader can announce the group name when the highlight enters a group. How reliably each one does is in [accessibility](../reference/accessibility.md#how-are-groups-announced). Do not put information into a heading that the option itself needs.

## How do I show a description and an icon?

A `description` on the tag is shown below the label and is attached to the option as its accessible description. `renderIcon` draws an icon or avatar. birka calls it for the suggestion and for the tag, so both look the same.

```tsx
<TagsInput
  aria-label="Reviewers"
  valueType="tag"
  suggestions={[
    { id: "ada", label: "Ada Lovelace", description: "Compilers", data: { avatar: "/ada.png" } },
  ]}
  renderIcon={(tag) => <img src={(tag.data as { avatar: string }).avatar} alt="" />}
  style={{ "--ti-icon-radius": "50%" } as CSSProperties}
/>
```

The icon is decoration and hidden from assistive technology, so keep `alt` empty. Return `null` for tags without an icon. Its size and shape come from `--ti-icon-size` and `--ti-icon-radius`.

## How do I render a suggestion myself?

`renderSuggestion` returns the content of the option. birka keeps the `<li role="option">` around it, so selection, highlighting and the keyboard keep working.

```tsx
<TagsInput
  aria-label="Reviewers"
  valueType="tag"
  suggestions={people}
  renderSuggestion={(option, ctx) =>
    option.kind === "create" ? (
      <span>Invite {option.tag.label}</span>
    ) : (
      <>
        {ctx.icon}
        <span>{ctx.highlight}</span>
        <small>{ctx.group?.label}</small>
      </>
    )
  }
/>
```

`ctx.highlight` is the label with the matched text marked. Use it instead of `option.tag.label` to keep the highlight inside your markup. The option is named by everything you render, so hide decoration with `aria-hidden="true"`. The create row goes through the same function. Return React nodes only: birka never parses HTML, and you should not either, because labels often come from other users.

## How do I change the empty and loading rows?

```tsx
<TagsInput
  aria-label="Reviewers"
  suggestions={search}
  allowCreate={false}
  renderEmpty={({ query }) => <span>Nobody is called {query}.</span>}
  renderLoading={() => <span>Searching the directory</span>}
/>
```

Both rows are visual. Screen readers hear `messages.noResults` and `messages.loading` from the live region, so change those messages as well when the meaning differs. Do not put buttons or links into the rows, they cannot be reached.

## How do I render a tag myself?

`renderTag` replaces the whole `<li>`. Spread `ctx.props` onto it and give the element with the id from `ctx.props["aria-labelledby"]` the label. `ctx.icon` is what `renderIcon` returned.

```tsx
renderTag={(tag, ctx) => (
  <li {...ctx.props}>
    {ctx.icon}
    <span id={ctx.props["aria-labelledby"]}>{tag.label}</span>
    <button type="button" aria-label={`Remove ${tag.label}`} onClick={ctx.remove}>
      x
    </button>
  </li>
)}
```

The tag is the object of the suggestion it came from, with `value`, `description`, `group` and `data`, so a tag can show everything its suggestion showed.

## What happens with long and right-to-left text?

Labels, descriptions and group labels stay on one line and are cut with an ellipsis. While a text is cut, hovering it shows the full text as a tooltip. The same holds for tag labels. All of them have `dir="auto"`, so a Hebrew label inside an English page, or the reverse, keeps its own direction, and the layout mirrors in a right-to-left page.
