<script>
  import { onMount } from 'svelte'
  import Inspection from './Inspection.svelte'
  import { height, geometry, ruler, encode, decode } from './ruler.js'
  import { initial, project, historyStore } from './events.js'
  import Connection from './Connection.svelte'
  import { connect, disconnect, print, probeQL } from './printer.js'
  import './style.css'

  const gothicJobs = Object.fromEntries(Object.entries(__GOTHIC_JOBS__).map(([dpi,data]) =>
    [dpi,Uint8Array.from(atob(data),c=>c.charCodeAt(0))]))
  const samples = [['ruler','10 cm ruler'],['gothic','Gothic text']]
  let gothic = $derived(state.sample==='gothic')
  let layout = $derived(geometry(state.dpi))
  let job = $derived(gothic ? gothicJobs[state.dpi] : encode(ruler(layout),layout))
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
      if (type === 'probe') {
        await record('probed',await probeQL())
      } else if (type === 'connect') {
        await connect(state.transport,()=>{
          if (ready && !locked) action('disconnect')
        })
        await record('connected')
      } else {
        if (type === 'print') await print(job,record)
        await disconnect()
        await record(type === 'print' ? 'idle' : 'disconnected')
      }
    } catch (error) {
      await disconnect()
      const warning = type === 'print' ? 'Check output before retrying. ' : ''
      await record(type==='probe'?'probeFailed':'failed', warning+error.message).catch(unavailable)
    } finally {
      locked = false
    }
  }
</script>

<svelte:head><title>{gothic ? 'Gothic text' : '10 cm ruler'} · P-touch</title></svelte:head>
<header><div class="wrap">
  <div class="brand"><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect width="30" height="30" rx="7" fill="#e34922"/><path d="M6 10h18v10H6z" fill="white"/><path stroke="#e34922" stroke-width="2" d="M10 10v6m5-6v4m5-4v6"/></svg>P-touch lab</div>
  <a class="model" href="./">Label maker</a>
</div></header>
<main class="wrap">
  <div class="experiments" role="group" aria-label="Test label">
    {#each samples as [id,title]}
      <button disabled={busy} aria-pressed={state.sample===id} onclick={()=>record('sample',id).catch(unavailable)}>{title}</button>
    {/each}
  </div>
  {#if gothic}
  <h1>Gothic text</h1>
  <p>Compare the same lettering at two horizontal resolutions. Each label includes its DPI.</p>
  {:else}
  <h1>10 cm ruler</h1>
  <p>Check the feed distance and the finest lines your printer can resolve.</p>
  {/if}
  <article>
    <Inspection view={state.view} {record} {busy} {pixels} {layout} {gothic} {gothicJobs}/>
    {#if state.view === 'fit'}
    <div class="stage">
      <div class="dimension"><span>{gothic ? 'Quill & Ink' : '100 mm'}</span></div>
      <div class="tape"><svg class="ruler" role="img" viewBox={`0 0 ${layout.width} ${height}`} preserveAspectRatio="none" aria-label={gothic ? 'Quill & Ink in blackletter at 40 and 16 points, '+state.dpi+' dpi' : 'Ruler from 0 to 10 centimetres with half-millimetre ticks and three resolution patterns'}><path d={path} fill="#14191d"/></svg></div>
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
      {#if gothic}
      <div><small>Typeface</small><b>Unifraktur</b></div>
      <div><small>Text sizes</small><b>40 &amp; 16 pt</b></div>
      {:else}
      <div><small>Mark spacing</small><b>0.5 mm</b></div>
      <div><small>Target span</small><b>{layout.span.toFixed(3)} mm</b></div>
      {/if}
    </div>
    <div class="controls">
      <div>
        <Connection {state} disabled={busy||ready} select={id=>record('transport',id).catch(unavailable)}/>
        <div role="status" style="margin-top:8px"><i class={{ready}}></i>{state.message}</div>
      </div>
      <div class="buttons">
        <button disabled={busy} onclick={() => action(ready ? 'disconnect' : 'connect')}>{ready ? 'Disconnect' : 'Connect printer'}</button>
        <button class="print" disabled={!ready} onclick={() => action('print')}>Print {gothic ? 'text' : 'ruler'}</button>
      </div>
    </div>
  </article>
  {#if gothic}
  <section>
    <div>
      <h2>Compare the prints</h2>
      <p>Print once at each DPI. Compare the tail of the Q, the loop of the ampersand and the thin strokes between letters in the smaller text.</p>
      <p>Choose Compare to see the same detail from both print jobs at matching proportions.</p>
    </div>
    <div>
      <h2>What changes?</h2>
      <p>360 dpi halves the horizontal dot width. Both settings use 180 dpi vertically and print solid black dots without gray shading.</p>
    </div>
  </section>
  {:else}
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
  {/if}
  <section>
    <div>
      <h2>QL-700 USB check</h2>
      <p>Turn off Editor Lite and connect the QL-700 by USB. This reads the roll status and disconnects without printing.</p>
      {#if state.probe}<p aria-live="polite">{state.probe}</p>{/if}
    </div>
    <div><button disabled={busy||ready} onclick={()=>action('probe')}>Check QL-700</button></div>
  </section>
</main>
