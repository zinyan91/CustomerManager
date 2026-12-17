import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createQueue } from './antigravity-queue.mjs';

test('giữ hai lượt, bỏ yêu cầu đã hủy và cấp chỗ theo thứ tự', async () => {
  const acquire = createQueue(2, 2);
  const signal = new AbortController().signal;
  const first = await acquire(signal);
  const second = await acquire(signal);
  const controller = new AbortController();
  const cancelled = acquire(controller.signal);
  const third = acquire(signal);
  assert.equal(await acquire(signal), undefined);
  controller.abort();
  assert.equal(await cancelled, undefined);
  const fourth = acquire(signal);
  second();
  const done = await third;
  done();
  (await fourth)();
  first();
  assert.equal(typeof await acquire(signal), 'function');
});
