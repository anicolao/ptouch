import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { PNG } from 'pngjs'
import { decode, encode, height, ruler, width } from './src/ruler.js'

function rasterPng() {
  const image = new PNG({width,height})
  decode(encode(ruler())).forEach((bit,i) => {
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
      server.middlewares.use('/ruler.png',(_,res)=>{
        res.setHeader('Content-Type','image/png')
        res.end(rasterPng())
      })
    },
    generateBundle() {
      this.emitFile({type:'asset',fileName:'ruler.png',source:rasterPng()})
    }
  }]
})
