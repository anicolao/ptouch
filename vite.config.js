import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { PNG } from 'pngjs'
import { decode, encode, height, ruler, geometry } from './src/ruler.js'

import { gothic } from './gothic.js'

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
      for (const layout of layouts) this.emitFile({type:'asset',fileName:layout.png,source:rasterPng(layout)})
    }
  }]
})
