import { project } from './events.js'

const defaults = Object.freeze({
  text:'Studio supplies', font:'Bold', size:'Auto', align:'center',
  frame:'Bubble', inverse:false, qr:false, content:'', side:'right', dpi:360
})
export const seed = {
  transport:'bluetooth', browsing:false, design:defaults, past:[], future:[], zoom:false, phase:'loading', message:'Opening local history…'
}

export function reduce(state,event) {
  const {design,past,future}=state
  switch(event.type) {
    case 'opened': return {...project(state,event),browsing:false}
    case 'browse': return {...state,browsing:event.data}
    case 'edit':
    case 'new': {
      const next=event.type==='new' ? {...defaults,text:'',frame:'None'} : {...design,...event.data}
      return {...state,browsing:false,design:next,past:[...past.slice(-99),design],future:[]}
    }
    case 'undo': return past.length ? {...state,design:past.at(-1),past:past.slice(0,-1),future:[...future,design]} : state
    case 'redo': return future.length ? {...state,design:future.at(-1),future:future.slice(0,-1),past:[...past,design]} : state
    case 'zoom': return {...state,zoom:!state.zoom}
    case 'calibration': return state
    default: return project(state,event)
  }
}
