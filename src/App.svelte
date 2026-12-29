<script>
  import { onMount } from 'svelte'
  import Inspection from './Inspection.svelte'
  import { height, geometry, ruler, encode, decode } from './ruler.js'
  import { initial, project, historyStore } from './events.js'
  import { connect, disconnect, print } from './printer.js'
  import './style.css'

  let layout = $derived(geometry(state.dpi))
  let job = $derived(encode(ruler(layout),layout))
  let pixels = $derived(decode(job,layout))
  let path = $derived.by(() => {
    const {width} = layout
    // Display contiguous runs as vector shapes so thin ticks survive downscaling.
    const path = []
    for (let x=0; x<width; x++) {
      for(let y=0; y<height;) {
        if(!pixels[y*width+x]) { y++; continue }
        const top = y
        while(y<height && pixels[y*width+x]) y++
        path.push('M'+x+' '+top+'h1v'+(y-top)+'h-1Z')
      }
    }
    return path.join('')
  })
  let state = $state.raw(initial)
  let ready = $derived(state.phase === 'ready')
  let busy = $derived(['loading','busy','unavailable'].includes(state.phase))
  let record = $state(), locked = false

  function unavailable() {
    state = project(state, {type:'unavailable'})
  }
  onMount(() => {
    historyStore(next => state = next).then(append => {
      record = append
      return record('opened')
    }).catch(unavailable)
  })

  async function action(type) {
    if (locked || busy) return
    locked = true
    try {
      await record(type)
      if (type === 'connect') {
        await connect()
        await record('connected')
      } else {
        if (type === 'print') await print(job,record)
        await disconnect()
        await record(type === 'print' ? 'idle' : 'disconnected')
      }
    } catch (error) {
      await disconnect()
      const warning = type === 'print' ? 'Check output before retrying. ' : ''
      await record('failed', warning+error.message).catch(unavailable)
    } finally {
      locked = false
    }
  }
</script>

<header><div class="wrap">
  <div class="brand"><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect width="30" height="30" rx="7" fill="#e34922"/><path d="M6 10h18v10H6z" fill="white"/><path stroke="#e34922" stroke-width="2" d="M10 10v6m5-6v4m5-4v6"/></svg>P-touch lab</div>
  <span class="model">BROTHER PT-D610BT</span>
</div></header>
<main class="wrap">
  <div class="kicker">PRINT CALIBRATION</div>
  <h1>10 cm ruler</h1>
  <p>Check the feed distance and the finest lines your printer can resolve.</p>
  <article>
    <Inspection view={state.view} {record} {busy} {pixels} {layout}/>
    {#if state.view === 'fit'}
    <div class="stage">
      <div class="dimension"><span>100 mm</span></div>
      <div class="tape"><svg class="ruler" role="img" viewBox={`0 0 ${layout.width} ${height}`} preserveAspectRatio="none" aria-label="Ruler from 0 to 10 centimetres with half-millimetre ticks and three resolution patterns"><path d={path} fill="#14191d"/></svg></div>
    </div>
    {/if}
    <div class="specs">
      <div><small>Tape</small><b>24 mm TZe</b></div>
      <div>
        <label for="dpi">Horizontal DPI</label>
        <select id="dpi" disabled={busy} value={state.dpi}
          onchange={e => record('dpi',Number(e.currentTarget.value)).catch(unavailable)}>
          <option value={180}>180 × 180</option>
          <option value={360}>360 × 180</option>
        </select>
      </div>
      <div><small>Mark spacing</small><b>0.5 mm</b></div>
      <div><small>Target span</small><b>{layout.span.toFixed(3)} mm</b></div>
    </div>
    <div class="controls">
      <div role="status"><i class={{ready}}></i>{state.message}</div>
      <div class="buttons">
        <button disabled={busy} onclick={() => action(ready ? 'disconnect' : 'connect')}>{ready ? 'Disconnect' : 'Connect printer'}</button>
        <button class="print" disabled={!ready} onclick={() => action('print')}>Print ruler</button>
      </div>
    </div>
  </article>
  <section>
    <div>
      <h2>Check the print</h2>
      <p>Measure between the centres of the 0 and 10 ticks. Ignore the tape ends. Use Patches to inspect the fine lines without scaling artifacts.</p>
      <p>The three patches alternate ink and gaps of 1, 2 and 3 dots. At {state.dpi} dpi, each dot is {(25.4/state.dpi).toFixed(3)} mm wide.</p>
    </div>
    <form onsubmit={e => { e.preventDefault(); record('measure',Number(state.value)).catch(unavailable) }}>
      <label for="length">Measured span</label>
      <div class="entry"><div class="input"><input required min="1" max="300" step="0.001" id="length" type="number" inputmode="decimal" placeholder="100.00" value={state.value} disabled={busy} oninput={e => record('input',e.currentTarget.value).catch(unavailable)}/>mm</div>
      <button disabled={busy || !state.value}>Save</button></div>
      {#if state.measured !== null}
        <output>Saved {state.measured} mm · {state.measured>100?'+':''}{Number((state.measured-100).toFixed(3))} mm vs 100</output>
      {:else}
        <small>Measurements are saved separately for each DPI.</small>
      {/if}
    </form>
  </section>
</main>
