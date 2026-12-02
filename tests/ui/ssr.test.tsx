// @vitest-environment node
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TagsInput } from '../../src';

describe('server rendering', () => {
  it('renders without touching window or document and produces stable ids', () => {
    expect(typeof window).toBe('undefined');
    const element = (
      <TagsInput aria-label="SSR" name="t" defaultValue={['a', 'b']} suggestions={['x']} required />
    );
    const first = renderToString(element);
    const second = renderToString(element);
    expect(first).toContain('role="combobox"');
    expect(first).toContain('name="t"');
    expect(first).toContain('value="a"');
    expect(first).toBe(second);
  });

  it('renders every part of the headless entry too', async () => {
    const { useTagsInput } = await import('../../src/headless');
    function Probe() {
      const api = useTagsInput({ defaultValue: ['one'] });
      return <p>{api.state.tags.length}</p>;
    }
    expect(renderToString(<Probe />)).toContain('1');
  });
});
