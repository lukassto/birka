// @vitest-environment node
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

// Lints a probe text as if it lived in a real source file, with the repository's own
// eslint.config.js. Proves the layer rules fail on a violation, not only that they exist.
const eslint = new ESLint({ cwd: process.cwd() });

async function rulesHit(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).map((m) => m.ruleId ?? 'parse-error');
}

describe('layer boundaries (ui -> react -> core -> nothing)', () => {
  it('core may not import React', async () => {
    const hit = await rulesHit(
      'src/core/ids.ts',
      "import { useId } from 'react';\nexport const x = useId;\n",
    );
    expect(hit).toContain('no-restricted-imports');
  });

  it('core may not import react, ui or locales layers', async () => {
    for (const target of ['../react/useTagsInput', '../ui/Chip', '../locales/de']) {
      const hit = await rulesHit('src/core/ids.ts', `import '${target}';\n`);
      expect(hit, target).toContain('no-restricted-imports');
    }
  });

  it('core may not touch the DOM', async () => {
    const hit = await rulesHit(
      'src/core/ids.ts',
      'export const el = (): unknown => document.body;\n',
    );
    expect(hit).toContain('no-restricted-globals');
  });

  it('react may not import ui', async () => {
    const hit = await rulesHit('src/react/useLatest.ts', "import '../ui/Chip';\n");
    expect(hit).toContain('no-restricted-imports');
  });

  it('locales may not import react or ui', async () => {
    const hit = await rulesHit('src/locales/de.ts', "import '../ui/Chip';\n");
    expect(hit).toContain('no-restricted-imports');
  });

  it('allowed directions stay clean', async () => {
    const react = await rulesHit(
      'src/react/useLatest.ts',
      "import type { Tag } from '../core/types';\nexport type T = Tag;\n",
    );
    expect(react).not.toContain('no-restricted-imports');
    const ui = await rulesHit(
      'src/ui/Chip.tsx',
      "import { useTagsInput } from '../react/useTagsInput';\nexport const f = useTagsInput;\n",
    );
    expect(ui).not.toContain('no-restricted-imports');
  });
});
