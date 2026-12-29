import {test,expect} from '@playwright/test'
import {TestStepHelper} from '../helpers/test-step-helper'

test('Edit and recover a mobile draft',async ({page},info)=>{
  const helper=new TestStepHelper(page,info)
  helper.setMetadata('Mobile editor','Recover a discarded design and catch invalid labels.')
  await page.goto('/')
  const text=page.getByLabel('Label text',{exact:true})
  await page.getByText('New label').click()
  await expect(page.getByRole('alert')).toContainText('Type a label')
  await text.fill('Quill & Ink')
  await page.getByLabel('Typeface').selectOption('Gothic')
  await page.getByText('Box',{exact:true}).click()
  await page.getByText('180 × 180').click()
  await page.getByText('New label').click()
  await page.getByRole('button',{name:'Undo'}).click()
  await helper.step('restore',{description:'Undo a new label',verifications:[
    {spec:'Text is restored',check:async()=>expect(text).toHaveValue('Quill & Ink')},
    {spec:'The preview uses the Gothic face',check:async()=>expect(page.getByLabel('Typeface')).toHaveValue('Gothic')},
    {spec:'Standard resolution is restored',check:async()=>expect(page.getByText('180 × 180')).toHaveAttribute('aria-pressed','true')}
  ]})
  await page.getByRole('button',{name:'Redo'}).click()
  await text.fill('A\nB\nC\nD\nE')
  await helper.step('invalid',{description:'Reject a fifth line',verifications:[
    {spec:'An actionable error replaces the preview',check:async()=>expect(page.getByRole('alert')).toContainText('four lines')},
    {spec:'No stale download',check:async()=>expect(page.getByRole('link',{name:'PNG'})).toHaveCount(0)}
  ]})
  await text.fill('🧀')
  await expect(page.getByRole('alert')).toContainText('cannot print')
  await text.fill('A\nB\nC\nD')
  await expect(page.getByRole('img')).toBeVisible()
  await page.getByText('Bubble',{exact:true}).click()
  await page.getByText('Inverse',{exact:true}).click()
  for(const name of ['Regular','Mono','Gothic','Bold']){
    await page.getByLabel('Typeface').selectOption(name)
    await expect(page.getByRole('img')).toBeVisible()
  }
  const size=page.getByLabel('Size',{exact:true})
  await expect(size.locator('option[value="48"]')).toHaveCount(0)
  await size.selectOption('8')
  await expect(page.getByRole('img')).toBeVisible()
  await text.fill('')
  await page.getByRole('switch').click()
  await page.getByLabel('Link or text').fill('Café')
  await expect(page.getByRole('img')).toBeVisible()
  helper.generateDocs()
})
