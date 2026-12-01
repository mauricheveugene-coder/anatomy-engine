// M39: explicit anatomical landmark registration. Source weights are preserved; never guess a nearest bone.
const AnatomyMuscleRetargetM39=(function createRetarget(){
  const finite3=v=>v!=null&&v.length===3&&Array.from(v).every(Number.isFinite);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]), add=(a,b)=>a.map((v,i)=>v+b[i]), mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const n=Math.hypot(...a);if(!(n>1e-8))throw Error("Degenerate anatomical landmarks");return mul(a,1/n)};
  function frame(points){
    if(!Array.isArray(points)||points.length!==3||!points.every(finite3))throw Error("Three explicit anatomical landmarks required");
    const [o,end,plane]=points.map(v=>Array.from(v));
    const axis=sub(end,o),length=Math.hypot(...axis),x=unit(axis),y=unit(sub(sub(plane,o),mul(x,dot(sub(plane,o),x)))),z=unit(cross(x,y));
    return {o,axes:[x,y,z],length};
  }
  function bind(source,target){
    const s=frame(source),t=frame(target);
    const scale=t.length/s.length;
    if(!(scale>0&&Number.isFinite(scale)))throw Error("Invalid segment scale");
    return {s,t,scale};
  }
  function mapPoint(binding,p){
    if(!finite3(p))throw Error("Invalid source vertex");
    const d=sub(Array.from(p),binding.s.o);
    return binding.t.axes.reduce((v,axis,i)=>add(v,mul(axis,dot(d,binding.s.axes[i])*binding.scale)),binding.t.o.slice());
  }
  function prepare(mesh,bindings){
    const {positions,indices,weights}=mesh;
    if(!positions||positions.length%3||!indices||indices.length%3||!weights||weights.length!==positions.length/3)throw Error("Invalid mesh shape");
    const n=positions.length/3;
    if(n<3||indices.length<3||Array.from(indices).some(i=>!Number.isInteger(i)||i<0||i>=n))throw Error("Invalid triangle indices");
    const used=new Set(),influences=[],rest=new Float64Array(positions.length);
    for(let i=0;i<n;i++){
      const p=Array.from(positions.slice(i*3,i*3+3)),ws=weights[i];
      if(!finite3(p)||!Array.isArray(ws)||!ws.length||ws.length>8)throw Error("Invalid vertex or weights "+i);
      let total=0;const items=[];
      for(const w of ws){
        if(!w||!Number.isFinite(w.weight)||w.weight<0)throw Error("Invalid skin weight "+i);
        if(w.weight===0)continue;
        const b=bindings.get(w.joint);
        if(!b||!Number.isInteger(b.bone)||b.bone<0)throw Error("Unmapped weighted joint "+w.joint);
        const q=mapPoint(b.binding,p);
        items.push({bone:b.bone,weight:w.weight,p:q});total+=w.weight;used.add(b.bone);
      }
      if(Math.abs(total-1)>.02||total<=0)throw Error("Invalid weight sum "+i);
      for(const item of items){item.weight/=total;for(let k=0;k<3;k++)rest[i*3+k]+=item.p[k]*item.weight;}
      influences.push(items);
    }
    return {name:mesh.name,rest,indices:Uint32Array.from(indices),influences,bones:[...used]};
  }
  function attach(prepared,anchor){
    const frames=new Map();
    for(const bone of prepared.bones){
      const f=[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(p=>anchor(bone,p));
      frames.set(bone,f);
    }
    return {prepared,frames};
  }
  function pose(rig){
    const {prepared,frames}=rig,matrices=new Map();
    for(const [bone,f] of frames){
      if(f.some(a=>!finite3(a.now)))throw Error("Invalid target bone pose "+bone);
      matrices.set(bone,{o:f[0].now,axes:f.slice(1).map(a=>sub(a.now,f[0].now))});
    }
    const p=new Float64Array(prepared.rest.length);
    for(let i=0;i<prepared.influences.length;i++)for(const w of prepared.influences[i]){
      const m=matrices.get(w.bone),q=m.axes.reduce((v,axis,j)=>add(v,mul(axis,w.p[j])),Array.from(m.o));
      for(let j=0;j<3;j++)p[i*3+j]+=w.weight*q[j];
    }
    return p;
  }
  function edgeAudit(rest,posed,indices){
    if(rest.length!==posed.length||Array.from(posed).some(x=>!Number.isFinite(x)))throw Error("Nonfinite pose");
    const seen=new Set(),ratios=[];let degenerate=0;
    const point=(a,i)=>Array.from(a.slice(i*3,i*3+3));
    for(let i=0;i<indices.length;i+=3){
      const tri=Array.from(indices.slice(i,i+3)),q=tri.map(i=>point(posed,i));
      if(Math.hypot(...cross(sub(q[1],q[0]),sub(q[2],q[0])))<1e-8)degenerate++;
      for(let j=0;j<3;j++){
        const a=tri[j],b=tri[(j+1)%3],key=Math.min(a,b)+":"+Math.max(a,b);
        if(seen.has(key))continue;seen.add(key);
        const l=Math.hypot(...sub(point(rest,a),point(rest,b)));
        if(l<1e-5)continue;
        ratios.push(Math.hypot(...sub(point(posed,a),point(posed,b)))/l);
      }
    }
    ratios.sort((a,b)=>a-b);
    return {edges:ratios.length,min:ratios[0]??null,max:ratios.at(-1)??null,p95:ratios[Math.floor((ratios.length-1)*.95)]??null,degenerate};
  }
  return Object.freeze({frame,bind,mapPoint,prepare,attach,pose,edgeAudit});
})();
if(typeof module!=='undefined')module.exports=AnatomyMuscleRetargetM39;
