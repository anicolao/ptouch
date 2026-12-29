<script>
  import {Bluetooth,Usb} from '@lucide/svelte'
  let {state,disabled,select}=$props()
</script>

<div class="connection" role="group" aria-label="Connection">
  {#each [['bluetooth','Bluetooth',Bluetooth],['usb','USB',Usb]] as [id,title,Icon]}
    <button {disabled} aria-pressed={state.transport===id} onclick={()=>select(id)}>
      <Icon size={16}/>{title}
    </button>
  {/each}
</div>

<style>
  .connection{display:inline-flex;gap:3px;padding:3px;border-radius:10px;background:#eff3f0}
  button{display:flex;align-items:center;justify-content:center;gap:6px;flex:1;font-size:13px;font-weight:600;padding:8px 12px;border-radius:8px;background:transparent;color:#52615a}
  button[aria-pressed=true]{background:white;box-shadow:0 1px 4px #112f2326;color:#202b29}
  button:disabled{opacity:1;cursor:default}
  button:disabled[aria-pressed=false]{opacity:.55}
</style>
