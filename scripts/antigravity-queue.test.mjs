import { test } from 'vitest';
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

test('release bỏ qua entry đã aborted và không rò rỉ slot khi gọi release hai lần', async () => {
  const acquire = createQueue(1, 3);
  const shared = new AbortController();
  const live = new AbortController();

  const first = await acquire(shared.signal);
  assert.equal(typeof first, 'function');

  shared.signal.addEventListener('abort', () => first(), { once: true });
  const abortedWaiter = acquire(shared.signal);
  const liveWaiter = acquire(live.signal);

  shared.abort();
  assert.equal(await abortedWaiter, undefined);
  const granted = await liveWaiter;
  assert.equal(typeof granted, 'function');

  granted();
  granted();
  const next = await acquire(live.signal);
  assert.equal(typeof next, 'function');
  next();
});
