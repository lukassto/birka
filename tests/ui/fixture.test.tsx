import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SuggestionsFixture } from '../fixtures/suggestions-app';
import { expectNoViolations } from './helpers';

// The page the real-browser specs mount (e2e/support/fixture.ts). Rendering it here keeps it
// type-checked, linted and known to work before a browser starts.
describe('browser fixture', () => {
  it('renders every instance with a unique name and no axe violations', async () => {
    const { container } = render(<SuggestionsFixture />);
    const names = screen.getAllByRole('combobox').map((el) => el.getAttribute('id'));
    expect(names).toEqual([
      'grouped-input',
      'rich-input',
      'custom-input',
      'rtl-input',
      'move-input',
      'req-input',
      'extern-input',
    ]);
    await expectNoViolations(container);
  });
});
