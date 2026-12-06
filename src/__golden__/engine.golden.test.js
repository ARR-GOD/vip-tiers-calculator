import { describe, it, expect } from 'vitest';
import { goldenPrograms, runProgram, runMigration } from './harness';

// Non-regression net: results pinned in engine.golden.json. A diff here means
// a calculation result changed — that requires a new engine version.
const results = Object.fromEntries(goldenPrograms().map(p => [p.name, runProgram(p)]));

describe('golden — calculation results are unchanged', () => {
  it('pins every program and the v1 migration', async () => {
    const json = JSON.stringify({ programs: results, migration: runMigration() }, null, 2) + '\n';
    await expect(json).toMatchFileSnapshot('./engine.golden.json');
  });

  it('covers at least 5 varied programs', () => {
    expect(Object.keys(results).length).toBeGreaterThanOrEqual(5);
    const scenarios = new Set(Object.values(results).map(r => r.program.settings.scenario));
    expect(scenarios).toEqual(new Set(['low', 'medium', 'high']));
  });
});
