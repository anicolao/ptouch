import {openUsb} from './usb.js'

const d610={name:'PT-D610BT',vendorId:0x04f9,productId:0x20e1}
const ql700={name:'QL-700',vendorId:0x04f9,productId:0x2042}
const statusCommand=Uint8Array.of(0x1b,0x69,0x53)
let usb,removeListener

// QL-700 Raster Command Reference, status and USB specifications. Never send a
// 128-dot P-touch raster or cutter settings to a DK roll printer.
export async function probeQL(){
  const channel=await openUsb(ql700)
  try {
    await channel.write(statusCommand)
    const s=await channel.read(32)
    if(![0x80,0x20,0x42,0x34,0x35].every((v,i)=>s[i]===v))
      throw Error('Unexpected QL-700 reply.')
    if(s[8] || s[9] || s[18] || s[19]) throw Error('QL-700 connected but busy or reporting an error. Check the roll.')
    return {width:s[10],media:s[11],length:s[17]}
  } finally { await channel.close() }
}

const spp = '00001101-0000-1000-8000-00805f9b34fb'
let port, activeFrame

async function write(bytes) {
  if(usb) return usb.write(bytes)
  const writer = port.writable.getWriter()
  try { await writer.write(bytes) }
  finally { writer.releaseLock() }
}

async function serialStatus() {
  const reader = port.readable.getReader()
  const timer = setTimeout(() => reader.cancel().catch(() => {}), 7000)
  try {
    const s = []
    while (s.length < 32) {
      const { value, done } = await reader.read()
      if (done) throw Error('No status reply. Check printer power and Bluetooth.')
      s.push(...value)
    }
    return s
  } finally {
    clearTimeout(timer)
    reader.releaseLock()
  }
}

async function checkPrinter() {
  await write(statusCommand)
  const s=usb ? await usb.read(32) : await serialStatus()
  if (![0x80, 0x20, 0x42, 0x30, 0x7c].every((v,i) => v === s[i]))
    throw Error('Unexpected reply. Select the PT-D610BT.')
  if (s[8] || s[9] || s[18] || s[19]) throw Error('Printer busy or reporting an error. Check its display.')
  if (s[10] !== 24 || s[11] !== 1) throw Error('Load 24 mm laminated tape and reconnect.')
}

// On macOS 26 a cold open can establish Bluetooth while its SDP callback
// never arrives. Use a temporary document for that first open. Once the
// link is up, the main document can open its own handle to the same grant.
async function openPrinter(selected) {
  const options = { baudRate: 115200 }
  let frame
  if (selected.connected === false) {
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
          if (!done && --pending === 0) finish(error)
        }
      }
      function onConnect() {
        if (done || mainStarted) return
        mainStarted = true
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

export async function disconnect() {
  removeListener?.()
  removeListener=undefined
  const session=usb
  usb=undefined
  if(session) await session.close()
  const old = port
  port = undefined
  if (old) await old.close().catch(() => {})
  activeFrame?.remove()
  activeFrame = undefined
}

export async function connect(transport='bluetooth',onUnplug) {
  if(transport==='usb'){
    usb=await openUsb(d610)
    try {
      await checkPrinter()
      if(onUnplug){
        const unplug=event=>{
          if(event.device===usb?.device) onUnplug()
        }
        navigator.usb.addEventListener('disconnect',unplug)
        removeListener=()=>navigator.usb.removeEventListener('disconnect',unplug)
      }
    } catch(error) {
      await disconnect()
      throw error
    }
    return
  }
  if (!navigator.serial) throw Error('Use desktop Chrome over HTTPS or localhost.')
  const known = (await navigator.serial.getPorts()).filter(p => p.getInfo().bluetoothServiceClassId === spp)
  const selected = known.length === 1 ? known[0] : await navigator.serial.requestPort({
    filters: [{bluetoothServiceClassId:spp}]
  })
  port = await openPrinter(selected)
  await checkPrinter()
}

export async function print(job, record) {
  await checkPrinter()
  await record('sending', job.length)
  // Bulk OUT accepts the whole label. Only RFCOMM needs paced chunks.
  if(usb) await usb.write(job)
  else {
    for (let offset=0; offset<job.length; offset+=512) {
      await write(job.subarray(offset,offset+512))
      await new Promise(resolve => setTimeout(resolve,80))
    }
  }
  await record('sent')
  await new Promise(resolve => setTimeout(resolve,7000))
  await checkPrinter()
}
