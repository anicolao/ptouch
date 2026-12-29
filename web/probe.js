const button = document.querySelector('button')
const output = document.querySelector('pre')
const spp = '00001101-0000-1000-8000-00805f9b34fb'
const serial = navigator.serial
let start
function log(message) {
  output.textContent += Math.round(performance.now() - start) + ' ms   ' + message + '\n'
}

async function query(port) {
  const writer = port.writable.getWriter()
  try { await writer.write(Uint8Array.of(27, 105, 83)) }
  finally { writer.releaseLock() }
  const reader = port.readable.getReader()
  const timeout = setTimeout(() => reader.cancel().catch(() => {}), 5000)
  try {
    const data = []
    while (data.length < 32) {
      const {value, done} = await reader.read()
      if (done) throw Error('Incomplete status reply')
      data.push(...value)
    }
    if (![128,32,66,48,124].every((v,i) => data[i] === v)) throw Error('Unexpected model')
    return 'PT-D610BT replied, ' + data[10] + ' mm tape, error bytes ' + data[8] + '/' + data[9]
  } finally {
    clearTimeout(timeout)
    reader.releaseLock()
  }
}

async function attempt(port, label) {
  log(label + ' opening')
  try {
    await port.open({baudRate:115200})
    log(label + ' opened')
    try { log(label + ' ' + await query(port)) }
    finally { await port.close() }
    return true
  } catch (e) {
    log(label + ' ' + e.name + ' · ' + e.message)
    return false
  }
}

const granted = async api => (await api.getPorts()).filter(p => p.getInfo().bluetoothServiceClassId === spp)

async function run() {
  const known = await granted(serial)
  const port = known.length === 1 ? known[0] : await serial.requestPort({filters:[{bluetoothServiceClassId:spp}]})
  // A second document gives us a distinct SerialPort object for the same grant.
  const frame = document.createElement('iframe')
  frame.hidden = true
  document.body.append(frame)
  const events = new AbortController()
  let fallback, second
  try {
    const peers = await granted(frame.contentWindow.navigator.serial)
    start = performance.now()
    log('Initial connected = ' + port.connected)
    const launch = reason => {
      if (second) return
      log(reason)
      second = (async () => {
        const ok = await attempt(port, 'Same object')
        if (!ok && peers.length === 1 && peers[0] !== port)
          await attempt(peers[0], 'Second document')
      })()
    }
    for (const type of ['connect','disconnect']) {
      serial.addEventListener(type, event => {
        if (event.target !== port) return
        log('Event ' + type + ', connected = ' + port.connected)
        if (type === 'connect') launch('Trying concurrent open')
      }, {signal:events.signal})
    }
    const first = attempt(port, 'First')
    fallback = setTimeout(() => launch('Timer fallback, connected = ' + port.connected), 4500)
    const ok = await first
    clearTimeout(fallback)
    events.abort()
    await second
    if (!ok && port.connected && !port.readable) await attempt(port, 'Sequential retry')
    log('Finished')
  } finally {
    events.abort()
    clearTimeout(fallback)
    frame.remove()
  }
}

button.onclick = async () => {
  button.disabled = true
  output.textContent = ''
  try { await run() }
  catch (e) { output.textContent += e.name + ' · ' + e.message }
  finally { button.disabled = false }
}
output.textContent = serial ? 'Ready to test.' : 'Web Serial unavailable.'
button.disabled = !serial
