import assert from 'node:assert/strict';
import test from 'node:test';
import { AudioDecodePriority, AudioDecodeQueue } from './audioDecodeQueue';

test('AudioDecodeQueue orders player core SFX before voice and other heroes', () => {
  const queue = new AudioDecodeQueue();
  queue.enqueue('/voice/other.mp3', AudioDecodePriority.OTHER_VOICE);
  queue.enqueue('/sfx/other_q.mp3', AudioDecodePriority.OTHER_SFX);
  queue.enqueue('/voice/player.mp3', AudioDecodePriority.PLAYER_VOICE);
  queue.enqueue('/sfx/player_q.mp3', AudioDecodePriority.PLAYER_CORE);
  queue.enqueue('/sfx/player_e.mp3', AudioDecodePriority.PLAYER_CORE);

  const order = queue.takeNext(5).map((item) => item.url);
  assert.deepEqual(order, [
    '/sfx/player_q.mp3',
    '/sfx/player_e.mp3',
    '/voice/player.mp3',
    '/sfx/other_q.mp3',
    '/voice/other.mp3',
  ]);
  assert.equal(queue.size(), 0);
});

test('AudioDecodeQueue deduplicates URLs and upgrades priority when requested higher', () => {
  const queue = new AudioDecodeQueue();
  assert.equal(queue.enqueue('/sfx/shared.mp3', AudioDecodePriority.OTHER_SFX), true);
  assert.equal(queue.enqueue('/sfx/shared.mp3', AudioDecodePriority.OTHER_VOICE), false);
  assert.equal(queue.size(), 1);

  // Upgrade priority to PLAYER_CORE
  assert.equal(queue.enqueue('/sfx/shared.mp3', AudioDecodePriority.PLAYER_CORE), true);
  queue.enqueue('/voice/player.mp3', AudioDecodePriority.PLAYER_VOICE);

  const next = queue.takeNext(1);
  assert.equal(next[0].url, '/sfx/shared.mp3');
  assert.equal(next[0].priority, AudioDecodePriority.PLAYER_CORE);
  assert.equal(queue.getStats().enqueuedTotal, 2);
  assert.equal(queue.getStats().dequeuedTotal, 1);
});

test('AudioDecodeQueue ignores empty entries and supports batching', () => {
  const queue = new AudioDecodeQueue();
  const added = queue.enqueueBatch(['/a.mp3', null, undefined, '', '/a.mp3', '/b.mp3'], AudioDecodePriority.OTHER_SFX);
  assert.equal(added, 2);
  assert.equal(queue.getStats().byPriority[AudioDecodePriority.OTHER_SFX], 2);
  queue.clear();
  assert.equal(queue.size(), 0);
});
