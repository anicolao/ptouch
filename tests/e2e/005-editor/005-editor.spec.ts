import {test,expect} from '@playwright/test'
import {TestStepHelper} from '../helpers/test-step-helper'
import {PNG} from 'pngjs'
import jsQR from 'jsqr'
import {decode,geometry} from '../../../src/ruler.js'

test.use({viewport:{width:1280,height:980}})
test('Design and send a label',async ({page},info)=>{
  const helper=new TestStepHelper(page,info)
  helper.setMetadata('Label editor','Compare the downloaded preview to one simulated Bluetooth print.')
  await page.addInitScript(()=>{
    const status=new Uint8Array(32)
    status.set([128,32,66,48,124])
    status.set([24,1],10)
    const bytes:number[]=[]
    const port={
      connected:true, getInfo:()=>({bluetoothServiceClassId:'00001101-0000-1000-8000-00805f9b34fb'}),
      open:async()=>{},close:async()=>{},
      writable:{getWriter:()=>({write:async (data:Uint8Array)=>{
        if(data.join(',')!=='27,105,83') bytes.push(...data)
      },releaseLock(){}})},
      readable:{getReader:()=>({read:async()=>({value:status}),releaseLock(){}})}
    }
    Object.defineProperty(navigator,'serial',{value:{getPorts:async()=>[port]}})
    Object.defineProperty(window,'sent',{value:bytes})
    // Simulate a device with instant feed and zero RFCOMM pacing delay.
    const schedule=window.setTimeout.bind(window)
    window.setTimeout=((fn,ms,...args)=>schedule(fn,ms===80||ms===7000?0:ms,...args)) as typeof setTimeout
  })
  await page.goto('/')
  const print=page.getByRole('button',{name:'Print label'})
  const input=page.getByLabel('Label text',{exact:true})
  await helper.step('start',{description:'Start at high horizontal resolution',verifications:[
    {spec:'360 dpi is selected',check:async()=>expect(page.getByText('360 × 180')).toHaveAttribute('aria-pressed','true')},
    {spec:'A preview is available offline',check:async()=>expect(page.getByRole('img')).toBeVisible()},
    {spec:'Printing requires a connection',check:async()=>expect(print).toBeDisabled()}
  ]})
  await input.fill('Cables\nUSB-C')
  await page.getByText('Inverse').click()
  await page.getByRole('switch').click()
  await page.getByLabel('Link or text').fill('https://example.org/kit')
  await page.getByText('Connect',{exact:true}).click()
  await helper.step('ready',{description:'Compose an inverse bubble and QR code',verifications:[
    {spec:'Printer is ready',check:async()=>expect(print).toBeEnabled()},
    {spec:'Selected frame is a bubble',check:async()=>expect(page.getByText('Bubble')).toHaveAttribute('aria-pressed','true')}
  ]})
  const src=await page.getByRole('link',{name:'PNG'}).getAttribute('href')
  const png=PNG.sync.read(Buffer.from(src!.split(',')[1],'base64'))
  await print.click()
  await expect(page.getByRole('status')).toContainText('Printer idle')
  const job=Uint8Array.from(await page.evaluate(()=>(window as any).sent))
  const raster=decode(job,{...geometry(360),width:png.width})
  expect(raster.every((bit,i)=>png.data[4*i]===255*(1-bit))).toBe(true)
  const square=new Uint8ClampedArray(png.width*png.height*2)
  for(let i=0;i<square.length;i++) square[i]=png.data[8*Math.floor(i/4)+i%4]
  expect(jsQR(square,png.width/2,png.height)?.data).toBe('https://example.org/kit')
  await page.reload()
  await helper.step('restore',{description:'Restore only the design on reload',verifications:[
    {spec:'The two lines and QR data persist',check:async()=>{
      await expect(input).toHaveValue('Cables\nUSB-C')
      await expect(page.getByRole('link',{name:'PNG'})).toHaveAttribute('href',src!)
    }},
    {spec:'Reload does not send a job',check:async()=>{
      await expect(print).toBeDisabled()
      expect(await page.evaluate(()=>(window as any).sent.length)).toBe(0)
    }}
  ]})
  helper.generateDocs()
})
