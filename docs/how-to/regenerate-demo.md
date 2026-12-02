# Regenerate the demo recording

This page explains how to produce the animation at the top of the README: `assets/demo-light.webp` and `assets/demo-dark.webp`, plus the still images `assets/demo-light.png` and `assets/demo-dark.png` that readers with reduced motion get.

## What is recorded?

The hero card of the landing page from the built site, so the README shows the component as it ships. The script removes the rest of the page, pins the card to a fixed box on a transparent background and plays one loop: type `re`, move to Redux with ArrowDown, add it with Enter, paste a list of three, select and remove the last tag with Backspace, then select all and clear the field. The recording runs from an empty field back to an empty field. The published file starts in the middle of that, with the list open and Redux highlighted, so the first picture a reader sees shows the suggestions.

## How do I record it?

```sh
pnpm demo:build
pnpm demo:record --preview --out /tmp/birka-demo    # half size and lossy, for a first look
pnpm demo:record                                    # full quality, writes the four files in assets/
```

The script serves `demo/dist` itself, so no preview server has to run. It needs the Playwright Chromium (`pnpm exec playwright install chromium`) and Python 3 with Pillow for `scripts/assemble_demo.py`.

| Option | Effect |
| --- | --- |
| `--preview` | Half size, lossy, small. The checks still run. |
| `--out <dir>` | Write the files to another folder. |
| `--keep <dir>` | Keep the PNG frames and the manifest. |
| `--url <url>` | Record from a site that already runs, for example `http://localhost:4173/birka/`. |

Run it for a release that changes the look or the interaction, not on every commit. Two runs on the same machine give the same files, byte for byte.

## Why does nothing jump?

A recording is a list of screenshots at scripted times, not a video of a running page.

- Timers run on Playwright's clock, which the script moves 1/30 s per frame.
- CSS transitions are paused when they start and set to the frame time, so the fade of the list and of a new tag is the component's own, one step per frame.
- The caret is the browser's. Its blinking is switched off and scripted.
- The list opens in the space the hero card reserves for it, so the card has one size for the whole loop.

## What does the script check?

The run fails and leaves no output file when one of these does not hold:

- The card and the reserved list space have the same `getBoundingClientRect()` in every frame.
- The field has the same box in every frame with the same number of tag rows.
- An open list stays inside its reserved space.
- No pixel differs from the first frame outside one box: the field with its focus ring plus the list space with the list shadow.
- The last frame equals the first frame pixel for pixel.
- The written WebP decodes to the recorded frames and plays for the scripted time.
- Light and dark have the same dimensions, and each file is at most 500 KB.

## How do I change the story?

Edit `STORY` in `scripts/record-demo.ts`: each step has a time in milliseconds and a key press or paste. Keep the field empty at the end, or the loop does not close and the run fails. `poster: true` marks the step where the published loop starts. Its frame is also the still image, so leave a pause after it.
