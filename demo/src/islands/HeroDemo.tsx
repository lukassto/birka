import { TagsInput } from 'birka';
import { useState } from 'react';
import { HERO } from '../data/hero.ts';
import { LANGUAGES, STARTER_TAGS } from '../data/suggestions.ts';
import { LABEL_CLASS } from './classNames.ts';
import { strict } from './strict.tsx';

/**
 * The hero field. Space for the suggestion list is reserved below it, so opening the list moves
 * nothing. Until the field has focus that space shows a preview of the list built from the same
 * markup and data. It is inert and hidden from assistive technology: a click anywhere on the
 * stage focuses the input, and the real list opens in the same place.
 */
function HeroDemoView() {
  const [value, setValue] = useState<string[]>([...STARTER_TAGS]);
  const preview = LANGUAGES.filter((name) => !value.includes(name)).slice(0, HERO.visibleOptions);

  return (
    <div
      className="hero-demo"
      data-testid="hero-demo"
      onPointerDown={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest('[data-ti-box]')) return;
        event.preventDefault();
        event.currentTarget.querySelector<HTMLInputElement>('[data-ti-input]')?.focus();
      }}
    >
      <TagsInput
        id="hero-input"
        label={HERO.fieldLabel}
        classNames={LABEL_CLASS}
        value={value}
        onChange={setValue}
        suggestions={LANGUAGES}
        maxSuggestions={HERO.visibleOptions}
        placeholder={HERO.placeholder}
      />
      <div className="hero-popup-slot" data-testid="hero-popup-slot">
        <div className="hero-preview" data-ti-root="" data-testid="hero-preview" aria-hidden="true" inert>
          <div data-ti-popup="">
            <ul data-ti-listbox="">
              {preview.map((name) => (
                <li key={name} data-option="">
                  <span>{name}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

export const HeroDemo = strict(HeroDemoView);
