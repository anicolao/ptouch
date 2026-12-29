import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { PNG } from 'pngjs'
import { decode, encode, height, ruler, geometry } from './src/ruler.js'

import { gothic } from './gothic.js'

const pkg=JSON.parse(readFileSync('package.json','utf8'))
const notices=Object.keys({...pkg.dependencies,...pkg.devDependencies})
  .filter(name=>name.startsWith('@fontsource') || name==='pt-mono')
  .map(name=>name+'\n'+readFileSync('node_modules/'+name+'/LICENSE','utf8'))
  .join('\n\n')

const jobs = {}
const layouts = []
for (const dpi of [180,360]) {
  const layout=geometry(dpi)
  layouts.push({...layout,job:encode(ruler(layout),layout)})
  const job=encode(gothic(layout),layout)
  jobs[dpi]=Buffer.from(job).toString('base64')
  layouts.push({...layout,png:'gothic-'+dpi+'.png',job})
}
function rasterPng(layout) {
  const {width} = layout
  const image = new PNG({width,height})
  decode(layout.job,layout).forEach((bit,i) => {
    image.data.fill(bit ? 0 : 255,4*i,4*i+3)
    image.data[4*i+3]=255
  })
  return PNG.sync.write(image,{colorType:0})
}

export default defineConfig({
  base:'./',
  define:{__GOTHIC_JOBS__:JSON.stringify(jobs)},
  plugins:[svelte(), {
    name:'ruler-raster',
    configureServer(server) {
      for (const layout of layouts) server.middlewares.use('/'+layout.png,(_,res)=>{
        res.setHeader('Content-Type','image/png')
        res.end(rasterPng(layout))
      })
    },
    generateBundle() {
      this.emitFile({type:'asset',fileName:'font-licenses.txt',source:notices})
      for (const layout of layouts) this.emitFile({type:'asset',fileName:layout.png,source:rasterPng(layout)})
    }
  }]
})
