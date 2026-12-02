import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import fc from 'fast-check';
import { afterEach, inject } from 'vitest';

// One seed for the whole run, read and printed by tests/global-setup.ts. The switch between the
// fixed seed of the gate and a random one is in tests/support/property-settings.ts, and no test
// passes its own seed to fc.assert. A property that sets its own numRuns keeps it, see the use
// of fc.readConfigureGlobal in the tests.
const runs = inject('propertyRuns');
fc.configureGlobal({ seed: inject('propertySeed'), ...(runs === null ? {} : { numRuns: runs }) });

afterEach(() => {
  cleanup();
});
