import {test,expect} from '@playwright/test'
import {PNG} from 'pngjs'
import {ruler,geometry,height} from '../../../src/ruler.js'
import {TestStepHelper} from '../helpers/test-step-helper'

const layout = geometry(360)
const {width} = layout

test.use({viewport:{width:1200,height:820},deviceScaleFactor:1.5})
test('Check HiDPI raster display', async ({page},info)=>{
  const helper = new TestStepHelper(page,info)
  helper.setMetadata('Fractional display scaling','Prevent uneven strokes from layout rounding at 150% scale.')
  await page.goto('/?calibration')
  await page.getByRole('button',{name:'1:1 dots'}).click()
  const image = page.getByAltText('Decoded ruler raster')
  await expect(image).toBeVisible()
  await image.evaluate(i=>(i as HTMLImageElement).decode())
  await page.evaluate(()=>document.fonts.ready.then(()=>true))
  await helper.step('native-pixels',{description:'Check actual screen pixels',verifications:[
    {spec:'All on-screen strokes and gaps match the 1-bit source at 150% scale',check:async()=>{
      // The visible left 1320 columns include all three patches.
      const pos = await image.boundingBox()
      const screen = PNG.sync.read(await page.screenshot({scale:'device'}))
      const x = Math.round(Math.round(pos!.x)*1.5)
      const y = Math.round(Math.round(pos!.y)*1.5)
      expect(Math.round(pos!.width*1.5)).toBe(width)
      expect(Math.round(pos!.height*1.5)).toBe(height)
      const pixels=ruler(layout)
      for(let row=0;row<height;row++){
        const start=(y+row)*screen.width+x
        const actual=screen.data.subarray(start*4,(start+1320)*4)
        expect(pixels.subarray(row*width,row*width+1320).every((bit,i)=>actual[4*i]===255*(1-bit))).toBe(true)
      }
    }}
  ]})
  helper.generateDocs()
})
