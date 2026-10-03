import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { checkForward, formatResult, parseArgs, parseTarget, parseTimeout } from '../src/fwdcheck.ts';

test('parseTarget reads host and port', () => {
  assert.deepEqual(parseTarget('localhost:5432'), { host: 'localhost', port: 5432 });
});

test('parseTarget rejects missing port', () => {
  assert.throws(() => parseTarget('localhost'), /host:port/);
});

test('parseTarget rejects out of range port', () => {
  assert.throws(() => parseTarget('localhost:70000'), /1 to 65535/);
});

test('parseTimeout defaults to two seconds', () => {
  assert.equal(parseTimeout(undefined), 2000);
});

test('parseTimeout converts seconds', () => {
  assert.equal(parseTimeout('0.5'), 500);
});

test('parseTimeout rejects zero', () => {
  assert.throws(() => parseTimeout('0'), /positive/);
});

test('parseArgs reads timeout', () => {
  assert.deepEqual(parseArgs(['localhost:5432', '--timeout', '3']), {
    target: { host: 'localhost', port: 5432 },
    timeoutMs: 3000,
  });
});

test('formatResult reports success', () => {
  const result = formatResult({
    ok: true,
    host: 'localhost',
    port: 5432,
    rttMs: 3,
    error: null,
  });
  assert.equal(result, 'localhost:5432 reachable in 3 ms');
});

test('formatResult reports failure', () => {
  const result = formatResult({
    ok: false,
    host: 'localhost',
    port: 5432,
    rttMs: null,
    error: 'refused',
  });
  assert.equal(result, 'localhost:5432 failed: refused');
});

test('checkForward reaches a local server', async () => {
  const server = createServer((socket) => {
    socket.end();
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });

  const address = server.address();
  assert.ok(address !== null && typeof address === 'object');

  const result = await checkForward(
    { host: '127.0.0.1', port: address.port },
    { timeoutMs: 1000 },
  );

  assert.equal(result.ok, true);
  assert.ok(typeof result.rttMs === 'number');

  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
});
