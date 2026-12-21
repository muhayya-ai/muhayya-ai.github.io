export type QualityWarning = 'dark' | 'bright' | 'low-detail'
export type PhotoQuality = { width: number; height: number; warnings: QualityWarning[] }

/** Downsampled advisory checks; not an AI quality classifier, and never affect compliance. */
export function inspectPhoto(bitmap: ImageBitmap): PhotoQuality {
  const {width,height}=bitmap
  const result:PhotoQuality={width,height,warnings:[]}
  try {
    const scale=Math.min(1,160/Math.max(width,height))
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(3,Math.round(width*scale));canvas.height=Math.max(3,Math.round(height*scale))
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    if(!ctx)return result
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data
    const n=canvas.width*canvas.height, gray=new Float32Array(n)
    let dark=0,bright=0,mean=0,m2=0,count=0
    for(let i=0;i<n;i++){
      const v=.2126*pixels[i*4]+.7152*pixels[i*4+1]+.0722*pixels[i*4+2]
      gray[i]=v;if(v<35)dark++;if(v>235)bright++
    }
    for(let y=1;y<canvas.height-1;y++)for(let x=1;x<canvas.width-1;x++){
      const i=y*canvas.width+x,v=4*gray[i]-gray[i-1]-gray[i+1]-gray[i-canvas.width]-gray[i+canvas.width]
      count++;const d=v-mean;mean+=d/count;m2+=d*(v-mean)
    }
    if(dark/n>.7)result.warnings.push('dark')
    if(bright/n>.7)result.warnings.push('bright')
    if(count&&m2/count<35)result.warnings.push('low-detail')
  }catch{/* Browser may restrict pixel access. Basic validation still works. */}
  return result
}
