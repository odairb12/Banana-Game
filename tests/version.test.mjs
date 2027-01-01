import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkUpdate } from '../src/game/version.ts';

const server = (body, ok = true) => async () => ({ ok, json: async () => body });

test('avisa quando o site tem outro build', async () => {
  assert.deepEqual(await checkUpdate('aaa', server({ version: '2.3.0', build: 'bbb' })), { status: 'new', version: '2.3.0' });
});

test('fica quieto na mesma versão, sem rede ou com resposta estranha', async () => {
  assert.equal((await checkUpdate('aaa', server({ version: '2.2.0', build: 'aaa' }))).status, 'current');
  assert.equal((await checkUpdate('aaa', server({}, false))).status, 'offline');
  assert.equal((await checkUpdate('aaa', server('<html>'))).status, 'offline');
  assert.equal((await checkUpdate('aaa', async () => { throw new Error('sem rede'); })).status, 'offline');
});
