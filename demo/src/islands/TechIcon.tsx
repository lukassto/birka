import type { Tag } from 'birka';

/** A monogram for a tag, in the suggestion and in the chip. Decorative: birka hides the wrapper from assistive technology. */
export function renderTechIcon(tag: Tag) {
  return (
    <span className="tech-icon" data-group={tag.group ?? 'none'}>
      {Array.from(tag.label)[0]?.toUpperCase()}
    </span>
  );
}
