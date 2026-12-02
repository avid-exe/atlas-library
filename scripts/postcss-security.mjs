import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
// Exercise the copy Next actually resolves, not just our direct dependency.
const nextRequire = createRequire(require.resolve('next/package.json'));
const postcss = nextRequire('postcss');

test('Next PostCSS does not load an arbitrary external source map', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'atlas-postcss-'));
  try {
    const mapPath = join(dir, 'private.map');
    writeFileSync(mapPath, JSON.stringify({ version: 3, sources: ['private.txt'], names: [], mappings: '', sourcesContent: ['ATLAS_PRIVATE_FIXTURE'] }));
    for (const annotation of [mapPath, mapPath.replaceAll('\\', '/')]) {
      const result = await postcss([]).process(`a{color:red}\n/*# sourceMappingURL=${annotation} */`, { map: { inline: false } });
      assert.equal(JSON.stringify(result.map?.toJSON()).includes('ATLAS_PRIVATE_FIXTURE'), false);
    }
    const normal = await postcss([]).process('a{color:red}', { from: undefined, map: false });
    assert.equal(normal.css, 'a{color:red}');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
