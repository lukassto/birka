import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

const ROOT = process.cwd();

export const read = (path: string): string => readFileSync(join(ROOT, path), 'utf8');

function parse(path: string): ts.SourceFile {
  return ts.createSourceFile(path, read(path), ts.ScriptTarget.ES2022, true);
}

function memberNames(members: ts.NodeArray<ts.TypeElement>): string[] {
  return members.flatMap((member) => {
    const name = member.name;
    if (!name) return [];
    return ts.isIdentifier(name) || ts.isStringLiteral(name) ? [name.text] : [];
  });
}

/** The property names an interface declares itself, without those it inherits. */
export function interfaceMembers(path: string, name: string): string[] {
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isInterfaceDeclaration(node) && node.name.text === name) {
      found.push(...memberNames(node.members));
    }
    ts.forEachChild(node, visit);
  };
  visit(parse(path));
  if (found.length === 0) throw new Error(`${path} declares no interface ${name}`);
  return found;
}

/** The `type` literals of a union of object types, such as the reducer actions. */
export function unionTags(path: string, name: string): string[] {
  const tags: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isTypeAliasDeclaration(node) && node.name.text === name) {
      const collect = (inner: ts.Node): void => {
        if (
          ts.isPropertySignature(inner) &&
          ts.isIdentifier(inner.name) &&
          inner.name.text === 'type' &&
          inner.type &&
          ts.isLiteralTypeNode(inner.type) &&
          ts.isStringLiteral(inner.type.literal)
        ) {
          tags.push(inner.type.literal.text);
        }
        ts.forEachChild(inner, collect);
      };
      collect(node);
    }
    ts.forEachChild(node, visit);
  };
  visit(parse(path));
  if (tags.length === 0) throw new Error(`${path} declares no tagged union ${name}`);
  return tags;
}

/** The members of a union of string literals. */
export function literalUnion(path: string, name: string): string[] {
  const out: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isTypeAliasDeclaration(node) && node.name.text === name) {
      const collect = (inner: ts.Node): void => {
        if (ts.isLiteralTypeNode(inner) && ts.isStringLiteral(inner.literal)) {
          out.push(inner.literal.text);
        }
        ts.forEachChild(inner, collect);
      };
      collect(node.type);
    }
    ts.forEachChild(node, visit);
  };
  visit(parse(path));
  if (out.length === 0) throw new Error(`${path} declares no literal union ${name}`);
  return out;
}

/** Every file below a folder with one of the extensions, as repository paths. */
export function files(dir: string, extensions: readonly string[]): string[] {
  return readdirSync(join(ROOT, dir), { recursive: true, encoding: 'utf8' })
    .filter((file) => extensions.some((ext) => file.endsWith(ext)))
    .map((file) => `${dir}/${file}`);
}

/** The files directly in the repository root with one of the extensions. */
export function rootFiles(extensions: readonly string[]): string[] {
  return readdirSync(ROOT).filter((file) => extensions.some((ext) => file.endsWith(ext)));
}

export const unique = (values: Iterable<string>): string[] => [...new Set(values)].sort();

/** All matches of the first capture group. */
export function matches(text: string, pattern: RegExp): string[] {
  return unique([...text.matchAll(pattern)].map((m) => m[1] ?? ''));
}

/** The text inside backticks, anywhere in a Markdown text. */
export const codeSpans = (markdown: string): string[] => matches(markdown, /`([^`\n]+)`/g);

/** Identifier-like names inside the code spans and code blocks of a Markdown text. */
export function mentioned(markdown: string): Set<string> {
  const code = [...markdown.matchAll(/```[\s\S]*?```|`[^`\n]+`/g)].map((m) => m[0]).join('\n');
  return new Set(code.match(/[A-Za-z_$][\w$]*(?:-[A-Za-z]+)*/g) ?? []);
}

/**
 * The names in the first column of every table whose first header cell is `header`. A cell
 * may hold several names, and a name may carry a signature: `onChange(next, detail)`.
 */
export function tableNames(markdown: string, header: string): string[] {
  const names: string[] = [];
  let inside = false;
  for (const line of markdown.split('\n')) {
    if (!line.startsWith('|')) {
      inside = false;
      continue;
    }
    const first = line.split('|')[1]?.trim() ?? '';
    if (first === header) inside = true;
    else if (inside && !/^-+$/.test(first)) {
      for (const span of codeSpans(first)) names.push(span.replace(/[(=\s].*$/, ''));
    }
  }
  return unique(names);
}
