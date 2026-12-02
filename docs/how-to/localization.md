# Translate messages and support right to left

This page shows how to use the German and Russian catalogs, add a language and support RTL layouts.

## How do I use a built-in language?

```tsx
import { de } from "birka/locales/de";

<TagsInput locale="de" messages={de} aria-label="Fähigkeiten" />
```

`messages` carries the texts. `locale` sets the plural rules, so pass both.

Catalogs are separate entry points (`birka/locales/en`, `de` and `ru`, exporting `en`, `de` and `ru`), so unused ones are not bundled.

## How do I add a language?

Copy the English keys from [messages](../reference/messages.md), translate the values, pass the object as `messages` and set `locale` to your language tag. For languages with more than two plural forms, give `resultsCount` the forms `one`, `few`, `many` and `other`. A missing key falls back to English.

## How do I support right to left?

Set `dir="rtl"` on the component, or `dir="auto"` to follow the direction of the text. Layout uses logical CSS properties, and tag navigation flips the arrow keys. Test with real Arabic or Hebrew text and with mixed content.
