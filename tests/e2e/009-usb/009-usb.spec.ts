import {test,expect} from '@playwright/test'
import {TestStepHelper} from '../helpers/test-step-helper'
import {PNG} from 'pngjs'
import {decode,geometry} from '../../../src/ruler.js'

test.use({viewport:{width:1280,height:1000}})
test('Connect by WebUSB and send a single label',async ({page},info)=>{
  const helper=new TestStepHelper(page,info)
  helper.setMetadata('WebUSB printing','Exercise USB selection, unplugging and reconnecting with a simulated printer.')
  await page.addInitScript(()=>{
    const usb=new EventTarget()
    const jobs:number[][]=[]
    const status=new Uint8Array(32)
    status.set([128,32,66,48,124,48])
    status.set([24,1],10)
    let allowed=false
    const device={
      vendorId:0x04f9,productId:0x20e1,opened:false,
      configuration:{interfaces:[{interfaceNumber:0,alternate:{interfaceClass:7,endpoints:[
        {type:'bulk',direction:'in',endpointNumber:1},
        {type:'bulk',direction:'out',endpointNumber:2}
      ]}}]},
      async open(){this.opened=true},
      async close(){this.opened=false},
      async claimInterface(){},async releaseInterface(){},
      async transferOut(ep:number,bytes:Uint8Array){
        if(ep!==2 || !this.opened) throw Error('Bad USB write')
        if(bytes.join(',')!=='27,105,83') jobs.push(Array.from(bytes))
        return {status:'ok',bytesWritten:bytes.length}
      },
      async transferIn(ep:number){
        if(ep!==1 || !this.opened) throw Error('Bad USB read')
        return {status:'ok',data:new DataView(status.buffer)}
      }
    }
    Object.assign(usb,{
      getDevices:async()=>allowed?[device]:[],
      requestDevice:async()=>{
        if(allowed || !navigator.userActivation.isActive) throw Error('Unexpected chooser')
        allowed=true
        return device
      }
    })
    Object.defineProperty(navigator,'usb',{value:usb})
    Object.assign(window,{jobs,unplug:()=>usb.dispatchEvent(Object.assign(new Event('disconnect'),{device}))})
    const schedule=window.setTimeout.bind(window)
    window.setTimeout=((fn,ms,...args)=>schedule(fn,ms===7000?0:ms,...args)) as typeof setTimeout
  })
  await page.goto('/')
  const usb=page.getByRole('button',{name:'USB',exact:true})
  const connect=page.getByRole('button',{name:'Connect',exact:true})
  const print=page.getByRole('button',{name:'Print label'})
  await usb.click()
  await connect.click()
  await helper.step('connected',{description:'Verify the USB printer and cartridge',verifications:[
    {spec:'Printing is enabled after a valid reply',check:async()=>expect(print).toBeEnabled()},
    {spec:'Connection is locked to USB',check:async()=>{
      await expect(usb).toHaveAttribute('aria-pressed','true')
      await expect(page.getByRole('button',{name:'Bluetooth'})).toBeDisabled()
    }}
  ]})
  await page.evaluate(()=>(window as any).unplug())
  await expect(print).toBeDisabled()
  await expect(connect).toBeEnabled()
  await connect.click()
  await print.click()
  await expect(page.getByRole('status')).toContainText('Printer idle')
  const jobs=await page.evaluate(()=>(window as any).jobs)
  expect(jobs).toHaveLength(1)
  const src=await page.getByAltText('Monochrome label preview').getAttribute('src')
  const png=PNG.sync.read(Buffer.from(src!.split(',')[1],'base64'))
  const dots=decode(Uint8Array.from(jobs[0]),{...geometry(360),width:png.width})
  expect(dots.every((bit,i)=>png.data[4*i]===255*(1-bit))).toBe(true)
  await page.reload()
  await helper.step('reload',{description:'Restore the connection preference only',verifications:[
    {spec:'USB is remembered',check:async()=>expect(usb).toHaveAttribute('aria-pressed','true')},
    {spec:'No live connection or reprint',check:async()=>{
      await expect(print).toBeDisabled()
      expect(await page.evaluate(()=>(window as any).jobs)).toHaveLength(0)
    }}
  ]})
  helper.generateDocs()
})
