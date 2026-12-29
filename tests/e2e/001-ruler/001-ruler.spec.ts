import {test,expect} from '@playwright/test'
import {TestStepHelper} from '../helpers/test-step-helper'

test('Calibrate a ruler',async ({page},info)=>{
  const helper=new TestStepHelper(page,info)
  helper.setMetadata('Ruler calibration','Check the raster and save a measurement without a physical printer.')
  await page.addInitScript(()=>{
    const status = new Uint8Array(32)
    status.set([128,32,66,48,124])
    status.set([24,1],10)
    const fake={
      connected:true, getInfo:()=>({bluetoothServiceClassId:'00001101-0000-1000-8000-00805f9b34fb'}),
      open:async()=>{},close:async()=>{},
      writable:{getWriter:()=>({write:async (data:Uint8Array)=>{
        if (data.join(',')!=='27,105,83') throw Error('Unexpected print')
      },releaseLock(){}})},
      readable:{getReader:()=>({read:async()=>({value:status}),releaseLock(){}})}
    }
    Object.defineProperty(navigator,'serial',{value:{getPorts:async()=>[fake]}})
  })
  await page.goto('/?calibration')
  const print=page.getByRole('button',{name:'Print ruler'})
  await helper.step('preview',{description:'Review the 10 cm test pattern',verifications:[
    {spec:'Printer is offline',check:async()=>expect(page.getByRole('status').first()).toHaveText('Printer disconnected')},
    {spec:'Cannot print until connected',check:async()=>expect(print).toBeDisabled()},
    {spec:'The raster is 1560 dots wide',check:async()=>expect(page.getByRole('img')).toHaveAttribute('viewBox','0 0 1560 128')}
  ]})
  await page.getByText('Connect printer').click()
  await helper.step('ready',{description:'Read the tape status',verifications:[
    {spec:'Ready for 24 mm tape',check:async()=>expect(page.getByText(/Ready · 24 mm/)).toBeVisible()},
    {spec:'Print enabled',check:async()=>expect(print).toBeEnabled()}
  ]})
  await page.getByLabel('Measured span').fill('99.8')
  await page.getByText('Save',{exact:true}).click()
  await expect(page.locator('output')).toContainText('99.8')
  await page.reload()
  // The calibration route loads asynchronously, so anchor the screenshot
  // to the saved measurement regardless of the browser's scroll restoration.
  await expect(page.locator('output')).toBeVisible()
  await page.evaluate(()=>document.fonts.ready.then(()=>window.scrollTo(0,document.body.scrollHeight)))
  await helper.step('replay',{description:'Reload and replay measurements',verifications:[
    {spec:'Measurement retained',check:async()=>expect(page.locator('output')).toHaveText('Saved 99.8 mm · -0.2 mm vs 100')},
    {spec:'No previous connection is replayed',check:async()=>expect(print).toBeDisabled()}
  ]})
  const dpi=page.getByLabel('Horizontal DPI')
  await dpi.selectOption('180')
  await page.evaluate(()=>window.scrollTo(0,0))
  await helper.step('standard',{description:'Compare the standard resolution ruler',verifications:[
    {spec:'780 feed columns',check:async()=>expect(page.getByRole('img')).toHaveAttribute('viewBox','0 0 780 128')},
    {spec:'Correct nominal length',check:async()=>expect(page.getByText('100.048 mm')).toBeVisible()},
    {spec:'Separate measurement',check:async()=>expect(page.getByLabel('Measured span')).toHaveValue('')},
    {spec:'Standard raster download',check:async()=>expect(page.getByText('Save PNG')).toHaveAttribute('href','./ruler-180.png')}
  ]})
  await page.reload()
  await expect(dpi).toHaveValue('180')
  await dpi.selectOption('360')
  await expect(page.locator('output')).toContainText('99.8')
  helper.generateDocs()
})
