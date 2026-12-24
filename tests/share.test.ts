import test from 'node:test'
import assert from 'node:assert/strict'
import { sharePath } from '../shared/share.ts'

test('Social links keep room, debug and generated preview version separate', () => {
  const version = 'ac0709fe57bc'
  assert.equal(sharePath({}), '/')
  assert.equal(sharePath({ room: 'zk8a2' }), '/?raum=ZK8A2')
  assert.equal(sharePath({ room: 'ZK8A2', version }), '/?raum=ZK8A2&v=' + version)
  assert.equal(sharePath({ room: 'ZK8A2', debug: true, version }), '/?debug=1&v=' + version)
  assert.equal(sharePath({ version }), '/?v=' + version)
  assert.equal(sharePath({ room: 'abc12', version: 'not-a-version' }), '/')
  assert.equal(sharePath({ room: 'ABCDE&secret=z', version: 'x" onload="bad' }), '/')
})
