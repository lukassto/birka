import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import fc from 'fast-check';
import { afterEach, inject } from 'vitest';

// One seed for all property tests of the run, read and printed by tests/global-setup.ts. The
// switch is in tests/support/property-settings.ts. No test passes its own seed to fc.assert.
const runs = inject('propertyRuns');
fc.configureGlobal({ seed: inject('propertySeed'), ...(runs === null ? {} : { numRuns: runs }) });

afterEach(() => {
  cleanup();
});
