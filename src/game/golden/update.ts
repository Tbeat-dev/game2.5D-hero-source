import { listGoldenScenarios, runGoldenScenario, writeGoldenRecord } from './goldenRunner';

if (!process.argv.includes('--update')) {
  console.error('Refusing to update golden files without explicit --update flag.');
  process.exit(1);
}

const started = Date.now();
const scenarios = listGoldenScenarios();
for (const { mode, hero } of scenarios) {
  const rec = runGoldenScenario(mode, hero);
  writeGoldenRecord(rec);
}
console.log(`Updated ${scenarios.length} golden files in ${((Date.now() - started) / 1000).toFixed(2)}s.`);
