import {test, expect} from '@playwright/test'
import {TestStepHelper} from '../helpers/test-step-helper'
import { PNG } from 'pngjs'
import { readFile } from 'node:fs/promises'
import { ruler } from '../../../src/ruler.js'

test.use({viewport:{width:1200,height:970},deviceScaleFactor:1})
test('Inspect the printer raster',async ({page}, info)=>{
  const helper=new TestStepHelper(page,info)
  helper.setMetadata('Inspect the raster','Compare the encoded patches and verify every downloaded dot.')
  await page.goto('/')
  await page.getByRole('button',{name:'Patches'}).click()
  await helper.step('patterns',{description:'Inspect the three stroke widths',verifications:[
    {spec:'The three enlarged crops are present',check:async()=>expect(page.locator('canvas')).toHaveCount(3)},
    {spec:'The first patch has a nominal 0.071 mm line width',check:async()=>expect(page.getByText(/0.071 mm/)).toBeVisible()}
  ]})
  await page.getByRole('button',{name:'1:1 dots'}).click()
  const raw=page.getByRole('img',{name:'Decoded ruler raster'})
  await expect(raw).toBeVisible()
  await page.reload()
  await helper.step('dots',{description:'Restore the pixel view on reload',verifications:[
    {spec:'The image uses exactly one device pixel per dot',check:async()=>{
      await expect(raw).toHaveCSS('width','1560px')
      await expect(raw).toHaveCSS('height','128px')
    }},
    {spec:'The PNG matches all 199,680 source dots',check:async()=>{
      const download=page.waitForEvent('download',{timeout:2000})
      await page.getByText('Save PNG').click()
      const png=PNG.sync.read(await readFile(await (await download).path()))
      expect([png.width,png.height]).toEqual([1560,128])
      expect(ruler().every((dot,i)=>png.data[i*4]===(dot?0:255))).toBe(true)
    }}
  ]})
  helper.generateDocs()
})
