import { openDB } from 'idb'

export const initial = Object.freeze({transport:'bluetooth', sample:'ruler', view:'fit', dpi:360, readings:{}, phase:'loading', message:'Opening local history…', value:'', measured:null})

export function project(state, {type, data}) {
  const update = (phase,message) => ({...state,phase,message})
  switch(type) {
    case 'unavailable': return update('unavailable','Local history unavailable. Enable site storage and reload.')
    case 'opened': return {...update('offline','Printer disconnected'),probe:null}
    case 'transport': return {...update('offline','Printer disconnected'),transport:data}
    case 'probe': return {...state,phase:'busy',probe:'Reading QL-700 status…'}
    case 'probed': return {...state,phase:'offline',probe:'QL-700 · '+data.width+' mm wide'+(data.length?' × '+data.length+' mm long':'')+' · USB disconnected'}
    case 'probeFailed': return {...state,phase:'offline',probe:data}
    case 'connect': return update('busy',state.transport==='usb'?'Connecting over USB…':'Connecting over Bluetooth…')
    case 'connected': return update('ready','Ready · 24 mm laminated tape')
    case 'disconnect': return update('busy','Disconnecting…')
    case 'disconnected': return update('offline','Printer disconnected')
    case 'print': return update('busy','Checking tape…')
    case 'sending': return update('busy','Sending one label…')
    case 'sent': return update('busy','Sent · Waiting for printer…')
    case 'idle': return update('offline','Printer idle · Check the printed label')
    case 'failed': return update('offline',data)
    case 'sample': return {...state,sample:data,view:'fit'}
    case 'view': return {...state,view:data}
    case 'download': return state
    case 'dpi': {
      const readings = {...state.readings,[state.dpi]:{value:state.value,measured:state.measured}}
      return {...state,dpi:data,readings,...(readings[data] ?? {value:'',measured:null})}
    }
    case 'input': return {...state,value:data}
    case 'measure': return {...state,measured:data}
    default: throw Error('Unknown event: '+type)
  }
}

// Only projections run on replay. Transport handles live outside the log.
export async function historyStore(render, {name='ptouch-ruler',reduce=project,seed=initial,immediate=false}={}) {
  const db = await openDB(name+':'+location.pathname,1,{
    upgrade(db) { db.createObjectStore('events',{autoIncrement:true}) }
  })
  let state = (await db.getAll('events')).reduce(reduce,seed)
  let queue = Promise.resolve()
  return function record(type,data=null) {
    const event = Object.freeze({type,data,time:Date.now()})
    // IndexedDB serializes read/write transactions on the same store.
    // Start this write immediately, even when the user is typing quickly.
    const saved = db.add('events', event)
    const apply = () => {
      state = reduce(state,event)
      render(state)
    }
    if(immediate) apply()
    queue = Promise.all([queue,saved]).then(() => {
      if(!immediate) apply()
    })
    return queue
  }
}
