import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JOURNAL_CATALOG,
  addWishEntry,
  createEmptyJournalState,
  getDiscoveryStats,
  normalizeWishMessage,
  recordDiscoveries,
} from './journal';
import {
  computeSleepAudioFactor,
  computeSleepMistBoost,
  createOffTimer,
  formatTimerRemaining,
  startCozyTimer,
  stepCozyTimer,
} from './sleepTimer';
import {
  CHUNK_WIDTH,
  findNearestBiomeX,
  generateWorldChunk,
  getBiomeAtChunk,
  getBiomeAtWorldX,
} from './worldGen';

test('journal records unique catalog entries and computes stats', () => {
  const initial = createEmptyJournalState();
  const first = recordDiscoveries(initial, [
    'biome:spider_lily_valley',
    'flora:spider_lily',
    'invalid:unknown_id',
  ]);

  assert.equal(first.newlyDiscovered.length, 2);
  assert.deepEqual(first.nextState.discoveredIds, [
    'biome:spider_lily_valley',
    'flora:spider_lily',
  ]);

  // Recording already-known entries yields zero newly discovered items
  const duplicate = recordDiscoveries(first.nextState, ['biome:spider_lily_valley']);
  assert.equal(duplicate.newlyDiscovered.length, 0);
  assert.equal(duplicate.nextState, first.nextState);

  const stats = getDiscoveryStats(first.nextState);
  assert.equal(stats.total, JOURNAL_CATALOG.length);
  assert.equal(stats.discovered, 2);
  assert.equal(stats.byCategory.biome.discovered, 1);
  assert.equal(stats.byCategory.flora.discovered, 1);
});

test('journal wish normalization, validation, and bounded history', () => {
  assert.equal(normalizeWishMessage('   Mong   bình yên   đêm nay  '), 'Mong bình yên đêm nay');
  assert.equal(normalizeWishMessage('   '), '');

  let state = createEmptyJournalState();
  const emptyRes = addWishEntry(state, '   ', 'Thảo nguyên hoa', 1000);
  assert.equal(emptyRes.entry, null);
  assert.equal(emptyRes.nextState.wishes.length, 0);

  for (let i = 0; i < 35; i++) {
    const res = addWishEntry(state, `Lời nhắn số ${i}`, 'Bờ Biển Sương', 1000 + i);
    state = res.nextState;
    assert.ok(res.entry);
  }
  assert.equal(state.wishes.length, 30);
  assert.equal(state.wishes[0].message, 'Lời nhắn số 34');
});

test('sleep & focus timer countdown, completion flag, audio fade, and mist boost', () => {
  const off = createOffTimer();
  assert.equal(computeSleepAudioFactor(off), 1);
  assert.equal(computeSleepMistBoost(off), 0);

  const sleep = startCozyTimer('sleep', 15);
  assert.equal(sleep.durationSec, 900);
  assert.equal(computeSleepAudioFactor(sleep), 1);
  assert.equal(computeSleepMistBoost(sleep), 0);

  // Advance near end of sleep timer (final 30s inside 120s fade window)
  const late = stepCozyTimer(sleep, 870);
  assert.equal(late.justCompleted, false);
  assert.equal(late.nextState.remainingSec, 30);
  assert.equal(computeSleepAudioFactor(late.nextState), 0.25);
  assert.ok(computeSleepMistBoost(late.nextState) > 0.2);

  // Finish timer
  const done = stepCozyTimer(late.nextState, 40);
  assert.equal(done.justCompleted, true);
  assert.equal(done.nextState.completed, true);
  assert.equal(done.nextState.remainingSec, 0);
  assert.equal(computeSleepAudioFactor(done.nextState), 0);
  assert.equal(computeSleepMistBoost(done.nextState), 0.35);

  // Focus timer stays full volume (1) and adds zero sleep mist
  const focus = startCozyTimer('focus', 25);
  const focusLate = stepCozyTimer(focus, 1490);
  assert.equal(computeSleepAudioFactor(focusLate.nextState), 1);
  assert.equal(computeSleepMistBoost(focusLate.nextState), 0);

  assert.equal(formatTimerRemaining(0), '00:00');
  assert.equal(formatTimerRemaining(65.2), '01:06');
});

test('worldGen creates spider_lily_valley and misty_coast deterministically', () => {
  const seed = 42;
  const valleyX = findNearestBiomeX('spider_lily_valley', 0, seed);
  assert.equal(getBiomeAtWorldX(valleyX, seed), 'spider_lily_valley');

  const valleyChunkIndex = Math.floor(valleyX / CHUNK_WIDTH);
  const valleyChunkA = generateWorldChunk(valleyChunkIndex, seed, 'autumn');
  const valleyChunkB = generateWorldChunk(valleyChunkIndex, seed, 'autumn');
  assert.equal(valleyChunkA.biome, 'spider_lily_valley');
  assert.deepEqual(valleyChunkA, valleyChunkB);
  assert.ok(valleyChunkA.flowers.some((f) => f.kind === 'spider_lily'));

  const coastX = findNearestBiomeX('misty_coast', 0, seed);
  assert.equal(getBiomeAtWorldX(coastX, seed), 'misty_coast');
  const coastChunkIndex = Math.floor(coastX / CHUNK_WIDTH);
  assert.equal(getBiomeAtChunk(coastChunkIndex, seed), 'misty_coast');
  const coastChunk = generateWorldChunk(coastChunkIndex, seed, 'summer');
  assert.ok(coastChunk.brook?.isCoast === true);
});
