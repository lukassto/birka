# Testing

This page states what the end-to-end suite checks, in which browsers, and how each check drives the page. Everything runs against the built demo, which installs the packed library tarball, so the tests exercise the files users install. Every test gets one attempt, there are no retries.

## Which commands run which checks?

| Command | What runs | Engines |
|---|---|---|
| `pnpm e2e` | Whole suite in `e2e/`: keyboard, forms, async, popup, focus, themes, RTL, SSR, axe, IME, accessibility tree, screen reader flow model, and every optional feature on the playground (`e2e/playground/`) | Chromium, Firefox, WebKit |
| `pnpm e2e:ime` | Composition and IME specs (`ime.spec.ts`, `ime-cdp.spec.ts`) | Chromium, Firefox, WebKit |
| `pnpm e2e:touch` | `e2e/touch/*.touch.ts` on four device descriptors | 4 devices x 3 engines = 12 projects |
| `pnpm e2e:assistive` | Real screen readers through Guidepup, on the OS the command runs on | See below |
| `pnpm e2e:assistive:model` | Accessibility tree states and the screen reader flows against a live-region reader, no OS permission | Chromium, Firefox, WebKit |

Set `E2E_PORT` to run any of them against a demo that is already being served on that port.

## How is the accessibility tree checked?

`e2e/a11y-tree.spec.ts` asserts the tree each engine builds (`toMatchAriaSnapshot`) next to the DOM facts a screen reader follows, in 11 states per engine: closed, open, active option, tag added, tag selected and removed, remove button, tag limit, async loading and error, German, Russian, read-only and disabled. For the active option it checks `aria-activedescendant`, `aria-posinset`, `aria-setsize` and that DOM focus stays in the input. For announcements it checks the exact live region text, for example `JavaScript added. 3 tags.`, `TypeScript selected. Press Backspace again to remove.` and `Maximum of 3 tags reached.`

`axe` runs on the demo in light, dark, RTL, read-only and disabled states (`e2e/a11y.spec.ts`).

## How are real screen readers driven?

