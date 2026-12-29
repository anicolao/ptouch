import {test} from 'node:test'
import assert from 'node:assert/strict'
import {connect,disconnect,print} from '../src/printer.js'
import {encode,ruler,geometry} from '../src/ruler.js'

for(const dpi of [180,360]) test('browser-only cold open, tape preflight and a single paced transfer at '+dpi, async t => {
  const writes = [], events = []
  const reply = new Uint8Array(32)
  reply.set([128,32,66,48,124])
  reply.set([24,1],10)
  const info = () => ({ bluetoothServiceClassId: '00001101-0000-1000-8000-00805f9b34fb' })
  const cold = new EventTarget()
  cold.getInfo = info
  cold.open = async () => {
    cold.dispatchEvent(new Event('connect'))
    throw Error('First open failed')
  }
  const selected = {
    connected:false, getInfo:info, open:async()=>{}, close:async()=>{},
    writable:{getWriter:()=>({write:async bytes=>writes.push(bytes), releaseLock(){}})},
    readable:{getReader:()=>({read:async()=>({value:reply}),releaseLock(){}})}
  }
  const frame = {contentWindow:{navigator:{serial:{getPorts:async()=>[cold]}}},remove(){}}
  const mock = (obj, name, value) => {
    const descriptor = Object.getOwnPropertyDescriptor(obj,name)
    Object.defineProperty(obj,name,{value,configurable:true})
    t.after(()=>descriptor ? Object.defineProperty(obj,name,descriptor) : delete obj[name])
  }
  mock(globalThis,'document',{createElement:()=>frame,body:{append(){}}})
  mock(globalThis,'navigator',{serial:{getPorts:async()=>[selected]}})
  const original = setTimeout
  mock(globalThis,'setTimeout',(fn,ms)=>original(fn,0))
  await connect()
  const layout=geometry(dpi)
  const data=encode(ruler(layout),layout)
  const record=async type=>events.push(type)
  reply[10]=12
  await assert.rejects(print(data,record),/24 mm/)
  assert.deepEqual(events,[])
  reply[10]=24
  await print(data,record)
  await disconnect()
  assert.deepEqual(events,['sending','sent'])
  const isStatus = bytes=>bytes.join(',')==='27,105,83'
  assert.equal(writes.filter(isStatus).length,4)
  const chunks=writes.filter(bytes=>!isStatus(bytes))
  assert.ok(chunks.every(bytes=>bytes.length<=512))
  assert.deepEqual(Buffer.concat(chunks),Buffer.from(data))
})
