// Build-only. Draw in 180 dpi coordinates so the outlines occupy the same
// physical space at either feed resolution, independent of browser fonts.
import { Resvg } from '@resvg/resvg-js'
import opentype from 'opentype.js'
import { height } from './src/ruler.js'

const font = opentype.loadSync('node_modules/@fontsource/unifrakturmaguntia/files/unifrakturmaguntia-latin-400-normal.woff')
function lettering(text, x, baseline, points) {
  const path = font.getPath(text,x,baseline,points*180/72)
  return '<path d="'+path.toPathData(5)+'"/>'
}

export function gothic({width,dpi}) {
  const scale=8
  const sourceWidth=780*scale
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${sourceWidth}" height="${height*scale}" viewBox="0 0 780 128">
    ${lettering('Quill & Ink',36,95,40)}
    ${lettering('Quill & Ink',552,54,16)}
    ${lettering(dpi+' dpi',606,96,12)}
  </svg>`
  const rgba=new Resvg(svg).render().pixels
  const pixels=new Uint8Array(width*height)
  const step=sourceWidth/width
  // Use the same 50% ink coverage threshold for both one-bit jobs.
  for(let y=0;y<height;y++) for(let x=0;x<width;x++){
    let coverage=0
    for(let i=0;i<scale;i++){
      const row=(y*scale+i)*sourceWidth+x*step
      for(let j=0;j<step;j++) coverage+=rgba[4*(row+j)+3]
    }
    pixels[y*width+x]=coverage>=255*scale*step/2
  }
  return pixels
}
