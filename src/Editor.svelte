<script>
  import {onMount} from 'svelte'
  import {Printer, Bluetooth, Usb, Undo2, Redo2, Type, QrCode, Download, Contrast, Plus,
    TextAlignStart,TextAlignCenter,TextAlignEnd, Ruler, ZoomIn, ZoomOut, ChevronDown, TriangleAlert} from '@lucide/svelte'
  import Connection from './Connection.svelte'
  import FontGallery from './FontGallery.svelte'
  import {loadFonts,names} from './fonts.js'
  import {compose} from './label.js'
  import {historyStore} from './events.js'
  import {seed,reduce} from './design.js'
  import {connect,print,disconnect} from './printer.js'
  import './editor.css'

  let state=$state.raw(seed)
  let fonts=$state.raw()
  let record, locked=false
  const d=$derived(state.design)
  const busy=$derived(['loading','busy','unavailable'].includes(state.phase))
  const ready=$derived(state.phase==='ready')
  const result=$derived.by(()=>{
    if(!fonts) return {error:'Loading fonts…'}
    try { return compose(d,fonts) }
    catch(error) { return {error:error.message} }
  })

  function unavailable(){
    state=reduce(state,{type:'unavailable'})
  }
  onMount(()=>{
    Promise.all([
      historyStore(next=>state=next,{name:'ptouch-editor',seed,reduce,immediate:true}),
      loadFonts()
    ]).then(([append,loaded])=>{
      fonts=loaded
      record=append
      return record('opened')
    }).catch(error=>{
      unavailable()
      if(!fonts) state={...state,message:'Could not open the editor. Check site storage and reload.'}
      console.error(error)
    })
  })
  function act(type,data){
    if(!busy) record(type,data).catch(unavailable)
  }
  function edit(key,value){ act('edit',{[key]:value}) }
  async function device(type){
    if(locked || busy || (type==='print' && (!ready || !result.job))) return
    locked=true
    const job=result.job
    try {
      await record(type)
      if(type==='connect'){
        await connect(state.transport,()=>{
          if(ready && !locked) device('disconnect')
        })
        await record('connected')
      } else {
        if(type==='print') await print(job,record)
        await disconnect()
        await record(type==='print'?'idle':'disconnected')
      }
    } catch(error) {
      await disconnect()
      await record('failed',(type==='print'?'Check the tape before retrying. ':'')+error.message).catch(unavailable)
    } finally {locked=false}
  }
</script>

