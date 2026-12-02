import { keySpec, type KeyFace } from '../lib/keys.ts';

function Face({ face, variant }: { face: KeyFace; variant?: 'k-mac' | 'k-other' }) {
  if (!face.label) return <span className={variant}>{face.text}</span>;
  return (
    <span className={variant}>
      <span aria-hidden="true">{face.text}</span>
      <span className="sr-only">{face.label}</span>
    </span>
  );
}

/** One keycap. Renders both platform faces, CSS shows the one for the visitor (see kbd.css). */
export function Kbd({ name }: { name: string }) {
  const spec = keySpec(name);
  return (
    <kbd className="kbd">
      {spec.mac === spec.other ? (
        <Face face={spec.mac} />
      ) : (
        <>
          <Face face={spec.mac} variant="k-mac" />
          <Face face={spec.other} variant="k-other" />
        </>
      )}
    </kbd>
  );
}

/** Keys pressed together, for example `['Mod', 'V']`. */
export function Shortcut({ keys }: { keys: readonly string[] }) {
  return (
    <span className="shortcut">
      {keys.map((name, index) => (
        <span key={`${name}-${index}`} style={{ display: 'contents' }}>
          {index > 0 ? (
            <span className="k-other k-plus" aria-hidden="true">
              +
            </span>
          ) : null}
          <Kbd name={name} />
        </span>
      ))}
    </span>
  );
}
