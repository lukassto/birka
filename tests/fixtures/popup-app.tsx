import type { CSSProperties, ReactElement, ReactNode } from 'react';
import { StrictMode, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { TagsInput } from '../../src';
import type { PortalTarget, Tag } from '../../src';
import { groups } from '../../src/groups';
import { portal as portalFeature } from '../../src/portal';
import { VirtualListbox } from '../../src/virtual';

const FEATURES = [groups, portalFeature];

/**
 * A small page for the popup tests in a real browser (`e2e/popup-*.spec.ts`). The query string
 * picks the scenario, so one bundle covers portal, windowing and recent tags.
 */
interface Scenario {
  wrap: 'plain' | 'overflow' | 'transform' | 'shadow';
  portal: 'none' | 'top' | 'container';
  virtual: boolean;
  count: number;
  grouped: boolean;
  recent: boolean;
  rtl: boolean;
  bottom: boolean;
  source: 'static' | 'async';
}

function readScenario(search: string): Scenario {
  const q = new URLSearchParams(search);
  const pick = <T extends string>(key: string, values: readonly T[]): T =>
    values.find((v) => v === q.get(key)) ?? values[0]!;
  return {
    wrap: pick('wrap', ['plain', 'overflow', 'transform', 'shadow']),
    portal: pick('portal', ['none', 'top', 'container']),
    virtual: q.has('virtual'),
    count: Number(q.get('count') ?? 30),
    grouped: q.has('grouped'),
    recent: q.has('recent'),
    rtl: q.has('rtl'),
    bottom: q.has('bottom'),
    source: pick('source', ['static', 'async']),
  };
}

const GROUP_SIZE = 7;

function makeTags(count: number, grouped: boolean): Tag[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `t${String(i)}`,
    label: `Item ${String(i).padStart(5, '0')}`,
    // Every third row is taller, so the windowing has to measure.
    ...(i % 3 === 1 ? { description: `Description of item ${String(i)}` } : {}),
    ...(grouped ? { group: `Group ${String(Math.floor(i / GROUP_SIZE)).padStart(4, '0')}` } : {}),
  }));
}

const WRAP: Record<Scenario['wrap'], CSSProperties> = {
  plain: {},
  overflow: { overflow: 'hidden', height: 90, border: '1px solid gray' },
  transform: { transform: 'translate(40px, 24px)' },
  shadow: {},
};

/** Events of the component, for assertions from the test. */
export interface FixtureLog {
  blur: number;
  focus: number;
  values: string[][];
}

/** Writes into the log from outside of the components, which must not change their props. */
interface Recorder {
  change: (labels: string[]) => void;
  blur: () => void;
  focus: () => void;
}

function Field({ s, record }: { s: Scenario; record: Recorder }): ReactElement {
  const tags = useMemo(() => makeTags(s.count, s.grouped), [s.count, s.grouped]);
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const [recent, setRecent] = useState<Tag[]>(() => (s.recent ? tags.slice(3, 10).reverse() : []));
  const portal: PortalTarget =
    s.portal === 'top' ? true : s.portal === 'container' ? () => container : false;
  const suggestions = useMemo(
    () =>
      s.source === 'async'
        ? (query: string) =>
            Promise.resolve(tags.filter((t) => t.label.toLowerCase().includes(query.toLowerCase())))
        : tags,
    [s.source, tags],
  );
  return (
    <>
      <div
        data-fixture-theme=""
        dir={s.rtl ? 'rtl' : undefined}
        style={
          { '--ti-popup-bg': 'rgb(250, 240, 230)', '--ti-fg': 'rgb(20, 30, 40)' } as CSSProperties
        }
      >
        <div data-fixture-wrap="" style={{ width: 320, ...WRAP[s.wrap] }}>
          <TagsInput<Tag>
            id="fx"
            label="Tags"
            valueType="tag"
            suggestions={suggestions}
            debounceMs={0}
            maxSuggestions={s.virtual ? Infinity : 30}
            matchStrategy="contains"
            portal={portal}
            features={FEATURES}
            recent={s.recent ? recent : undefined}
            maxRecent={3}
            {...(s.virtual ? { listbox: VirtualListbox } : {})}
            onChange={(next) => {
              record.change(next.map((t) => t.label));
            }}
            onAdd={(tag) => {
              setRecent((prev) => [tag, ...prev.filter((t) => t.id !== tag.id)]);
            }}
            onBlur={record.blur}
            onFocus={record.focus}
          />
        </div>
      </div>
      {/* Outside of the themed element: tokens only reach the popup if they are copied. */}
      <div ref={setContainer} data-fixture-container="" />
    </>
  );
}

function PopupFixture({ search, record }: { search: string; record: Recorder }): ReactNode {
  const s = readScenario(search);
  return (
    <StrictMode>
      <main
        style={{
          padding: 16,
          paddingTop: s.bottom ? 'calc(100vh - 160px)' : 16,
          minHeight: '200vh',
        }}
      >
        <h1 style={{ font: 'inherit', margin: 0 }}>Popup fixture</h1>
        <Field s={s} record={record} />
      </main>
    </StrictMode>
  );
}

/** Mounts the fixture into the page, or into a shadow root for the `shadow` scenario. */
export function mount(doc: Document = document): FixtureLog {
  const log: FixtureLog = { blur: 0, focus: 0, values: [] };
  const search = doc.defaultView?.location.search ?? '';
  const host = doc.createElement('div');
  host.id = 'host';
  doc.body.append(host);
  let target: Element | ShadowRoot = host;
  if (readScenario(search).wrap === 'shadow') {
    target = host.attachShadow({ mode: 'open' });
    const styles = doc.querySelector('style[data-birka]');
    if (styles) target.append(styles.cloneNode(true));
  }
  const mountPoint = doc.createElement('div');
  target.append(mountPoint);
  const record: Recorder = {
    change: (labels) => log.values.push(labels),
    blur: () => (log.blur += 1),
    focus: () => (log.focus += 1),
  };
  createRoot(mountPoint).render(<PopupFixture search={search} record={record} />);
  return log;
}
