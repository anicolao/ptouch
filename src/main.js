import { mount } from 'svelte'
import '@fontsource-variable/inter/index.css'
import '@fontsource/ibm-plex-mono/500.css'

const calibration = new URLSearchParams(location.search).has('calibration')
const { default: App } = await (calibration ? import('./App.svelte') : import('./Editor.svelte'))
mount(App, {target: document.querySelector('#app')})
