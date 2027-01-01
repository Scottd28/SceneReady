// Reverb emits 24 kHz mono float PCM. Expo Audio accepts a local PCM16 WAV.
export function wave(chunks:Float32Array[],rate=24000){
  const length=chunks.reduce((sum,chunk)=>sum+chunk.length*2,0);
  const bytes=new Uint8Array(44+length);
  const view=new DataView(bytes.buffer);
  function tag(offset:number,text:string){
    for(let i=0;i<text.length;i++)bytes[offset+i]=text.charCodeAt(i);
  }
  tag(0,'RIFF');view.setUint32(4,36+length,true);tag(8,'WAVEfmt ');
  view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
  view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);view.setUint16(32,2,true);
  view.setUint16(34,16,true);tag(36,'data');view.setUint32(40,length,true);
  let i=44;
  for(const chunk of chunks)for(const sample of chunk){
    view.setInt16(i,Math.round(Math.max(-1,Math.min(1,sample))*32767),true);
    i+=2;
  }
  return bytes;
}
