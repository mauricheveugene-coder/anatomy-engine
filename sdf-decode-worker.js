// MP28: decode validated SDF payloads off the UI thread, transfer ownership back.
function decodeSdfPayload(data,length){if(data.replace(/\s/g,'').length>4*Math.ceil(length/3))throw Error('SDF size');const binary=atob(data);if(binary.length!==length)throw Error('SDF size');const packed=new Uint8Array(length);for(let i=0;i<length;i++)packed[i]=binary.charCodeAt(i);return packed.buffer;}
// MP50b: parse and validate an entire region in the worker, then transfer decoded buffers.
function decodeSdfRegion(payload,ids,defaultStep,defaultQuant,limit){
 if(!(payload instanceof ArrayBuffer)||!Array.isArray(ids)||!Number.isSafeInteger(limit)||limit<0)throw Error('SDF region request');
 const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(payload));if(!Array.isArray(raw)||raw.length!==ids.length)throw Error('SDF region count');
 let size=0;
 const metadata=raw.map((row,i)=>{
  if(!Array.isArray(row))throw Error('SDF metadata');
  const [id,o,n,data,step=defaultStep,quant=defaultQuant]=row;
  if(!Number.isFinite(step)||step<=0||!Number.isFinite(quant)||quant<=0||id!==ids[i]||!Array.isArray(o)||o.length!==3||!o.every(Number.isFinite)||!Array.isArray(n)||n.length!==3||!n.every(x=>Number.isSafeInteger(x)&&x>1)||typeof data!=='string')throw Error('SDF metadata');
  const length=n.reduce((a,b)=>a*b,1)*2;if(!Number.isSafeInteger(length)||length>limit-size)throw Error('Region exceeds memory budget');size+=length;return {id,o,n,step,quant,length,data};
 });
 const buffers=metadata.map(q=>decodeSdfPayload(q.data,q.length));
 return {metadata:metadata.map(({data,...q})=>q),buffers};
}

if(typeof self!=='undefined'&&typeof self.postMessage==='function')self.onmessage=({data:m})=>{try{if(m.kind==='region'){const out=decodeSdfRegion(m.payload,m.ids,m.defaultStep,m.defaultQuant,m.limit);self.postMessage({id:m.id,...out},out.buffers);return;}if(!Array.isArray(m.items)||!Number.isSafeInteger(m.limit)||m.limit<0)throw Error('SDF request');let size=0;const buffers=m.items.map(q=>{if(typeof q.data!=='string'||!Number.isSafeInteger(q.length)||q.length<0||q.length%2||q.length>m.limit-size)throw Error('SDF size');size+=q.length;return decodeSdfPayload(q.data,q.length);});self.postMessage({id:m.id,buffers},buffers);}catch(e){self.postMessage({id:m.id,error:String(e.message||e)});}};
