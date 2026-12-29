import {test} from 'node:test'
import assert from 'node:assert/strict'
import {width,height,span,origin,encode,ruler} from '../src/ruler.js'
import {project,initial} from '../src/events.js'

test('201 ticks are positioned independently to within half a feed dot',()=>{
  const pixels = ruler()
  const ticks = Array.from(pixels.slice(width,2*width)).flatMap((v,i)=>v?[i]:[])
  assert.equal(ticks.length,201)
  ticks.forEach((tick,i)=>assert.ok(Math.abs((tick-origin)*25.4/360-i/2)<=25.4/720))
  assert.equal(ticks[200]-ticks[0],1417)
  assert.ok(Math.abs(span-100)<0.023)
})
test('D610BT high-resolution job carries all dots and one final feed',()=>{
  const pixels=ruler(), data=encode(pixels)
  assert.deepEqual([...data.slice(106,113)],[27,105,122,6,9,24,0])
  assert.equal(new DataView(data.buffer).getUint32(113,true),width)
  assert.deepEqual([...data.slice(117,130)],[2,0,27,105,75,72,27,105,100,1,0,77,0])
  for(let x=0;x<width;x++) {
    const off=130+x*19
    assert.deepEqual([...data.slice(off,off+3)],[71,16,0])
    for(let y=0;y<height;y++) assert.equal((data[off+3+(y>>3)]>>(7-y%8))&1,pixels[y*width+x])
  }
  assert.equal(data.length,29771)
  assert.equal(data.at(-1),26)
})
test('reload cannot replay a print or restore a stale port',()=>{
  const history=['opened','connect','connected','print','sending','sent','opened']
  const state=history.reduce((s,type)=>project(s,{type}),initial)
  assert.equal(state.phase,'offline')
})

test('all 25 rows of each encoded patch have exact and uniform stroke and gap widths',async()=>{
  const {decode}=await import('../src/ruler.js')
  const pixels=decode(encode(ruler()))
  assert.deepEqual(pixels,ruler())
  for (let y=94;y<119;y++) {
    const row=pixels.slice(y*width,(y+1)*width).join('')
    const groups=[...row.matchAll(/1(?:0{1,3}1|1)*/g)].filter(m=>m[0].length>1)
    assert.deepEqual(groups.map(m=>m.index),[312,666,1021])
    for (const [i,group] of groups.entries()) {
      const runs=group[0].match(/1+|0+/g)
      assert.equal(runs.length,2*[114,57,38][i]-1)
      assert.ok(runs.every(run=>run.length===i+1))
    }
  }
})
