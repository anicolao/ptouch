// Dot centers are measured from a common origin, never from the previous tick.
export const height = 128
export function geometry(dpi) {
  if (dpi !== 180 && dpi !== 360) throw Error('Unsupported horizontal DPI')
  const dots = mm => Math.round(mm * dpi / 25.4)
  const origin = dots(5)
  const width = 2 * origin + dots(100) + 1
  return {dpi,dots,origin,width,span:dots(100)*25.4/dpi,
    png:dpi===360 ? 'ruler.png' : 'ruler-180.png',
    headerSize:dpi===360 ? 130 : 126}
}

const digits = [
  [14,17,19,21,25,17,14], [4,12,4,4,4,4,14], [14,17,1,2,4,8,31],
  [30,1,1,14,1,1,30], [2,6,10,18,31,2,2], [31,16,16,30,1,1,30],
  [14,16,16,30,17,17,14], [31,1,2,4,8,8,8], [14,17,17,14,17,17,14],
  [14,17,17,15,1,1,14]
]

export function ruler({dpi,width,origin,dots}) {
  const unit = 3*dpi/180
  const pixels = new Uint8Array(width * height)
  function block(x, y, w, h) {
    for (let row = y; row < y+h; row++)
      pixels.fill(1, row*width+x, row*width+x+w)
  }
  for (let i=0; i<=200; i++) {
    const x = origin + dots(i/2)
    const major = i % 20 === 0
    const length = major ? 47 : i%10 === 0 ? 35 : i%2 === 0 ? 24 : 12
    block(x, 1, 1, length)
    if (!major) continue
    const label = String(i/20)
    let left = x - Math.round((label.length*7-2)*unit/2)
    for (const digit of label) {
      digits[digit].forEach((row,y) => {
        for (let col=0; col<5; col++)
          if (row & (16 >> col)) block(left + col*unit, 55 + y*3, unit, 3)
      })
      left += 7*unit
    }
  }
  // Three 16 mm line-pair patches, increasing stroke and gap from 1 to 3 dots.
  for (let n=1; n<=3; n++) {
    const left = origin + dots(25*n-8)
    for (let dx=0; dx+n<=dots(16); dx+=2*n) block(left+dx, 94, n, 25)
  }
  // Fiducials opposite the end ticks make feed skew visible.
  for (const x of [origin,origin+dots(100)]) block(x,88,1,39)
  return pixels
}

export function encode(pixels,{width,dpi,headerSize}) {
  if (pixels.length !== width*height) throw Error('Unexpected raster dimensions')
  const job = new Uint8Array(headerSize + 1 + 19*width)
  // Standard mode matches the tested bluetooth.py job including initialization.
  const high = dpi === 360
  job.set([27,64, 27,105,97,1, 27,105,122, ...(high ? [6,9] : [0,0]),24,0],100)
  new DataView(job.buffer).setUint32(113,width,true)
  job.set([2,0, ...(high ? [27,105,75,0x48] : []), 27,105,100,1,0, 77,0],117)
  let offset=headerSize
  for (let x=0; x<width; x++) {
    job.set([71,16,0],offset)
    offset+=3
    for (let y=0; y<height; y++)
      if (pixels[y*width+x]) job[offset+(y>>3)] |= 128 >> (y%8)
    offset+=16
  }
  job[offset]=26
  return job
}

// Read the column-oriented print stream back into square, row-major samples.
// This intentionally uses the final payload, including its bit and byte order.
export function decode(job,{width,headerSize}) {
  if (job.length !== headerSize + 1 + 19*width || job.at(-1) !== 26 ||
      new DataView(job.buffer,job.byteOffset).getUint32(113,true) !== width)
    throw Error('Invalid ruler job')
  const pixels = new Uint8Array(width * height)
  for (let x=0; x<width; x++) {
    const start = headerSize + 19*x
    if (job[start] !== 71 || job[start+1] !== 16 || job[start+2] !== 0)
      throw Error('Invalid raster column ' + x)
    for (let y=0; y<height; y++)
      pixels[y*width+x] = (job[start+3+Math.floor(y/8)] >> (7-y%8)) & 1
  }
  return pixels
}
