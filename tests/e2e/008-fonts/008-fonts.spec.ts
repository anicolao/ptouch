import {test,expect} from '@playwright/test'
import {PNG} from 'pngjs'
import {TestStepHelper} from '../helpers/test-step-helper'

test.use({viewport:{width:1200,height:940}})
test('Compare typefaces with the current label',async ({page},info)=>{
  const helper=new TestStepHelper(page,info)
  helper.setMetadata('Typeface gallery','Choose from sixteen fonts and verify multiline rendering at both resolutions.')
  await page.goto('/')
  const browse=page.getByRole('button',{name:'Browse fonts'})
  const gallery=page.getByRole('dialog')
  const typeface=page.getByLabel('Typeface',{exact:true})
  const text=page.getByLabel('Label text',{exact:true})
  const preview=page.getByAltText('Monochrome label preview')
  await text.fill('Quill & Ink')
  await browse.click()
  await helper.step('gallery',{description:'Compare the lettering before choosing',verifications:[
    {spec:'All sixteen samples are available',check:async()=>expect(gallery.locator('button:enabled[aria-pressed]')).toHaveCount(16)},
    {spec:'The current face is highlighted',check:async()=>expect(gallery.getByRole('button',{name:'Bold'})).toHaveAttribute('aria-pressed','true')}
  ]})
  await gallery.getByRole('button',{name:'Pacifico'}).click()
  await expect(typeface).toHaveValue('Pacifico')
  await page.getByRole('button',{name:'Undo'}).click()
  await expect(typeface).toHaveValue('Bold')
  await page.getByRole('button',{name:'Redo'}).click()
  await expect(typeface).toHaveValue('Pacifico')
  await page.reload()
  await helper.step('script',{description:'Restore a script label after reload',verifications:[
    {spec:'Pacifico persists',check:async()=>expect(typeface).toHaveValue('Pacifico')},
    {spec:'The gallery stays closed',check:async()=>expect(gallery).toHaveCount(0)},
    {spec:'The printable raster is visible',check:async()=>expect(preview).toBeVisible()}
  ]})
  await page.getByText('None',{exact:true}).click()
  await text.fill('Ág Café\nÁg Café\nÁg Café\nÁg Café')
  const names=await typeface.locator('option').allTextContents()
  for(const dpi of [180,360]){
    await page.getByText(dpi+' × 180').click()
    const rasters=new Set()
    for(const name of names){
      await typeface.selectOption(name)
      const src=await preview.getAttribute('src')
      rasters.add(src)
      const png=PNG.sync.read(Buffer.from(src!.split(',')[1],'base64'))
      const rows=Array.from({length:128},(_,i)=>{
        const row=png.data.subarray(i*png.width*4,(i+1)*png.width*4)
        return row.includes(0)?'1':'0'
      }).join('')
      expect(rows,name).toMatch(/^0+1.*10+$/)
      expect(rows.match(/1+/g)!.length,name).toBeGreaterThanOrEqual(4)
    }
    expect(rasters.size).toBe(16)
  }
  await text.fill('Café\n🧀')
  await browse.click()
  await expect(gallery.getByRole('button',{name:'Nunito'})).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(gallery).toHaveCount(0)
  helper.generateDocs()
})