{#snippet dropdown(key,title,values)}
  <label>{title}
    <span class="select">
      <select aria-label={title} disabled={key==='size' && !result.sizes?.length} value={key==='size' ? result.selected ?? 'Auto' : d[key]} onchange={e=>edit(key,e.currentTarget.value)}>
        {#each values as value}
          <option value={value} disabled={key==='font' && fonts && !fonts[value]}>{value}{key==='size' && value!=='Auto'?' pt':''}</option>
        {/each}
      </select>
      <ChevronDown size={16}/>
    </span>
  </label>
{/snippet}

<header>
  <div class="shell bar">
    <div class="brand"><span class="logo"><Printer size={21}/></span>P-touch lab</div>
    <a href="?calibration" onclick={()=>act('calibration')}><Ruler/>Calibration</a>
  </div>
</header>
<main class="shell">
  <div class="bar heading">
    <h1>Label maker</h1>
    <div class="actions">
      <button title="Undo" aria-label="Undo" disabled={busy||!state.past.length} onclick={()=>act('undo')}><Undo2/></button>
      <button title="Redo" aria-label="Redo" disabled={busy||!state.future.length} onclick={()=>act('redo')}><Redo2/></button>
      <button class="outline" disabled={busy} onclick={()=>act('new')}><Plus/>New label</button>
    </div>
  </div>
  <div class="workspace">
    <fieldset disabled={busy}>
      <div class="card inputs">
        <div class="bar">
          <h2><Type/>Text</h2>
          <button class="browse" aria-haspopup="dialog" onclick={()=>act('browse',true)}>Browse fonts</button>
        </div>
        <textarea aria-label="Label text" rows="4" value={d.text} placeholder="Type your label…" oninput={e=>edit('text',e.currentTarget.value)}></textarea>
        <small>Press Enter for a new line · Up to 4 lines</small>
        <div class="row">
          {@render dropdown('font','Typeface',names)}
          {@render dropdown('size','Size',['Auto',...(result.sizes??[]).map(String)])}
        </div>
        {#if result.selected && result.selected!==d.size}
          <small>Using {result.points} pt to fit. Your {d.size} pt setting will return when it fits.</small>
        {:else if result.points && Number(result.points)<6}
          <small>Below 6 pt. Split long lines to enlarge the text.</small>
        {/if}
        <div class="row">
          <div>Alignment
            <div class="segments">
              {#each [['left',TextAlignStart],['center',TextAlignCenter],['right',TextAlignEnd]] as [align,Icon]}
                <button aria-label={'Align '+align} title={'Align '+align} aria-pressed={d.align===align} onclick={()=>edit('align',align)}><Icon/></button>
              {/each}
            </div>
          </div>
          <div>Color
            <button class="inverse" aria-pressed={d.inverse} onclick={()=>edit('inverse',!d.inverse)}><Contrast/>Inverse</button>
          </div>
        </div>
        Frame
        <div class="segments">
          {#each ['None','Box','Bubble'] as frame}
            <button aria-pressed={d.frame===frame} onclick={()=>edit('frame',frame)}>{frame}</button>
          {/each}
        </div>
      </div>
      <div class="card qr">
        <button class="bar" role="switch" aria-checked={d.qr} onclick={()=>edit('qr',!d.qr)}>
          <span class="title"><QrCode/>QR code</span><span class="switch"></span>
        </button>
        {#if d.qr}
          <label>Link or text<input value={d.content} placeholder="https://" oninput={e=>edit('content',e.currentTarget.value)}/></label>
          <small>Clear the label text for a QR code alone.</small>
          {#if d.text.trim()}
            <div class="segments">
              {#each ['left','right'] as side}
                <button aria-pressed={d.side===side} onclick={()=>edit('side',side)}>On the {side}</button>
              {/each}
            </div>
          {/if}
        {/if}
      </div>
      <small class="note">Edit history, including QR content, stays in this browser.</small>
    </fieldset>
    <div class="output">
      <div class="card">
        <div class="bar tools">
          <h2>Preview</h2>
          <div class="actions">
            <button disabled={!result.png || busy} aria-pressed={state.zoom} onclick={()=>act('zoom')}>
              {#if state.zoom}<ZoomOut/>Fit{:else}<ZoomIn/>Detail{/if}
            </button>
            {#if result.png}
              <a href={result.png} download={'label-'+d.dpi+'dpi.png'} onclick={()=>act('download')}><Download/>PNG</a>
            {/if}
          </div>
        </div>
        <div class="stage">
          {#if result.error}
            <div class="error" role="alert"><TriangleAlert/>{result.error}</div>
          {:else}
            <div class={{scroll:true,zoom:state.zoom}}>
              <div class="sample" style:width={state.zoom?result.units*4+'px':'min(100%, '+result.units*2+'px)'}>
                <div class="measure">{result.mm} mm</div>
                <div class="tape" style:aspect-ratio={result.units+' / 170'}>
                  <img src={result.png} alt="Monochrome label preview"/>
                </div>
              </div>
            </div>
          {/if}
        </div>
        <div class="bar meta">
          <span>{result.width?result.width+' × 128 dots':'No print data'}{result.points?' · '+result.points+' pt':''}</span>
          <span>Excludes extra feed</span>
        </div>
      </div>
      <div class="card hardware">
        <div class="bar">
          <h2><Printer/>Brother PT-D610BT</h2>
          <span class="badge">24 mm TZe</span>
        </div>
        <div class="bar quality">
          <span>Resolution <small>Horizontal × vertical</small></span>
          <div class="segments">
            {#each [180,360] as dpi}
              <button disabled={busy} aria-pressed={d.dpi===dpi} onclick={()=>edit('dpi',dpi)}>{dpi} × 180</button>
            {/each}
          </div>
        </div>
        <div class="bar transport">
          <span>Connection</span>
          <Connection {state} disabled={busy||ready} select={id=>act('transport',id)}/>
        </div>
        <div role="status"><i class={{ready}}></i>{state.message}</div>
        <div class="devices">
          <button class="outline" disabled={busy} onclick={()=>device(ready?'disconnect':'connect')}>{#if state.transport==='usb'}<Usb/>{:else}<Bluetooth/>{/if}{ready?'Disconnect':'Connect'}</button>
          <button class="print" disabled={!ready||!result.job} onclick={()=>device('print')}><Printer/>Print label</button>
        </div>
      </div>
    </div>
  </div>
</main>

{#if state.browsing}
  <FontGallery {fonts} design={d} close={()=>act('browse',false)} choose={font=>edit('font',font)}/>
{/if}
