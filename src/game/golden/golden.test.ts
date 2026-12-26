import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  diffGolden,
  getGoldenFilePath,
  listGoldenScenarios,
  readGoldenRecord,
  runGoldenScenario,
} from './goldenRunner';

const scenarios = listGoldenScenarios();

for (const { mode, hero } of scenarios) {
  test(`golden: ${mode}_${hero}`, () => {
    const filePath = getGoldenFilePath(mode, hero);
    assert.ok(
      fs.existsSync(filePath),
      `Missing golden file ${filePath}. Run "npm run golden:update" intentionally with a note in docs/DECISIONS.md.`
    );
    const expected = readGoldenRecord(mode, hero);
    const actual = runGoldenScenario(mode, hero);
    if (actual.hash !== expected.hash) {
      const diffs = diffGolden(expected, actual);
      assert.fail(
        `Golden mismatch for ${mode}_${hero} (expected hash ${expected.hash.slice(0, 12)}, got ${actual.hash.slice(0, 12)}):\n` +
          diffs.join('\n')
      );
    }
  });
}
