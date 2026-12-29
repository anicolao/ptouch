// Dot centers are measured from a common origin, never from the previous tick.
export const height = 128
export const feedDpi = 360
export const dots = mm => Math.round(mm * feedDpi / 25.4)
export const origin = dots(5)
export const width = 2 * origin + dots(100) + 1
export const span = dots(100) * 25.4 / feedDpi

const digits = [
  [14,17,19,21,25,17,14], [4,12,4,4,4,4,14], [14,17,1,2,4,8,31],
  [30,1,1,14,1,1,30], [2,6,10,18,31,2,2], [31,16,16,30,1,1,30],
  [14,16,16,30,17,17,14], [31,1,2,4,8,8,8], [14,17,17,14,17,17,14],
  [14,17,17,15,1,1,14]
]

export function ruler() {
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
    let left = x - (label.length * 42 - 12) / 2
    for (const digit of label) {
      digits[digit].forEach((row,y) => {
        for (let col=0; col<5; col++)
          if (row & (16 >> col)) block(left + col*6, 55 + y*3, 6, 3)
      })
      left += 42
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

export function encode(pixels) {
  if (pixels.length !== width*height) throw Error('Unexpected raster dimensions')
  const job = new Uint8Array(131 + 19*width)
  // Invalidate, initialize, raster mode, laminated high-resolution media,
  // 24 mm, little-endian column count, final page, high resolution + final cut.
  job.set([27,64, 27,105,97,1, 27,105,122,6,9,24,0],100)
  new DataView(job.buffer).setUint32(113,width,true)
  job.set([2,0, 27,105,75,0x48, 27,105,100,1,0, 77,0],117)
  let offset=130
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
export function decode(job) {
  if (job.length !== 131 + 19*width || job.at(-1) !== 26 ||
      new DataView(job.buffer,job.byteOffset).getUint32(113,true) !== width)
    throw Error('Invalid ruler job')
  const pixels = new Uint8Array(width * height)
  for (let x=0; x<width; x++) {
    const start = 130 + 19*x
    if (job[start] !== 71 || job[start+1] !== 16 || job[start+2] !== 0)
      throw Error('Invalid raster column ' + x)
    for (let y=0; y<height; y++)
      pixels[y*width+x] = (job[start+3+Math.floor(y/8)] >> (7-y%8)) & 1
  }
  return pixels
}
