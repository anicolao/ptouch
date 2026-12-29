// The USB transport handles bulk transfers only. Model-specific commands,
// status validation and print framing belong to the printer driver.
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))

async function timed(operation) {
  let timer
  try {
    return await Promise.race([operation,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('USB transfer timed out. Check printer power and cable.')),7000)
    })])
  } finally { clearTimeout(timer) }
}

export async function openUsb({vendorId,productId,name}) {
  const usb=navigator.usb
  if(!usb) throw Error('WebUSB unavailable. Use desktop Chrome over HTTPS or localhost.')
  const matches=d=>d.vendorId===vendorId && d.productId===productId
  const granted=(await usb.getDevices()).filter(matches)
  const device=granted.length===1 ? granted[0] :
    await usb.requestDevice({filters:[{vendorId,productId}]}).catch(error=>{
      if(error.name==='NotFoundError') throw Error('No '+name+' selected. Check the USB cable and printer power.')
      throw error
    })
  if(!matches(device)) throw Error('Unexpected USB device. Choose '+name+'.')
  let claimed
  async function close(){
    if(!device.opened) return
    if(claimed!==undefined) await device.releaseInterface(claimed).catch(()=>{})
    await device.close().catch(()=>{})
  }
  try {
    await device.open()
    if(!device.configuration) await device.selectConfiguration(1)
    const ports=device.configuration.interfaces.flatMap(iface=>{
      const alt=iface.alternate
      if(alt.interfaceClass!==7) return []
      const bulk=dir=>alt.endpoints.find(e=>e.type==='bulk' && e.direction===dir)
      const input=bulk('in'),output=bulk('out')
      return input && output ? [{iface,input,output}] : []
    })
    if(ports.length!==1) throw Error('Expected one bidirectional USB printer interface.')
    const {iface,input,output}=ports[0]
    await device.claimInterface(iface.interfaceNumber).catch(()=>{
      throw Error('Cannot claim the USB printer. Close other print apps or tabs and reconnect.')
    })
    claimed=iface.interfaceNumber
    async function write(bytes) {
      const result=await timed(device.transferOut(output.endpointNumber,bytes))
      if(result.status!=='ok' || result.bytesWritten!==bytes.length)
        throw Error('Incomplete USB write. Check the printer before retrying.')
    }
    async function read(length) {
      const bytes=new Uint8Array(length)
      const deadline=Date.now()+7000
      let offset=0
      while(offset<length) {
        // The D610BT can return a successful zero-byte packet before its reply.
        await sleep(100)
        if(Date.now()>=deadline) throw Error('No USB status reply. Check the printer.')
        const {status,data}=await timed(device.transferIn(input.endpointNumber,length))
        if(status!=='ok' || !data || data.byteLength>length-offset) throw Error('Invalid USB status transfer.')
        bytes.set(new Uint8Array(data.buffer,data.byteOffset,data.byteLength),offset)
        offset+=data.byteLength
      }
      return bytes
    }
    return {write,read,close,device}
  } catch(error) {
    await close()
    throw error
  }
}
