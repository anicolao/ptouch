import qrcode from 'qrcode-generator'
qrcode.stringToBytes = text => Array.from(new TextEncoder().encode(text))

export function qrMatrix(text) {
  if(!text.trim()) throw Error('Enter a link or text for the QR code.')
  if(new TextEncoder().encode(text).length>62) throw Error('Shorten the QR code to 62 UTF-8 bytes or fewer.')
  const qr=qrcode(0,'M')
  qr.addData(text,'Byte')
  qr.make()
  const count=qr.getModuleCount()
  // Include a four-module quiet zone and keep at least three head dots per module.
  const step=Math.floor(128/(count+8))
  const offset=Math.floor((128-count*step)/2)
  const pixels=new Uint8Array(128*128)
  for(let y=0;y<count;y++) for(let x=0;x<count;x++) {
    if(!qr.isDark(y,x)) continue
    for(let row=0;row<step;row++){
      const start=(offset+y*step+row)*128+offset+x*step
      pixels.fill(1,start,start+step)
    }
  }
  return pixels
}
