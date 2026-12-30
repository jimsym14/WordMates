/** Run with tsx in isolation. No network or Firebase account needed. */
import assert from 'node:assert/strict';
import { fetchPlayView, getCachedPlayView, setCachedPlayView } from '../src/lib/play/client-cache';
import type { PlayView } from '../src/lib/play/server';

async function verify() {
  const fetchBefore = globalThis.fetch;
  const nowBefore = Date.now;
  const reads: ((view: Partial<PlayView>) => void)[] = [];
  globalThis.fetch = () => new Promise((resolve) => {
    reads.push((view) => resolve(Response.json(view)));
  });
  const flush = () => new Promise<void>((resolve) => setImmediate(resolve));
  try {
    const a = fetchPlayView('alice', 'room');
    assert.equal(fetchPlayView('alice', 'room'), a);
    const b = fetchPlayView('bob', 'room');
    await flush();
    assert.equal(reads.length, 2);
    reads[0]({ status: 'live', names: { alice: 'You' } });
    reads[1]({ status: 'live', names: { bob: 'You' } });
    await Promise.all([a, b]);
    assert.deepEqual(getCachedPlayView('alice', 'room')?.names, { alice: 'You' });
    assert.deepEqual(getCachedPlayView('bob', 'room')?.names, { bob: 'You' });
    assert.equal(getCachedPlayView(null, 'room'), null);

    const slow = fetchPlayView('alice', 'room');
    await flush();
    const final = { status: 'done' } as PlayView;
    setCachedPlayView('alice', 'room', final);
    reads[2]({ status: 'live' });
    assert.equal(await slow, final, 'late poll must not undo the final move');
    assert.equal(await fetchPlayView('alice', 'room'), final);
    assert.equal(reads.length, 3);

    Date.now = () => nowBefore() + 31_000;
    const updated = fetchPlayView('alice', 'room');
    await flush();
    reads[3]({ status: 'done', rematchId: 'next' });
    assert.equal((await updated).rematchId, 'next');
    console.log('PASS play cache isolation, deduplication, delayed reads and rematch refresh');
  } finally {
    globalThis.fetch = fetchBefore;
    Date.now = nowBefore;
  }
}
void verify();
