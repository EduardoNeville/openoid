// Repo-side guard for the ROADMAP item 3 env split: the Node-only secret env
// file is mounted on the openoid service only, and the docs name both files.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(`${root}${p}`, 'utf8');

const compose = read('deploy/docker-compose.yml');
const shared = '/home/eduardoneville/.config/openoid-shared/env';
const secret = '/home/eduardoneville/.config/openoid-secret/env';

assert.ok(compose.includes(shared), 'compose reads the shared env file');
assert.ok(compose.includes(secret), 'compose reads the Node-only secret env file');
assert.equal(compose.split(secret).length - 1, 1, 'secret env file is listed exactly once');
assert.ok(compose.indexOf(shared) < compose.indexOf(secret), 'shared env file is listed first');

for (const doc of ['deploy/README.md', 'README.md', 'pages/docs/self-hosting.md']) {
  const text = read(doc);
  assert.ok(text.includes(shared), `${doc} documents the shared env file`);
  assert.ok(text.includes(secret), `${doc} documents the Node-only secret env file`);
}

console.log('✓ deploy env split: compose and docs consistent');
