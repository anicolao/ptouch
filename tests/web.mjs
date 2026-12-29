// Exercise the page without opening a serial port or consuming tape.
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import vm from 'node:vm'

const script = await readFile(new URL('../web/app.js', import.meta.url), 'utf8')
const job = new Uint8Array(8012)
job.fill(42)
job[8011] = 26
for (const width of [12, 24]) {
  const ui = { '#connect': {}, '#print': { disabled: true }, '[role=status]': {} }
  const data = []
  const events = []
  let checks = 0
  const port = {
    getInfo: () => ({}), open: async () => { events.push('open') }, close: async () => {},
    writable: { getWriter: () => ({
      write(bytes) {
        if (bytes.length === 3) {
          assert.deepEqual([...bytes], [27,105,83])
          checks++
        } else {
          assert.ok(bytes.length <= 512)
          data.push(...bytes)
        }
      }, releaseLock() {}
    }) },
    readable: { getReader() {
      const reply = new Uint8Array(32)
      reply.set([128,32,66,48,124])
      reply.set([checks === 1 ? 24 : width,1],10)
      const chunks = [reply.slice(0,7),reply.slice(7)]
      return { read: async () => ({value: chunks.shift()}), releaseLock() {} }
    } }
  }
  await vm.runInNewContext(script, {
    location: { origin: 'http://127.0.0.1:8610', search: '' }, document: { querySelector: key => ui[key] },
    navigator: { serial: { getPorts: async () => [], requestPort: async () => port } },
    fetch: async (url, options) => {
      if (url === '/prepare') {
        assert.equal(options.method, 'POST')
        assert.equal(options.headers['X-PTouch'], 'status')
        events.push('prepare')
      }
      return { ok:true, arrayBuffer: async () => job.buffer }
    },
    setTimeout: (fn,ms) => { if (ms < 7000) fn() }, clearTimeout() {}
  })
  await ui['#connect'].onclick()
  assert.deepEqual(events, ['prepare', 'open'])
  assert.equal(ui['#print'].disabled, false)
  await ui['#print'].onclick()
  assert.deepEqual(data, width === 24 ? [...job] : [])
  assert.equal(checks, width === 24 ? 3 : 2)
  assert.equal(ui['#print'].disabled, true)
}
console.log('Passed fragmented status, tape swap, and single-label transfer checks.')

for (const timeout of [false, true]) {
  const ui = { '#connect': {}, '#print': {}, '[role=status]': {} }
  const port = {
    getInfo: () => ({ bluetoothServiceClassId: '00001101-0000-1000-8000-00805f9b34fb' }),
    open: () => timeout ? new Promise(() => {}) : Promise.reject(new DOMException('Port busy', 'NetworkError'))
  }
  await vm.runInNewContext(script, {
    DOMException, location: { origin: 'https://example.org' }, document: { querySelector: key => ui[key] },
    navigator: { serial: { getPorts: async () => [port] } },
    fetch: async () => ({ ok:true, arrayBuffer: async () => job.buffer }),
    setTimeout: fn => { if (timeout) fn() }, clearTimeout() {}
  })
  await ui['#connect'].onclick()
  assert.match(ui['[role=status]'].textContent, timeout ? /TimeoutError.*15 seconds/ : /NetworkError.*Port busy/)
  assert.equal(ui['#connect'].disabled, false)
  assert.equal(ui['#print'].disabled, true)
}
console.log('Passed browser error and app timeout checks.')

// Model a missing cold-open callback and a successful warm open.
{
  const ui = { '#connect': {}, '#print': {}, '[role=status]': {} }
  const events = []
  const info = () => ({ bluetoothServiceClassId: '00001101-0000-1000-8000-00805f9b34fb' })
  const cold = new EventTarget()
  let finishCold
  cold.getInfo = info
  cold.open = () => new Promise(resolve => {
    events.push('cold')
    finishCold = resolve
    cold.dispatchEvent(new Event('connect'))
  })
  cold.close = async () => events.push('late close')
  const selected = {
    connected: false, getInfo: info,
    open: async () => events.push('warm'),
    close: async () => events.push('close'),
    writable: { getWriter: () => ({
      write: async bytes => assert.deepEqual([...bytes], [27,105,83]), releaseLock() {}
    }) },
    readable: { getReader: () => ({
      read: async () => {
        const value = new Uint8Array(32)
        value.set([128,32,66,48,124])
        value.set([24,1],10)
        return {value}
      }, releaseLock() {}
    }) }
  }
  const frame = {
    contentWindow: { navigator: { serial: { getPorts: async () => [cold] } } },
    remove: () => events.push('remove')
  }
  await vm.runInNewContext(script, {
    location: {origin:'https://example.github.io'},
    document: {querySelector: key => ui[key], createElement: () => frame, body: {append() {}}},
    navigator: {serial:{getPorts: async () => [selected]}},
    fetch: async url => {
      assert.equal(url, 'label.bin')
      return {ok:true, arrayBuffer: async () => job.buffer}
    }, setTimeout, clearTimeout
  })
  await ui['#connect'].onclick()
  assert.equal(ui['#print'].disabled, false)
  finishCold()
  await new Promise(resolve => setImmediate(resolve))
  await ui['#connect'].onclick()
  assert.deepEqual(events, ['cold','warm','remove','late close','close'])
}
console.log('Passed browser-only handoff and late open cleanup.')
