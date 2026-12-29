import opentype from 'opentype.js'
import regular from '@fontsource/inter/files/inter-latin-400-normal.woff?url'
import bold from '@fontsource/inter/files/inter-latin-700-normal.woff?url'
import mono from 'pt-mono/files/ibm-plex-mono-latin-500-normal.woff?url'
import gothic from '@fontsource/unifrakturmaguntia/files/unifrakturmaguntia-latin-400-normal.woff?url'
import {height,geometry,encode,decode} from './ruler.js'
import {qrMatrix} from './qr.js'

export async function loadFonts() {
  const urls={Regular:regular,Bold:bold,Mono:mono,Gothic:gothic}
  return Object.fromEntries(await Promise.all(Object.entries(urls).map(async ([name,url])=>{
    const response=await fetch(url)
    if(!response.ok) throw Error('Could not load typeface')
    return [name,opentype.parse(await response.arrayBuffer())]
  })))
}

// Lay out ink bounds in square 180 dpi units. Keep all lines on a shared baseline grid.
function textBlock(design,font) {
  const text=design.text.normalize('NFC')
  if(!text.trim()) return null
  if(text.length>1000) throw Error('Shorten the label before previewing it.')
  const lines=text.split('\n')
  if(lines.length>4) throw Error('Use up to four lines of text.')
  for(const char of lines.join('')) {
    if(!font.charToGlyphIndex(char)) throw Error('This font cannot print “'+char+'”. Try another font or character.')
  }
  const rows=lines.map((line,i)=>{
    const path=font.getPath(line,0,i*115,100)
    const box=path.getBoundingBox()
    return {path,box,width:box.x2-box.x1}
  })
  const max=Math.max(...rows.map(r=>r.width))
  if(!max) throw Error('Enter visible text.')
  const top=Math.min(...rows.map((r,i)=>r.width?r.box.y1:i*115-75))
  const bottom=Math.max(...rows.map((r,i)=>r.width?r.box.y2:i*115))
  const framed=design.frame!=='None' || design.inverse
  const available=framed?90:118
  // Aim for about 85 mm of lettering, then grow the tape before shrinking
  // below 8 pt. Four lines in a frame can use the available height.
  const auto=Math.min(available/(bottom-top),Math.max(600/max,0.2),1.2)
  const scale=design.size==='Auto' ? auto : Number(design.size)/40
  if((bottom-top)*scale>available+0.01) throw Error('Text is too tall. Choose Auto or a smaller size.')
  const padding=design.frame==='Bubble'?38:framed?20:4
  const width=Math.ceil(max*scale)+padding*2
  return {width,points:scale*40,draw(ctx,x){
    const radius={None:0,Box:3,Bubble:58}[design.frame]
    if(framed) {
      ctx.beginPath()
      ctx.roundRect(x+2,5,width-4,118,radius)
      ctx.lineWidth=4
      if(design.inverse) ctx.fill()
      else ctx.stroke()
    }
    ctx.fillStyle=design.inverse?'white':'black'
    for(const {path,box,width:lineWidth} of rows) {
      if(!lineWidth) continue
      const spare=width-2*padding-lineWidth*scale
      const indent={left:0,center:spare/2,right:spare}[design.align]
      ctx.save()
      ctx.translate(x+padding+indent-box.x1*scale,64-(top+bottom)*scale/2)
      ctx.scale(scale,scale)
      ctx.fill(new Path2D(path.toPathData(4)))
      ctx.restore()
    }
  }}
}

function canvas(w,h) {
  const el=document.createElement('canvas')
  el.width=w
  el.height=h
  return el
}

export function compose(design,fonts) {
  const {dpi}=design
  const qr=design.qr && qrMatrix(design.content)
  const block=textBlock(design,fonts[design.font])
  if(!qr && !block) throw Error('Type a label or add a QR code.')
  const factor=dpi/180
  const gap=qr && block?10:0
  const content=(block?.width||0)+(qr?128:0)+gap
  const units=Math.max(214,content+48)
  const width=units*factor
  if(units>1275) throw Error('Layout exceeds 180 mm. Shorten the text or use Auto size.')
  const margin=Math.floor((units-content)/2)
  const pixels=new Uint8Array(width*height)
  if(block){
    // A fixed 1440 dpi coverage grid keeps curves comparable across feed modes.
    const scale=8, step=scale/factor
    const ctx=canvas(units*scale,height*scale).getContext('2d')
    ctx.scale(scale,scale)
    block.draw(ctx,margin+(qr && design.side==='left'?128+gap:0))
    const rgba=ctx.getImageData(0,0,units*scale,height*scale).data
    for(let y=0;y<height;y++) for(let x=0;x<width;x++){
      let coverage=0
      for(let i=0;i<scale;i++){
        const start=(y*scale+i)*units*scale+x*step
        for(let j=0;j<step;j++){
          const offset=(start+j)*4
          coverage+=(255-rgba[offset])*rgba[offset+3]
        }
      }
      pixels[y*width+x]=coverage>=255*255*step*scale/2
    }
  }
  if(qr){
    const left=(margin+(design.side==='left'?0:content-128))*factor
    for(let y=0;y<128;y++) for(let x=0;x<128;x++){
      const i=y*width+left+x*factor
      pixels.fill(qr[y*128+x],i,i+factor)
    }
  }
  const layout={...geometry(dpi),width}
  const job=encode(pixels,layout)
  const raster=decode(job,layout)
  if(!raster.some(Boolean)) throw Error('No printable dots. Increase the text size.')
  const image=canvas(width,height)
  const ctx=image.getContext('2d')
  const data=ctx.createImageData(width,height)
  raster.forEach((dot,i)=>{
    data.data.fill(dot?0:255,i*4,i*4+3)
    data.data[i*4+3]=255
  })
  ctx.putImageData(data,0,0)
  return {job,png:image.toDataURL(),width,units,mm:(units*25.4/180).toFixed(1),points:block?.points.toFixed(1)}
}
