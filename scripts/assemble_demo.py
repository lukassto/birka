"""Check the recorded frames pixel by pixel, then write the animated WebP and the static PNG.

Pillow only, run with `python3 -I`. Called by scripts/record-demo.ts.

usage: assemble_demo.py MANIFEST OUT_WEBP OUT_PNG [--scale 1.0] [--lossy QUALITY]

The checks fail the run:
- every frame has the size of the first one,
- no pixel differs from the first frame outside the union box of the manifest,
- the last frame equals the first one, so the loop has no seam,
- the written file is within the size budget and, when lossless, decodes to the recorded frames.
"""

import argparse
import json
import sys
from pathlib import Path

from PIL import Image, ImageChops

Box = tuple[int, int, int, int]


class CheckError(Exception):
    """A recording that must not be published."""


def load(manifest: Path) -> tuple[dict, list[Image.Image]]:
    data = json.loads(manifest.read_text(encoding="utf-8"))
    frames = [Image.open(manifest.parent / entry["file"]).convert("RGBA") for entry in data["frames"]]
    if not frames:
        raise CheckError("no frames")
    return data, frames


def changed_box(first: Image.Image, frame: Image.Image) -> Box | None:
    return ImageChops.difference(first, frame).getbbox(alpha_only=False)


def check_frames(frames: list[Image.Image], union: Box) -> Box:
    """Returns the box that holds every change of the whole recording."""
    first = frames[0]
    left, top, right, bottom = first.width, first.height, 0, 0
    for index, frame in enumerate(frames):
        if frame.size != first.size:
            raise CheckError(f"frame {index} is {frame.size}, the first frame is {first.size}")
        box = changed_box(first, frame)
        if box is None:
            continue
        if box[0] < union[0] or box[1] < union[1] or box[2] > union[2] or box[3] > union[3]:
            raise CheckError(f"frame {index} changes pixels in {box}, outside the allowed box {union}")
        left, top, right, bottom = min(left, box[0]), min(top, box[1]), max(right, box[2]), max(bottom, box[3])
    if changed_box(first, frames[-1]) is not None:
        raise CheckError("the last frame differs from the first one: the loop would jump")
    return (left, top, right, bottom)


def rotated(data: dict, frames: list[Image.Image]) -> tuple[list[Image.Image], list[int]]:
    """The loop as it is published: it starts at the frame the manifest names, with the list open.

    The recording itself starts with an empty field. Starting the file one frame into the hold of
    the still image makes the first paint show the list, and the last frame is that same picture.
    """
    times = [entry["at"] for entry in data["frames"]] + [data["durationMs"]]
    holds = [times[index + 1] - times[index] for index in range(len(frames))]
    start = data.get("start", 0)
    return frames[start:] + frames[:start], holds[start:] + holds[:start]


def merge_repeats(frames: list[Image.Image], holds: list[int]) -> tuple[list[Image.Image], list[int]]:
    """Frames that equal their predecessor become one longer frame."""
    images: list[Image.Image] = []
    durations: list[int] = []
    for frame, hold in zip(frames, holds):
        if images and changed_box(images[-1], frame) is None:
            durations[-1] += hold
        else:
            images.append(frame)
            durations.append(hold)
    return images, durations


def resized(image: Image.Image, scale: float) -> Image.Image:
    if scale == 1.0:
        return image
    size = (max(1, round(image.width * scale)), max(1, round(image.height * scale)))
    return image.resize(size, Image.Resampling.LANCZOS)


def write_webp(out: Path, images: list[Image.Image], durations: list[int], lossy: int | None) -> None:
    quality = {"lossless": True, "quality": 100} if lossy is None else {"quality": lossy}
    images[0].save(
        out, format="WEBP", save_all=True, append_images=images[1:], duration=durations, loop=0,
        method=6, exact=True, minimize_size=True, **quality,
    )


def check_written(out: Path, images: list[Image.Image], durations: list[int], lossless: bool) -> None:
    """A lossy file may merge frames that became equal, so only its size and play time are checked."""
    with Image.open(out) as written:
        if written.size != images[0].size:
            raise CheckError(f"{out.name}: frames of {written.size}, expected {images[0].size}")
        if lossless and written.n_frames != len(images):
            raise CheckError(f"{out.name}: {written.n_frames} frames, expected {len(images)}")
        total = 0
        for index in range(written.n_frames):
            written.seek(index)
            written.load()
            total += int(written.info.get("duration", 0))
            if lossless and changed_box(images[index], written.convert("RGBA")) is not None:
                raise CheckError(f"{out.name}: frame {index} does not decode to the recorded frame")
        if total != sum(durations):
            raise CheckError(f"{out.name}: plays {total} ms, the recording is {sum(durations)} ms")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("manifest", type=Path)
    parser.add_argument("webp", type=Path)
    parser.add_argument("png", type=Path)
    parser.add_argument("--scale", type=float, default=1.0)
    parser.add_argument("--lossy", type=int, default=None)
    args = parser.parse_args()

    try:
        data, frames = load(args.manifest)
        union: Box = tuple(data["union"])
        frames, holds = rotated(data, frames)
        changes = check_frames(frames, union)
        poster = resized(frames[0], args.scale)
        images, durations = merge_repeats(frames, holds)
        images = [resized(image, args.scale) for image in images]
        write_webp(args.webp, images, durations, args.lossy)
        check_written(args.webp, images, durations, lossless=args.lossy is None)
        poster.save(args.png, format="PNG", optimize=True)
        kb = args.webp.stat().st_size / 1024
        if kb > data["budgetKb"]:
            raise CheckError(f"{args.webp.name} is {kb:.0f} KB, the budget is {data['budgetKb']} KB")
    except CheckError as error:
        # A rejected recording leaves no file behind that could be committed by mistake.
        args.webp.unlink(missing_ok=True)
        args.png.unlink(missing_ok=True)
        print(f"recording rejected: {error}", file=sys.stderr)
        return 1

    width, height = images[0].size
    log = (
        f"{args.webp.name}: {len(frames)} recorded frames, {len(images)} distinct, {width}x{height}px, "
        f"{sum(durations)} ms, {kb:.0f} KB. Pixels change only inside {changes}, allowed {union}. "
        f"Last frame equals the first. {args.png.name}: {args.png.stat().st_size / 1024:.0f} KB."
    )
    print(json.dumps({"width": width, "height": height, "frames": len(images), "kb": round(kb), "log": log}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
