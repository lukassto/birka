# Glossary

- **Active descendant.** The option the screen reader treats as current while DOM focus stays on the input. Set with `aria-activedescendant`.
- **Combobox.** The ARIA role of the text input that controls a list of suggestions.
- **Commit.** Turning draft text into one or more tags through the pipeline of split, transform, checks and validate.
- **Controlled.** The parent owns `value` and updates it in `onChange`. The opposite is uncontrolled with `defaultValue`.
- **Create option.** The row `Add "text"` in the suggestion list. It is a real option.
- **Delimiter.** A key or character that commits the draft, such as Enter or a comma.
- **Draft.** The text typed into the input that is not a tag yet.
- **Headless.** Behaviour without markup or styling, here `useTagsInput`.
- **IME.** An input method editor for languages such as Japanese and Chinese. Keys during composition are not commands.
- **Live region.** The element with `role="status"` that screen readers read aloud when its text changes.
- **Listbox.** The popup with the suggestions, `role="listbox"`.
- **Provenance.** A signed statement by npm that a package was built by a given workflow from a given commit.
- **Roving tabindex.** A pattern where one item in a group has `tabindex="0"` and the rest `-1`, so the group is one Tab stop.
- **Part.** A piece of the component markup that you can give a class through `classNames`.
- **Tag.** One selected value, shown as a chip. Also the `Tag` type.
- **Trusted publishing.** Publishing to npm with a workflow identity instead of a stored token.
