import {test} from 'node:test'
import assert from 'node:assert/strict'
import {connect,disconnect,print,probeQL} from '../src/printer.js'
import {geometry,ruler,encode} from '../src/ruler.js'
import {openUsb} from '../src/usb.js'

const d610={vendorId:0x04f9,productId:0x20e1}
function setup(t,ids=d610){
  const reply=new Uint8Array(32)
  reply.set([128,32,66,48,124,48])
  reply.set([24,1],10)
  const writes=[],calls=[],packets=[]
  const device={
    ...ids,opened:false,
    async open(){this.opened=true},
    async selectConfiguration(n){
      calls.push(['configuration',n])
      this.configuration={interfaces:[
        {interfaceNumber:0,alternate:{interfaceClass:8,endpoints:[]}},
        {interfaceNumber:3,alternate:{interfaceClass:7,endpoints:[
          {direction:'out',type:'bulk',endpointNumber:5},
          {direction:'in',type:'bulk',endpointNumber:6}]}}
      ]}
    },
    async claimInterface(i){calls.push(['claim',i])},
    async releaseInterface(i){calls.push(['release',i])},
    async close(){this.opened=false},
    async transferOut(ep,data){
      assert.equal(ep,5)
      writes.push(data)
      return {status:'ok',bytesWritten:data.length}
    },
    async transferIn(ep){
      assert.equal(ep,6)
      const bytes=packets.shift()??reply
      return {status:'ok',data:new DataView(bytes.buffer,bytes.byteOffset,bytes.length)}
    }
  }
  const usb=Object.assign(new EventTarget(),{
    getDevices:async()=>[],
    requestDevice:async ({filters})=>{
      assert.deepEqual(filters,[ids])
      return device
    }
  })
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'navigator')
  Object.defineProperty(globalThis,'navigator',{value:{usb},configurable:true})
  t.after(async()=>{
    await disconnect()
    if(descriptor) Object.defineProperty(globalThis,'navigator',descriptor)
    else delete globalThis.navigator
  })
  return {usb,device,reply,writes,calls,packets}
}

test('USB reads empty and fragmented replies, checks the cartridge and sends one unchanged job',async t=>{
  const {reply,writes,calls,packets,device}=setup(t)
  packets.push(new Uint8Array(0),reply.subarray(0,10),reply.subarray(10))
  const original=setTimeout
  t.mock.method(globalThis,'setTimeout',(fn,ms)=>original(fn,ms===100||ms===7000?0:ms))
  await connect('usb')
  const layout=geometry(360)
  const job=encode(ruler(layout),layout)
  reply[10]=12
  await assert.rejects(print(job,()=>{}),/24 mm/)
  assert.equal(writes.length,2)
  reply[10]=24
  await print(job,()=>{})
  await disconnect()
  const query=Uint8Array.of(27,105,83)
  assert.deepEqual(writes,[query,query,query,job,query])
  assert.deepEqual(calls,[['configuration',1],['claim',3],['release',3]])
  assert.equal(device.opened,false)
})

test('USB refuses an incorrect model and closes after errors',async t=>{
  const {reply,device,usb,writes}=setup(t)
  reply[4]=0
  await assert.rejects(connect('usb'),/Unexpected reply/)
  assert.equal(device.opened,false)
  assert.equal(writes.length,1)
  usb.requestDevice=async()=>({...device,productId:0x2042})
  await assert.rejects(connect('usb'),/Unexpected USB device/)
  assert.equal(writes.length,1)
})

test('USB reports a busy interface, short writes and stalled reads without retries',async t=>{
  const {device}=setup(t)
  const claim=device.claimInterface
  device.claimInterface=async()=>{throw Error()}
  await assert.rejects(connect('usb'),/Cannot claim/)
  assert.equal(device.opened,false)
  device.claimInterface=claim
  const channel=await openUsb(d610)
  device.transferOut=async()=>({status:'ok',bytesWritten:1})
  await assert.rejects(channel.write(Uint8Array.of(27,105,83)),/Incomplete/)
  device.transferIn=async()=>({status:'stall'})
  await assert.rejects(channel.read(32),/Invalid USB/)
  await channel.close()
})

test('QL-700 probe can only request status and always releases its interface',async t=>{
  const {reply,device,writes}=setup(t,{vendorId:0x04f9,productId:0x2042})
  reply.set([0x34,0x35],3)
  reply.set([62,10],10)
  assert.deepEqual(await probeQL(),{width:62,media:10,length:0})
  assert.deepEqual(writes,[Uint8Array.of(27,105,83)])
  assert.equal(device.opened,false)
})
