# Documentation

birka is a tags input with autocomplete for React, built on the WAI-ARIA combobox pattern. These pages are grouped by what you want to do.

## Where do I start?

- **You are new to birka.** Read [Getting started](tutorials/getting-started.md).
- **You need a prop or a key.** Read the [API reference](reference/api.md) and [Keyboard](reference/keyboard.md).
- **You submit a form.** Read [Use birka in forms](how-to/forms.md).
- **You load suggestions from a server.** Read [Load suggestions from a server](how-to/async-suggestions.md).
- **You used the old package.** Read [Migrate from react-autocomplete-tags-input](how-to/migrate-from-2021.md).
- **You compare libraries.** Read [How birka compares](explanation/comparison.md).
- **You are an AI coding agent.** Read [Using birka as an AI coding agent](agents/README.md).
- **Something fails.** Read [Troubleshooting](troubleshooting.md).

## Tutorials

- [Getting started](tutorials/getting-started.md): from an empty field to a form value, in six steps.

## How-to guides

- [Use birka in forms](how-to/forms.md)
- [Load suggestions from a server](how-to/async-suggestions.md)
- [Group and enrich suggestions](how-to/grouped-and-rich-suggestions.md)
- [Show recent tags](how-to/recent-tags.md)
- [Show very long lists](how-to/long-lists.md)
- [Put the popup into a portal](how-to/popup-portal.md)
- [Control pasting and delimiters](how-to/paste-and-delimiters.md)
- [Validate tags and set limits](how-to/validation-and-limits.md)
- [Reorder tags and undo changes](how-to/reorder-and-undo.md)
- [Change behaviour with a state reducer](how-to/state-reducer.md)
- [Style and theme birka](how-to/styling-and-theming.md)
- [Translate messages and support right to left](how-to/localization.md)
- [Use birka with Next.js and server rendering](how-to/nextjs-and-ssr.md)
- [Migrate from react-autocomplete-tags-input](how-to/migrate-from-2021.md)
- [How releases work and how to set them up](how-to/release.md)
- [Maintainer checklist for repository settings](how-to/repository-settings.md)
- [Regenerate the demo recording](how-to/regenerate-demo.md)

## Reference

- [API reference](reference/api.md)
- [Keyboard](reference/keyboard.md)
- [Accessibility](reference/accessibility.md)
- [CSS variables and data attributes](reference/styling.md)
- [Messages and languages](reference/messages.md)
- [Testing](reference/testing.md)
- [Compatibility](reference/compatibility.md)

## Explanation

- [How it works](explanation/how-it-works.md)
- [How birka compares](explanation/comparison.md)
- [Supply chain](explanation/supply-chain.md)

## Decisions

- [0001: React only, ESM only](adr/0001-react-only-esm-only.md)
- [0002: Pure core, headless hook, styled component](adr/0002-pure-core-headless-hook-styled-component.md)
- [0003: Backspace selects first, then removes](adr/0003-two-step-backspace.md)
- [0004: Hidden inputs for form values](adr/0004-hidden-inputs-for-forms.md)
- [0005: Conventional Commits, release-please and trusted publishing](adr/0005-conventional-commits-release-please-trusted-publishing.md)
- [0006: Tab leaves the field](adr/0006-tab-leaves-the-field.md)
- [0007: Take ideas, not code](adr/0007-ideas-not-code.md)
- [0008: Combobox role on the input, tags outside the listbox](adr/0008-combobox-on-the-input.md)
- [0009: No form-associated custom element](adr/0009-no-form-associated-custom-element.md)
- [0010: Astro Starlight for the website, docs/ stays the source](adr/0010-starlight-for-the-website.md)
- [0011: Optional features carry their own weight, and the size budgets](adr/0011-optional-features-and-size-budgets.md)

## More

- [FAQ](faq.md)
- [Glossary](glossary.md)
- [Troubleshooting](troubleshooting.md)
- [llms.txt](../llms.txt): the index for language models
