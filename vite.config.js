import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { PNG } from 'pngjs'
import { decode, encode, height, ruler, geometry } from './src/ruler.js'

const layouts = [180,360].map(geometry)
function rasterPng(layout) {
  const {width} = layout
  const image = new PNG({width,height})
  decode(encode(ruler(layout),layout),layout).forEach((bit,i) => {
    image.data.fill(bit ? 0 : 255,4*i,4*i+3)
    image.data[4*i+3]=255
  })
  return PNG.sync.write(image,{colorType:0})
}

export default defineConfig({
  base:'./',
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
