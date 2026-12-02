import { StrictMode, type ComponentType } from 'react';

/**
 * Every island runs in StrictMode, so the site (and the end-to-end suite on top of it) exercises
 * the component with double-invoked effects, as a consumer's development build would.
 */
export function strict<Props extends object>(Component: ComponentType<Props>): ComponentType<Props> {
  function Strict(props: Props) {
    return (
      <StrictMode>
        <Component {...props} />
      </StrictMode>
    );
  }
  Strict.displayName = `Strict(${Component.displayName ?? Component.name})`;
  return Strict;
}
