<script>
  import {onMount} from 'svelte'
  import {Check,X} from '@lucide/svelte'
  import {names,specimen} from './fonts.js'
  let {fonts,design,close,choose}=$props()
  const samples=$derived(names.map(name=>({
    name,active:design.font===name,sample:specimen(fonts[name],design.text)
  })))
  let dialog
  onMount(()=>{
    dialog.showModal()
    return ()=>dialog.close()
  })
</script>

<dialog bind:this={dialog} aria-labelledby="gallery-title" oncancel={close}>
  <div class="bar">
    <h2 id="gallery-title">Choose a typeface</h2>
    <button aria-label="Close fonts" onclick={close}><X/></button>
  </div>
  <div class="faces">
    {#each samples as {name,active,sample}}
      <button aria-pressed={active} aria-label={name} disabled={!!sample.error}
        onclick={()=>active?close():choose(name)}>
        <span>{name}{#if active}<Check/>{/if}</span>
        {#if sample.error}
          <small>{sample.error}</small>
        {:else}
          <svg aria-hidden="true" viewBox={sample.viewBox}><path d={sample.path}/></svg>
        {/if}
      </button>
    {/each}
  </div>
</dialog>

<style>
  dialog{width:min(940px,94vw);max-height:90dvh;padding:0;background:#fafbf9;color:var(--ink);border:0;border-radius:18px;box-shadow:0 15px 70px #18241e30}
  dialog::backdrop{background:#15231f70}
  .bar{position:sticky;top:0;background:#fafbf9;padding:16px 20px 12px 24px;z-index:1}
  .faces{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;padding:6px 24px 24px}
  .faces button{display:grid;grid-template-rows:20px 58px;grid-template-columns:100%;border:1px solid var(--line);padding:10px 14px 16px;background:white;border-radius:12px}
  .faces button[aria-pressed=true]{border-color:var(--orange);box-shadow:inset 0 0 0 1px var(--orange);background:#fff5ef}
  .faces span{display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--muted)}
  .faces button[aria-pressed=true] span{color:var(--orange)}
  .faces button>svg{width:100%;height:44px;fill:var(--ink)}
  @media(max-width:820px){.faces{grid-template-columns:repeat(3,minmax(0,1fr))}}
  @media(max-width:610px){.faces{grid-template-columns:repeat(2,minmax(0,1fr));padding:4px 12px 12px;gap:8px}.faces button{padding:8px}.faces span{font-size:11px}}
</style>
