import { TagsInput } from 'birka';
import { useState } from 'react';
import { PRESETS } from '../data/presets.ts';
import { LANGUAGES } from '../data/suggestions.ts';
import { LABEL_CLASS } from './classNames.ts';
import { strict } from './strict.tsx';

const DEFAULT_PRESET = 'pill';

/**
 * Preset switcher. The CSS for every preset is rendered by the page next to this island and
 * shown by the `data-preset` attribute this component sets on the closest `[data-theming]`.
 */
function ThemingDemoView() {
  const [id, setId] = useState(DEFAULT_PRESET);
  const preset = PRESETS.find((p) => p.id === id) ?? PRESETS[0];
  if (!preset) return null;

  return (
    <div className="theming-demo">
      <fieldset className="segmented">
        <legend className="sr-only">Preset</legend>
        {PRESETS.map((p) => (
          <label key={p.id}>
            <input
              type="radio"
              name="preset"
              value={p.id}
              checked={p.id === id}
              onChange={(event) => {
                setId(p.id);
                event.currentTarget.closest<HTMLElement>('[data-theming]')?.setAttribute('data-preset', p.id);
              }}
            />
            <span>{p.label}</span>
          </label>
        ))}
      </fieldset>
      <TagsInput
        id="theme-input"
        label="Frameworks"
        classNames={LABEL_CLASS}
        style={preset.vars}
        defaultValue={['React', 'Vite']}
        suggestions={LANGUAGES}
      />
      <p className="hint">{preset.note}</p>
    </div>
  );
}

export const ThemingDemo = strict(ThemingDemoView);
