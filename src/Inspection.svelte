<script>
  import { height, geometry, decode } from './ruler.js'
  import { devicePixelRatio } from 'svelte/reactivity/window'

  let { view, record, busy, pixels, layout, gothic, gothicJobs } = $props()
  let {width,origin,dots,dpi} = $derived(layout)
  const ratio = $derived(devicePixelRatio.current || 1)
  const modes = $derived([['fit','Fit'],['dots','1:1 dots'],gothic ? ['compare','Compare'] : ['patches','Patches']])
  const png = $derived(gothic ? 'gothic-'+dpi+'.png' : layout.png)

  function detail(canvas,resolution) {
    const spec = geometry(resolution)
    const data = decode(gothicJobs[resolution],spec)
    const ctx = canvas.getContext('2d')
    const factor = resolution/180
    for(let y=0;y<canvas.height;y++) for(let x=0;x<canvas.width;x++) {
      ctx.fillStyle=data[(y+16)*spec.width+546*factor+x] ? '#000' : '#fff'
      ctx.fillRect(x,y,1,1)
    }
  }
  // Integer magnification in physical screen pixels. At 360 x 180 dpi,
  // one printed dot is twice as tall as it is wide.
  function sample(canvas,n) {
    const ctx = canvas.getContext('2d')
    const left = origin + dots(25*n-8)
    for (let y=0;y<25;y++) {
      for (let x=0;x<48;x++) {
        ctx.fillStyle = pixels[(y+94)*width+left+x] ? '#000' : '#fff'
        ctx.fillRect(x,y,1,1)
      }
    }
  }
</script>

<div class="toolbar">
  <div class="modes" role="group" aria-label="Preview mode">
    {#each modes as [id,title]}
      <button aria-pressed={view===id} disabled={busy} onclick={()=>record('view',id)}>{title}</button>
    {/each}
  </div>
  <a href={'./'+png} download={(gothic?'gothic-':'ruler-')+dpi+'dpi.png'} onclick={()=>record?.('download')}>Save PNG</a>
</div>
{#if view==='dots'}
  <div class="raw">
    <div class="scroll" role="region" aria-label="Full raster">
      <div class="bounds" style:width={width/ratio+'px'} style:height={Math.ceil(height/ratio)+'px'}>
        <img src={'./'+png} alt={gothic?'Decoded Gothic raster':'Decoded ruler raster'} {width} {height} style:transform={'scale('+1/ratio+')'} />
      </div>
    </div>
    <small>{width===1560?"1,560":"780"} × 128 dots · One screen pixel per dot. {#if dpi===360}Square pixels make the ruler look twice as wide as the print.{/if}</small>
  </div>
{:else if view==='compare'}
  <div class="compare">
    {#each [180,360] as resolution}
      <div>
        <b>{resolution} × 180 dpi</b>
        <canvas {@attach canvas => detail(canvas,resolution)} width={100*resolution/180} height="46" aria-label={'Quill at '+resolution+' dpi'}></canvas>
      </div>
    {/each}
    <small>16 pt detail from both print jobs. Horizontal DPI selects which label to print.</small>
  </div>
{:else if view==='patches'}
  <div class="patches">
    {#key dpi}
    {#each [1,2,3] as n}
      <div>
        <b>{n} dot{n===1?'':'s'}</b>
        <small>{(25.4*n/dpi).toFixed(3)} mm per line or gap</small>
        <canvas {@attach canvas => sample(canvas,n)} width="48" height="25" aria-label={n+' dot pattern'}
          style:width={48*Math.max(1,Math.round(4*ratio))/ratio+'px'}
          style:height={25*(dpi/180)*Math.max(1,Math.round(4*ratio))/ratio+'px'}></canvas>
      </div>
    {/each}
    {/key}
    <small>First 48 columns of each printed pattern, enlarged with the tape’s dot proportions. Compare the white gaps.</small>
  </div>
{/if}

<style>
  .toolbar,.modes {display:flex;align-items:center;gap:2px}
  .toolbar {padding:14px 3%;justify-content:space-between;gap:8px;flex-wrap:wrap}
  .modes {background:#eef1ed;padding:3px;border-radius:10px}
  button {padding:7px 12px;background:transparent;color:#44544c;font-size:13px;border-radius:7px}
  button[aria-pressed=true] {background:white;color:#192520;box-shadow:0 1px 4px #1a282320}
  a {color:#a93817;font-weight:630;font-size:13px;text-underline-offset:3px}
  .compare {display:flex;flex-wrap:wrap;justify-content:center;gap:16px}
  .compare>div {background:white;padding:12px 0 20px;text-align:center;border-radius:10px;width:min(100%,460px)}
  .compare canvas {width:min(100%,400px);height:auto;aspect-ratio:100/46}
  .compare small {width:100%}
  .raw,.patches,.compare {background:#e1e7e3;padding:24px 3%}
  .scroll {overflow:auto;background:white;margin-bottom:14px}
  .bounds {margin:auto;overflow:hidden}
  img {transform-origin:top left}
  img,canvas {display:block;image-rendering:pixelated;margin:auto}
  .patches {display:grid;gap:16px;grid-template-columns:repeat(3,1fr)}
  .patches>div {background:white;border-radius:10px;text-align:center;padding:12px 0 20px}
  .patches>small {grid-column:1/-1}
  canvas {margin-top:16px}
  @media(max-width:790px) {.patches {grid-template-columns:1fr}}
  @media(max-width:430px) {button {padding:7px 8px}}
</style>
