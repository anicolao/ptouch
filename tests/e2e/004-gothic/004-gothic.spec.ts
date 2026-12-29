import {test,expect} from '@playwright/test'
import {TestStepHelper} from '../helpers/test-step-helper'

test.use({viewport:{width:1200,height:1000}})
test('Compare Gothic lettering',async ({page},info)=>{
  const helper=new TestStepHelper(page,info)
  helper.setMetadata('Blackletter comparison','Inspect two sizes of the same lettering at both horizontal resolutions.')
  await page.goto('/?calibration')
  await page.getByRole('button',{name:'Gothic text'}).click()
  const dpi=page.getByLabel('Horizontal DPI')
  const image=page.getByRole('img')
  await helper.step('high',{description:'Inspect the high resolution sample',verifications:[
    {spec:'The preview includes both sizes',check:async()=>expect(image).toHaveAccessibleName(/Quill & Ink.*40 and 16 points, 360 dpi/)},
    {spec:'Printing requires a printer',check:async()=>expect(page.getByRole('button',{name:'Print text'})).toBeDisabled()}
  ]})
  await dpi.selectOption('180')
  await expect(image).toHaveAttribute('viewBox','0 0 780 128')
  await page.getByRole('button',{name:'Compare'}).click()
  await expect(page.locator('canvas')).toHaveCount(2)
  await page.reload()
  await helper.step('compare',{description:'Compare matching crops after reload',verifications:[
    {spec:'Both resolutions are shown',check:async()=>expect(page.locator('canvas')).toHaveCount(2)},
    {spec:'The selected download is standard resolution',check:async()=>expect(page.getByText('Save PNG')).toHaveAttribute('href','./gothic-180.png')},
    {spec:'Standard resolution is retained',check:async()=>expect(dpi).toHaveValue('180')}
  ]})
  await page.getByRole('button',{name:'10 cm ruler'}).click()
  await expect(image).toHaveAccessibleName(/Ruler from/)
  helper.generateDocs()
})
