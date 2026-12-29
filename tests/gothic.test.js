import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gothic} from '../gothic.js'
import {geometry,encode,decode,height} from '../src/ruler.js'

test('blackletter samples share physical outlines and survive both print encodings',()=>{
  const samples=[180,360].map(dpi=>{
    const layout=geometry(dpi)
    const pixels=gothic(layout)
    assert.deepEqual(decode(encode(pixels,layout),layout),pixels)
    const ink=pixels.reduce((a,b)=>a+b)
    assert.ok(ink>7000*dpi/180)
    for(let i=0;i<pixels.length;i++) if(pixels[i]){
      const x=(i%layout.width)*180/dpi
      const y=Math.floor(i/layout.width)
      assert.ok(x>30 && x<750 && y>10 && y<height-10)
    }
    return pixels
  })
  let finer=0
  for(let i=0;i<samples[0].length;i++){
    // Only the printed DPI identifier differs between the two pieces of artwork.
    if(i%780>=550 && i/780>=65) continue
    const left=samples[1][2*i],right=samples[1][2*i+1]
    if(left===right) assert.equal(samples[0][i],left)
    else finer++
  }
  assert.ok(finer>500)
})
