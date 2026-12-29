import {test} from 'node:test'
import assert from 'node:assert/strict'
import jsQR from 'jsqr'
import {qrMatrix} from '../src/qr.js'
import {reduce,seed} from '../src/design.js'

test('replay keeps the edited label, undo and redo without restoring a printer',()=>{
  const events=[
    {type:'edit',data:{text:'Studio\nOne',inverse:true}},
    {type:'edit',data:{qr:true,content:'https://example.org'}},
    {type:'new'}, {type:'undo'}, {type:'connected'}, {type:'print'}, {type:'opened'}
  ]
  const state=events.reduce(reduce,seed)
  assert.equal(state.phase,'offline')
  assert.equal(state.design.dpi,360)
  assert.equal(state.design.content,'https://example.org')
  assert.equal(state.design.text,'Studio\nOne')
  assert.equal(reduce(state,{type:'redo'}).design.text,'')
  assert.deepEqual(reduce(state,{type:'edit',data:{font:'Mono'}}).future,[])
  assert.equal(seed.design.inverse,false)
})

test('QR symbols include a quiet zone and decode as UTF-8',()=>{
  for(const text of ['https://example.org','Café ☕','a'.repeat(62)]){
    const bits=qrMatrix(text)
    const rgba=new Uint8ClampedArray(bits.length*4)
    bits.forEach((v,i)=>{
      if(v) assert.ok(i%128>=12 && i%128<116 && i>=128*12 && i<128*116)
      rgba.fill(v?0:255,i*4,i*4+3)
      rgba[i*4+3]=255
    })
    assert.equal(jsQR(rgba,128,128)?.data,text)
  }
  assert.throws(()=>qrMatrix('   '),/Enter/)
  assert.throws(()=>qrMatrix('é'.repeat(32)),/Shorten/)
})