[Guidepup](https://www.guidepup.dev) drives the real reader: VoiceOver on macOS, NVDA on Windows, Orca on Linux. `e2e/assistive/flows.ts` defines nine flows once, and `voiceover.sr.ts`, `nvda.sr.ts` and `orca.sr.ts` run them with the reader of that OS:

1. Focusing the field speaks the label and a combobox role.
2. Typing `jav` speaks `3 suggestions available`.
3. Arrow Down speaks the option with its position (`JavaScript`, `1 of 3`, then `Java`, `2 of 3`).
4. Enter adds the tag and speaks `JavaScript added. 3 tags.`
5. Backspace selects the last tag and speaks it, a second Backspace removes it and speaks `TypeScript removed. 1 tag.`
6. `maxTags` speaks `Maximum of 3 tags reached.`
7. Async source speaks `Loading suggestions`, then the count, and `Suggestions could not be loaded` on failure.
8. German speaks the German count, position and added message.
9. Russian speaks the Russian count and position.

Matching is tolerant on purpose. Spoken phrases are lower-cased, punctuation is dropped, and position words accept `of`, `von` and `из`, because readers differ in commas and role words. Each flow stores the complete spoken phrase log as a test attachment and prints it.

A reader records speech only while a command captures it. The flows therefore run every key press with full capture, wrap the DOM focus in `reader.capture()`, and listen again while they wait for a phrase, so a debounced live region is heard.

The readers differ in three places, and the flows allow for exactly these:

- **NVDA** speaks a word with a capital inside as two words (`Java Script`), so the label patterns accept a space there.
- **VoiceOver** has no speech events, only its last phrase. Guidepup asks for it after a command and can miss an announcement that is replaced within a second, for example by `collapsed`. `voiceover-recorder.ts` keeps one `osascript` process up for the whole test that asks about fifty times a second, also while a command runs, and reports a phrase only when it changes, so old speech never answers a new check. Every test attaches `voiceover-state` (VoiceOver process, accessibility permission, every phrase with its time) and, when it fails, a picture of the screen. The focus flow also presses VO-F3 (describe item), because the popup that opens on focus can cut the focus announcement short.
- **Orca** runs under a window manager (openbox). Its speech monitor window takes the keyboard focus on every start, and without a window manager the keys never reach the browser. The focus flow also asks "where am I" (Orca+KP_Enter), for the same reason as VO-F3. Focus mode is switched on for the whole test, because a field that a script focuses does not always switch Orca to it, and in browse mode Orca keeps the keys for itself. Text is typed through Playwright while Orca captures, as the Guidepup guide for Orca says, and Arrow Down, Enter and Backspace are real key events. Orca names the active option without `1 of 3`, so its option check asks for the label only. Orca needs two command aliases until `@guidepup/playwright` reads the commands that Guidepup 0.40.0 groups by service (`orca.sr.ts`).

What the workflow verifies on GitHub's runners today (pull request 6, six runs):

| Reader | Verified | Status in the workflow |
| --- | --- | --- |
| NVDA, Chromium and Firefox | All nine flows in both browsers, 18 of 18, in 4 of 6 runs. The other two runs passed 17 of 18, each with one Firefox test | Has to pass |
| Orca, Firefox | The focus announcement with label and role, the suggestion count in English, German and Russian, and the loading and error announcements, 3 of 9 flows | Diagnostic, `continue-on-error` |
| VoiceOver, WebKit and Chromium | 15 to 18 of 18 tests per run, 18 in one run of four. Focus, count, option position, Backspace, async and Russian pass every time. In the three flows where Enter adds a tag and closes the popup, VoiceOver sometimes says `collapsed` and never speaks the live region. The recorder asks every 20 ms and shows the phrase is absent, not missed | Diagnostic, `continue-on-error`, until the component announces after the popup has closed |

Orca runs under Xvfb, where Arrow Down, Enter and Backspace are echoed by Orca but stay outside the page, so its job covers the announcements that need no such key. A red Orca job is written to the job summary and opens no issue.

Projects per OS (`playwright.assistive.config.ts`): VoiceOver with WebKit and Chromium, NVDA with Chromium and Firefox, Orca with Firefox. Guidepup runs them serially and headed. The workflow `.github/workflows/assistive.yml` runs NVDA on `windows-2025`, Orca on `ubuntu-26.04` and VoiceOver on `macos-26` for pull requests that change `src/`, `e2e/assistive/` or the workflow, on demand and every night. It is not part of the required `gate`, and a nightly run in which NVDA fails opens an issue or comments on the open one. It sets the machine up with `guidepup setup --ci`, runs Orca under `xvfb-run dbus-run-session` with openbox, uploads the phrase logs and pins every action by commit SHA.

On a Mac, VoiceOver needs "Allow VoiceOver to be controlled with AppleScript" (VoiceOver Utility, General) and Accessibility permission for the terminal that runs the tests. `npx @guidepup/setup setup` can do this in one step.

### The live-region reader

`e2e/assistive/flows-live-region.spec.ts` runs the same nine flows with a stand-in reader that speaks what every screen reader receives from the browser: the focused combobox name and role, each live region update, and the active option with `aria-posinset` and `aria-setsize`. It runs in all three engines with no permission, 27 tests, so the phrases the real reader specs expect are checked on every `pnpm e2e`. Example phrase log of the arrow flow:

```text
["Your stack, combobox", "3 suggestions available. Use up and down arrows to review."]
["JavaScript, 1 of 3"]
["Java, 2 of 3"]
```

## How is IME checked?

Two drivers, both asserting the same outcome: an Enter that commits a conversion never adds a tag, and the committed text is a normal draft afterwards.

- **Chromium, real IME.** `ime-cdp.spec.ts` uses the DevTools protocol (`Input.imeSetComposition`, `Input.insertText`, `Input.dispatchKeyEvent` with key code 229): Enter during composition, a comma during composition, ArrowDown and Escape during composition.
- **All engines, event order.** `e2e/support/ime.ts` dispatches the documented event sequences inside the page: `keydown` (229, `isComposing`), `compositionstart`, `compositionupdate`, `input` with `isComposing` and `insertCompositionText`, the committing Enter, `compositionend`. The same flows run in Chromium next to the real IME, which shows the synthesis matches it.

Flows in `ime.spec.ts`: Japanese in the Chromium and Firefox order (Enter before `compositionend`), Safari order (`compositionend` first, then `keydown` with key code 229 and `isComposing` false), the Safari variant with key code 13 that only the 30 ms guard stops, the guard window itself (Enter at 0 ms is swallowed, Enter after 150 ms commits), Chinese pinyin with apostrophe, comma and Space during composition, Korean syllable boundaries (`compositionend` directly followed by `compositionstart`) with the double Enter, ArrowDown and Escape during composition, and a blur during composition.

## How are touch devices checked?

`playwright.touch.config.ts` runs `e2e/touch/*.touch.ts` on the Playwright descriptors iPhone 15, Pixel 7, iPad Pro 11 and Galaxy Tab S9, each moved to Chromium, Firefox and WebKit. Touch is on for all; `isMobile` is on for Chromium and WebKit (Firefox has no `isMobile` emulation). `touch.touch.ts` has 12 tests per project:

- Touch device and no sideways page scroll.
- Tap focuses the input and opens the popup on typing, and tap on the empty part of the box focuses the input.
- Tap on a suggestion adds it and keeps focus in the input.
- Tap on the remove button removes that tag only, and tap on a tag body removes nothing.
- Long press (pointerdown, hold, contextmenu) on a suggestion and a tag changes nothing.
- A finger swipe over a long popup scrolls it and selects nothing. In Chromium this is a real touch gesture through `Input.dispatchTouchEvent`. Firefox and WebKit receive the same touch and pointer events dispatched on the element the finger went down on, as implicit pointer capture does for a real finger, and the scroll position is then moved by script.
- Virtual keyboard: the layout viewport shrinks to 45 percent and the popup and input stay inside it.
- Coarse pointer: the remove button has a 44 by 44 px hit area (probed with `elementFromPoint`), and `(pointer: coarse)` matches in Chromium and WebKit.
- The tag limit message is visible.

`reorder.touch.ts` drags a tag by touch on the playground with its `reorderable` control switched on. `features.touch.ts` taps through the other optional features: move buttons, the cancel button of a pending tag, grouped options with icons, both portal modes, the windowed list and recent tags.

Suggestion rows are at least 44 px tall on a coarse pointer, which the suite asserts.

## Known limits of the drivers

- Playwright offers only `touchscreen.tap`. Multi-finger and long gestures are real in Chromium and dispatched events elsewhere, as described above.
- Playwright cannot emulate the iOS `visualViewport` that shrinks while the layout viewport stays. The keyboard test covers the Android behaviour, where the layout viewport shrinks.
- Playwright's WebKit on macOS goes back in history on Backspace in any focused input, including a plain `<input readonly>` with no library code. Its Linux build, which CI uses, keeps the page. `regressions.spec.ts` pins both (`WebKit on macOS navigates back on Backspace...`) and the read-only Backspace test pushes a history entry first so it checks the library logic in all three engines. The library itself consumes Backspace and Delete in a read-only input, which a second test asserts with `defaultPrevented`.
