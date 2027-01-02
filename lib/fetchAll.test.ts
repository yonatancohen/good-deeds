import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fetchAll } from './fetchAll';

function table(total: number, max = 1000) {
  const all = Array.from({ length: total }, (_, i) => i);
  return async (from: number, to: number) => ({
    data: all.slice(from, Math.min(to + 1, from + max)), error: null, count: total,
  });
}

describe('fetchAll', () => {
  for (const total of [0, 1, 999, 1000, 1001, 1560, 3000]) {
    it(`returns all ${total} rows once, in order`, async () => {
      const { data } = await fetchAll(table(total));
      assert.deepEqual(data, Array.from({ length: total }, (_, i) => i));
    });
  }
  it('copes with a lower server limit', async () => {
    assert.equal((await fetchAll(table(950, 300))).data.length, 950);
  });
  it('fails as a whole when a later page fails', async () => {
    const ok = table(1500);
    const res = await fetchAll(async (from, to) =>
      from ? { data: null, error: { message: 'offline' } } : ok(from, to));
    assert.equal(res.error?.message, 'offline');
    assert.deepEqual(res.data, []);
  });
});
