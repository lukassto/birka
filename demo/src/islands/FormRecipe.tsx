import { TagsInput } from 'birka';
import { useState, type SubmitEvent } from 'react';
import { RECIPE_UI } from '../data/recipes.ts';
import { RECIPE_SUGGESTIONS } from '../data/suggestions.ts';
import { LABEL_CLASS } from './classNames.ts';
import { strict } from './strict.tsx';

/** A plain form: the browser collects the tags through FormData, no state in between. */
function FormRecipeView() {
  const [submitted, setSubmitted] = useState<readonly string[] | null>(null);

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget).getAll('tags');
    setSubmitted(values.map(String));
  };

  return (
    <div className="live-form">
      <form onSubmit={onSubmit} onReset={() => { setSubmitted(null); }} data-testid="form-recipe">
        <TagsInput
          id="form-tags"
          label={RECIPE_UI.requiredLabel}
          classNames={LABEL_CLASS}
          name="tags"
          required
          defaultValue={['forms']}
          suggestions={RECIPE_SUGGESTIONS}
        />
        <p className="hint">{RECIPE_UI.requiredHint}</p>
        <div className="button-row">
          <button type="submit" className="button" data-variant="primary" data-size="sm">
            {RECIPE_UI.submit}
          </button>
          <button type="reset" className="button" data-size="sm">
            {RECIPE_UI.reset}
          </button>
        </div>
      </form>
      <div className="readout">
        <span className="readout-label">{RECIPE_UI.formResult}</span>
        <pre data-testid="form-result">{submitted === null ? RECIPE_UI.formEmpty : JSON.stringify(submitted)}</pre>
      </div>
    </div>
  );
}

export const FormRecipe = strict(FormRecipeView);
