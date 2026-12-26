// O contêiner só leva as pastas que o Dockerfile copia: tudo o que o servidor importa precisa estar nelas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

test('o Dockerfile copia tudo o que o servidor importa', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const stage = readFileSync(join(root, 'Dockerfile'), 'utf8').split(/^FROM /m).at(-1);
  const copied = [...stage.matchAll(/^COPY (?!--from)(\S+) \.\/(\S+)$/gm)].map(([, from]) => from);
  const packages = Object.keys(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).dependencies);
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    const path = relative(root, file);
    assert.ok(copied.some((from) => path.startsWith(`${from}/`)), `falta copiar ${path}`);
    for (const [, target] of readFileSync(file, 'utf8').matchAll(/^import .*from '([^']+)'|^export .*from '([^']+)'/gm)) {
      if (target?.startsWith('.')) visit(join(dirname(file), target));
      else if (target && !target.startsWith('node:')) assert.ok(packages.includes(target), `${target} não está em dependencies`);
    }
  };
  visit(join(root, 'server/index.js'));
  assert.ok(seen.size > 20);
});
