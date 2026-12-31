import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { languages } from '../lib/languages.ts';
import { validateCatalog } from '../lib/i18n.ts';

// Run after the production build. Source imports alone cannot detect catalogs
// accidentally omitted by the bundler's dynamic-import transformation.
test('production output contains all 30 loadable language chunks', async () => {
  const directory = new URL('../dist/client/_next/static/chunks/', import.meta.url);
  const files = readdirSync(directory);
  for (const { code } of languages.filter(l => !['tr', 'en'].includes(l.code))) {
    const matches = files.filter(file => file.startsWith(code + '-') && file.endsWith('.js'));
    assert.equal(matches.length, 1, code + ' must have one production chunk');
    const catalog = await import(new URL(matches[0], directory));
    assert.ok(validateCatalog(catalog.default), code + ' production messages must be complete');
  }
});
