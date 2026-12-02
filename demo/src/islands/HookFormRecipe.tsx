import { TagsInput } from 'birka';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { RECIPE_UI } from '../data/recipes.ts';
import { RECIPE_SUGGESTIONS } from '../data/suggestions.ts';
import { LABEL_CLASS } from './classNames.ts';
import { strict } from './strict.tsx';

interface Values {
  tags: string[];
}

/** react-hook-form: controlled value, forwarded ref so a failed validation can focus the field. */
function HookFormRecipeView() {
  const { control, handleSubmit, reset, formState } = useForm<Values>({ defaultValues: { tags: [] } });
  const [result, setResult] = useState<string>(RECIPE_UI.formEmpty);
  const error = formState.errors.tags?.message;

  return (
    <div className="live-form">
      <form
        noValidate
        onSubmit={(e) => void handleSubmit((v) => { setResult(JSON.stringify(v.tags)); })(e)}
        onReset={() => {
          reset();
          setResult(RECIPE_UI.formEmpty);
        }}
        data-testid="hook-form-recipe"
      >
        <Controller
          name="tags"
          control={control}
          rules={{ validate: (v) => v.length >= 2 || RECIPE_UI.hookFormInvalid }}
          render={({ field }) => (
            <TagsInput
              id="hook-tags"
              label={RECIPE_UI.hookFormLabel}
              classNames={LABEL_CLASS}
              ref={field.ref}
              name={field.name}
              value={field.value}
              onChange={(next) => { field.onChange(next); }}
              onBlur={field.onBlur}
              suggestions={RECIPE_SUGGESTIONS}
              invalid={Boolean(error)}
              aria-describedby={error ? 'hook-tags-error' : undefined}
            />
          )}
        />
        {error ? (
          <p id="hook-tags-error" className="field-error">
            {error}
          </p>
        ) : null}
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
        <span className="readout-label">{RECIPE_UI.hookFormResult}</span>
        <pre data-testid="hook-result">{result}</pre>
      </div>
    </div>
  );
}

export const HookFormRecipe = strict(HookFormRecipeView);
