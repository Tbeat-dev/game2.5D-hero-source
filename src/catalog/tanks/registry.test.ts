import assert from 'node:assert/strict';
import test from 'node:test';
import { getRpgSkillCost } from '../../game/rules';
import { HERO_REGISTRY, PLAYABLE_HERO_ORDER } from './registry';

test('displayed skill MP costs in HERO_REGISTRY match getRpgSkillCost for all 10 heroes', () => {
  const slots: Array<'q' | 'e' | 'r'> = ['q', 'e', 'r'];
  for (const heroId of PLAYABLE_HERO_ORDER) {
    const spec = HERO_REGISTRY[heroId];
    for (const slot of slots) {
      const expected = getRpgSkillCost(heroId, slot);
      assert.equal(
        spec.skills[slot].cost,
        expected,
        `${heroId}.${slot} cost mismatch: UI=${spec.skills[slot].cost} vs rules=${expected}`
      );
      assert.equal(
        spec.skills[slot].costLabel,
        `${expected} MP`,
        `${heroId}.${slot} costLabel mismatch`
      );
    }
  }
});
