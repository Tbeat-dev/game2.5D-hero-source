import test from 'node:test';
import assert from 'node:assert/strict';
import { resolvePassiveBasicAttackOverride } from './rules';

test('resolvePassiveBasicAttackOverride maps Zoro Phản Kiếm and Sasuke Phản Công to basic attack', () => {
  assert.equal(
    resolvePassiveBasicAttackOverride({ heroId: 'zoro', reflectCharges: 0, sasukeCounterMarkTimer: 0 }),
    null
  );
  assert.equal(
    resolvePassiveBasicAttackOverride({ heroId: 'zoro', reflectCharges: 2, sasukeCounterMarkTimer: 0 }),
    'zoroReflect'
  );
  assert.equal(
    resolvePassiveBasicAttackOverride({ heroId: 'sasuke', reflectCharges: 0, sasukeCounterMarkTimer: 0 }),
    null
  );
  assert.equal(
    resolvePassiveBasicAttackOverride({ heroId: 'sasuke', reflectCharges: 0, sasukeCounterMarkTimer: 2.5 }),
    'sasukeCounter'
  );
  assert.equal(
    resolvePassiveBasicAttackOverride({ heroId: 'doraemon', reflectCharges: 3, sasukeCounterMarkTimer: 2 }),
    null
  );
});
