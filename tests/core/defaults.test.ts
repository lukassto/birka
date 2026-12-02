import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../../src/core/config';
import * as defaults from '../../src/core/defaults';

describe('DEFAULTS', () => {
  it('lists every default value of defaults.ts, under the same name and with the same value', () => {
    expect({ ...DEFAULTS }).toEqual({ ...defaults });
    expect(Object.keys(DEFAULTS).sort()).toEqual(Object.keys(defaults).sort());
  });
});
