import opentype from 'opentype.js'
import regular from '@fontsource/inter/files/inter-latin-400-normal.woff?url'
import bold from '@fontsource/inter/files/inter-latin-700-normal.woff?url'
import mono from 'pt-mono/files/ibm-plex-mono-latin-500-normal.woff?url'
import gothic from '@fontsource/unifrakturmaguntia/files/unifrakturmaguntia-latin-400-normal.woff?url'
import nunito from '@fontsource/nunito/files/nunito-latin-700-normal.woff?url'
import oswald from '@fontsource/oswald/files/oswald-latin-500-normal.woff?url'
import barlow from '@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff?url'
import bebas from '@fontsource/bebas-neue/files/bebas-neue-latin-400-normal.woff?url'
import space from '@fontsource/space-mono/files/space-mono-latin-700-normal.woff?url'
import merriweather from '@fontsource/merriweather/files/merriweather-latin-400-normal.woff?url'
import lora from '@fontsource/lora/files/lora-latin-500-italic.woff?url'
import slab from '@fontsource/roboto-slab/files/roboto-slab-latin-600-normal.woff?url'
import caveat from '@fontsource/caveat/files/caveat-latin-700-normal.woff?url'
import pacifico from '@fontsource/pacifico/files/pacifico-latin-400-normal.woff?url'
import bungee from '@fontsource/bungee/files/bungee-latin-400-normal.woff?url'
import stencil from '@fontsource/stardos-stencil/files/stardos-stencil-latin-700-normal.woff?url'

// Keys are persisted in editor events. Keep the original four names stable.
const urls={
  Regular:regular, Bold:bold, Nunito:nunito, Oswald:oswald,
  'Barlow Condensed':barlow, 'Bebas Neue':bebas, Mono:mono, 'Space Mono':space,
  Merriweather:merriweather, 'Lora Italic':lora, 'Roboto Slab':slab, 'Stardos Stencil':stencil,
  Caveat:caveat, Pacifico:pacifico, Bungee:bungee, Gothic:gothic
}
export const names=Object.keys(urls)

export async function loadFonts() {
  return Object.fromEntries(await Promise.all(names.map(async name=>{
    try {
      const response=await fetch(urls[name])
      if(!response.ok) throw Error('Font request failed')
      return [name,opentype.parse(await response.arrayBuffer())]
    } catch(error) {
      console.error(name,error)
      return [name,null]
    }
  })))
}

export function missingGlyph(font,text) {
  return Array.from(text.replaceAll('\n','')).find(char=>!font.charToGlyphIndex(char))
}

// Use the same outlines as the label renderer without relying on system fonts.
export function specimen(font,text) {
  if(!font) return {error:'Unavailable'}
  const normalized=text.normalize('NFC')
  const missing=missingGlyph(font,normalized)
  if(missing) return {error:'Missing “'+missing+'”'}
  const line=normalized.split('\n').find(s=>s.trim())?.trim() || 'Studio supplies'
  const path=font.getPath(line.slice(0,24),0,0,100)
  const {x1,x2,y1,y2}=path.getBoundingBox()
  const width=Math.max(1,x2-x1)
  const height=Math.max(1,y2-y1)
  return {path:path.toPathData(3),viewBox:[x1-2,y1-2,width+4,height+4].join(' ')}
}
