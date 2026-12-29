import {test,expect} from '@playwright/test'
import {TestStepHelper} from '../helpers/test-step-helper'
import {PNG} from 'pngjs'

test.use({viewport:{width:1280,height:960}})
test('Keep point sizes printable',async ({page},info)=>{
  const helper=new TestStepHelper(page,info)
  helper.setMetadata('Type size limits','Keep the point size picker in sync with text, frame and QR space.')
  await page.goto('/')
  const text=page.getByLabel('Label text',{exact:true})
  const size=page.getByLabel('Size',{exact:true})
  const option=(n:number)=>size.locator('option[value="'+n+'"]')
  const preview=page.getByRole('img')
  const four='USB-C\nAdapters\nCables\nChargers'
  await expect(preview).toBeVisible()
  await expect(option(48)).toHaveCount(0)
  await text.fill('USB-C')
  await size.selectOption('48')
  await text.fill(four)
  await helper.step('fit',{description:'Fit a formerly large setting inside a four-line bubble',verifications:[
    {spec:'The selected size fits the full text',check:async()=>expect(size).toHaveValue('8')},
    {spec:'The previous setting is explained',check:async()=>expect(page.getByText(/48 pt setting/)).toBeVisible()},
    {spec:'Only valid manual sizes remain',check:async()=>expect(size.locator('option')).toHaveText(['Auto','6 pt','7 pt','8 pt'])},
    {spec:'All four lines have visible ink in the exported dots',check:async()=>{
      const src=await preview.getAttribute('src')
      const png=PNG.sync.read(Buffer.from(src!.split(',')[1],'base64'))
      const rows=Array.from({length:100},(_,i)=>{
        const start=(i+14)*png.width
        for(let x=png.width/2-60;x<png.width/2+60;x++) if(!png.data[4*(start+x)]) return '1'
        return '0'
      }).join('')
      expect(rows.match(/1+/g)).toHaveLength(4)
    }}
  ]})
  await page.reload()
  await expect(size).toHaveValue('8')
  await text.fill('USB-C')
  await expect(size).toHaveValue('48')
  await size.selectOption('Auto')
  await text.fill(four)
  for(const value of ['Auto','6','7','8']){
    await size.selectOption(value)
    await expect(preview).toBeVisible()
  }
  await size.selectOption('Auto')
  await page.getByText('None',{exact:true}).click()
  await expect(option(10)).toHaveCount(1)
  await page.getByText('Inverse').click()
  await expect(option(10)).toHaveCount(0)
  await text.fill('W'.repeat(30))
  const maxSize=async()=>Number(await size.locator('option').last().getAttribute('value'))
  const before=await maxSize()
  await page.getByRole('switch').click()
  await page.getByLabel('Link or text').fill('example.org')
  expect(await maxSize()).toBeLessThan(before)
  await size.selectOption(String(await maxSize()))
  await expect(preview).toBeVisible()
  helper.generateDocs()
})
