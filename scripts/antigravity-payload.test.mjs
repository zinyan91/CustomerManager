import { EventEmitter } from 'node:events';
import assert from 'node:assert/strict';
import { test } from 'vitest';
import { PayloadError, readPayload } from './antigravity-payload.mjs';
import { createQueue } from './antigravity-queue.mjs';

function makeReq(headers = {}) {
  const req = new EventEmitter();
  req.headers = headers;
  req.paused = false;
  req.pause = () => { req.paused = true; };
  return req;
}

test('readPayload đọc JSON hợp lệ trước khi giữ slot hàng đợi', async () => {
  const req = makeReq();
  const promise = readPayload(req, new AbortController().signal, { maxBytes: 1024, timeoutMs: 500 });
  req.emit('data', Buffer.from('{"contents":[{"role":"user","parts":[{"text":"hi"}]}]}'));
  req.emit('end');
  const payload = await promise;
  assert.equal(payload.contents[0].parts[0].text, 'hi');
});

test('readPayload trả 400 cho JSON lỗi hoặc không phải object', async () => {
  const bad = makeReq();
  const pBad = readPayload(bad, new AbortController().signal);
  bad.emit('data', Buffer.from('{bad-json'));
  bad.emit('end');
  await assert.rejects(pBad, (err) => err instanceof PayloadError && err.status === 400);

  const arr = makeReq();
  const pArr = readPayload(arr, new AbortController().signal);
  arr.emit('data', Buffer.from('[]'));
  arr.emit('end');
  await assert.rejects(pArr, (err) => err instanceof PayloadError && err.status === 400);
});

test('readPayload trả 413 khi vượt giới hạn content-length hoặc luồng chunk', async () => {
  const byHeader = makeReq({ 'content-length': '200' });
  await assert.rejects(
    readPayload(byHeader, new AbortController().signal, { maxBytes: 100 }),
    (err) => err instanceof PayloadError && err.status === 413,
  );

  const byStream = makeReq();
  const pStream = readPayload(byStream, new AbortController().signal, { maxBytes: 10 });
  byStream.emit('data', Buffer.from('01234567890'));
  await assert.rejects(pStream, (err) => err instanceof PayloadError && err.status === 413);
  assert.equal(byStream.paused, true);
});

test('readPayload trả 408 khi quá hạn đọc body hoặc signal hủy và không chiếm slot hàng đợi', async () => {
  const acquire = createQueue(1, 0);
  const slowReq = makeReq();
  const slowPromise = readPayload(slowReq, new AbortController().signal, { timeoutMs: 30 });

  const fastRelease = await acquire(new AbortController().signal);
  assert.equal(typeof fastRelease, 'function');
  fastRelease();

  await assert.rejects(slowPromise, (err) => err instanceof PayloadError && err.status === 408);

  const abortedReq = makeReq();
  const controller = new AbortController();
  const abortedPromise = readPayload(abortedReq, controller.signal, { timeoutMs: 5_000 });
  controller.abort();
  await assert.rejects(abortedPromise, (err) => err instanceof PayloadError && err.status === 408);
});
