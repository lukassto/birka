import { TagsInput } from 'birka';
import { PASTE_DEMO } from '../data/hero.ts';
import { RECIPE_SUGGESTIONS } from '../data/suggestions.ts';
import { copyText } from '../lib/toast.ts';
import { LABEL_CLASS } from './classNames.ts';
import { strict } from './strict.tsx';

/** A field to try the shortcuts in, with a sample list to copy and paste. */
function PasteDemoView() {
  return (
    <div className="paste-demo" data-testid="paste-demo">
      <TagsInput
        id="paste-input"
        label={PASTE_DEMO.fieldLabel}
        classNames={LABEL_CLASS}
        defaultValue={[...PASTE_DEMO.starter]}
        suggestions={RECIPE_SUGGESTIONS}
        placeholder={PASTE_DEMO.placeholder}
      />
      <div className="paste-sample">
        <code>{PASTE_DEMO.sampleText}</code>
        <button
          type="button"
          className="button"
          data-size="sm"
          onClick={() => void copyText(PASTE_DEMO.sampleText, PASTE_DEMO.sampleWhat)}
        >
          {PASTE_DEMO.sampleLabel}
        </button>
      </div>
    </div>
  );
}

export const PasteDemo = strict(PasteDemoView);
