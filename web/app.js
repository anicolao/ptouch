const connect = document.querySelector('#connect')
const send = document.querySelector('#print')
const message = document.querySelector('[role=status]')
const spp = '00001101-0000-1000-8000-00805f9b34fb'
let port, job, saved, activeFrame
const show = text => { message.textContent = text }

async function write(bytes) {
  const writer = port.writable.getWriter()
  try { await writer.write(bytes) }
  finally { writer.releaseLock() }
}

async function checkPrinter() {
  await write(Uint8Array.of(0x1b, 0x69, 0x53))
  const reader = port.readable.getReader()
  const timer = setTimeout(() => reader.cancel().catch(() => {}), 7000)
  try {
    const s = []
    while (s.length < 32) {
      const { value, done } = await reader.read()
      if (done) throw Error('No status reply. Check printer power and Bluetooth.')
      s.push(...value)
    }
    if (![0x80, 0x20, 0x42, 0x30, 0x7c].every((v,i) => v === s[i]))
      throw Error('Unexpected reply. Select the PT-D610BT.')
    if (s[8] || s[9] || s[18] || s[19]) throw Error('Printer busy or reporting an error. Check its display.')
    if (s[10] !== 24 || s[11] !== 1) throw Error('Load 24 mm laminated tape and reconnect.')
  } finally {
    clearTimeout(timer)
    reader.releaseLock()
  }
}

// On macOS 26 a cold open can establish Bluetooth while its SDP callback
// never arrives. Use a temporary document for that first open. Once the
// link is up, the main document can open its own handle to the same grant.
async function openPrinter(selected, trace, assisted) {
  const options = { baudRate: 115200 }
  let frame
  if (!assisted && selected.connected === false) {
    frame = document.createElement('iframe')
    frame.hidden = true
    document.body.append(frame)
  }
  let timer
  try {
    let candidate
    if (frame) {
      const ports = await frame.contentWindow.navigator.serial.getPorts()
      const matches = ports.filter(p => p.getInfo().bluetoothServiceClassId === spp)
      // No stable cross-document device ID. Never guess among several grants.
      if (matches.length === 1) candidate = matches[0]
    }
    const opening = new Promise((resolve, reject) => {
      let done = false
      let pending = 0
      let mainStarted = false
      const finish = (error, winner) => {
        done = true
        candidate?.removeEventListener('connect', onConnect)
        if (error) reject(error)
        else resolve(winner)
      }
      const attempt = async handle => {
        pending++
        try {
          await handle.open(options)
          if (done) await handle.close()
          else finish(null, handle)
        } catch (error) {
          trace('Open result', error)
          if (!done && --pending === 0) finish(error)
        }
      }
      function onConnect() {
        if (done || mainStarted) return
        mainStarted = true
        trace('Bluetooth connected, opening main handle')
        attempt(selected)
      }
      timer = setTimeout(() => finish(new DOMException(
        'Chrome did not finish opening the port within 15 seconds.', 'TimeoutError'
      )), 15000)
      candidate?.addEventListener('connect', onConnect)
      attempt(candidate ?? selected)
    })
    const winner = await opening
    if (winner === candidate) {
      // Some platforms complete the cold open normally. Retain its document.
      activeFrame = frame
      frame = undefined
    }
    return winner
  } finally {
    clearTimeout(timer)
    frame?.remove()
  }
}

async function close() {
  const old = port
  port = undefined
  send.disabled = true
  if (old) await old.close().catch(() => {})
  activeFrame?.remove()
  activeFrame = undefined
  connect.textContent = 'Connect'
}

connect.onclick = async () => {
  connect.disabled = true
  send.disabled = true
  let stage = 'Select printer'
  const start = Date.now()
  const trace = (...values) => console.info('[PT-D610BT]', Date.now() - start, 'ms', ...values)
  try {
    if (port) {
      await close()
      show('Disconnected.')
      return
    }
    show('Connecting to the printer…')
    const selected = saved ?? await navigator.serial.requestPort({ filters: [{ bluetoothServiceClassId: spp }] })
    saved = undefined
    const assisted = location.origin === 'http://127.0.0.1:8610' && location.search !== '?direct'
    if (assisted) {
      stage = 'Prepare Bluetooth'
      show('Checking the Bluetooth link on this Mac…')
      trace(stage)
      const response = await fetch('/prepare', { method: 'POST', headers: { 'X-PTouch': 'status' } })
      if (!response.ok) throw Error(await response.text())
    }
    stage = 'Open serial port'
    show('Opening Bluetooth serial port…')
    trace(stage, selected.getInfo())
    port = await openPrinter(selected, trace, assisted)
    stage = 'Read printer status'
    trace(stage)
    show('Port open. Reading printer status…')
    await checkPrinter()
    saved = selected
    connect.textContent = 'Disconnect'
    send.disabled = false
    show('Ready · PT-D610BT · 24 mm laminated tape')
  } catch (error) {
    trace(stage, error)
    await close()
    show(stage === 'Select printer' && error.name === 'NotFoundError'
      ? 'No printer selected.'
      : [stage, error.name, error.message].join(' · '))
  } finally { connect.disabled = false }
}

send.onclick = async () => {
  send.disabled = connect.disabled = true
  let started = false
  try {
    show('Checking tape…')
    await checkPrinter()
    started = true
    show('Sending one label…')
    // Chrome can accept a write before RFCOMM has transmitted it.
    for (let offset = 0; offset < job.length; offset += 512) {
      await write(job.subarray(offset, offset + 512))
      await new Promise(resolve => setTimeout(resolve, 80))
    }
    show('Waiting for the printer…')
    await new Promise(resolve => setTimeout(resolve, 6500))
    await checkPrinter()
    show('Printer is idle again. Check the label before printing again.')
  } catch (error) {
    show(started ? 'Delivery uncertain. Check the printer before retrying.' : error.message)
  } finally {
    await close()
    connect.disabled = false
  }
}

async function init() {
  if (!navigator.serial) return show('Open this page in desktop Chrome on localhost or HTTPS.')
  const response = await fetch('label.bin')
  job = new Uint8Array(await response.arrayBuffer())
  if (!response.ok || job.length !== 8012 || job.at(-1) !== 26) throw Error('Invalid test label file.')
  const ports = (await navigator.serial.getPorts()).filter(p => p.getInfo().bluetoothServiceClassId === spp)
  if (ports.length === 1) saved = ports[0]
  show(saved ? 'Connect to the previously selected Bluetooth port.' : 'Choose Connect, then select your paired PT-D610BT.')
  connect.disabled = false
}
init().catch(error => show(error.message))
