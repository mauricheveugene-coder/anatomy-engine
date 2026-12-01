// C18.11 experimental pose-specific clearance trial. Parameter is the synthetic
// test coordinate, NOT a measured rib angle or a production breathing controller.
function costalClearanceTrial(node,p,volume,coordinate){
 const spec={"COSTAL-left-8":[15,6,1],"COSTAL-left-9":[22,7,-.6]}[node.mesh.id];
 const f=Math.max(0,Math.min(1,(-coordinate-7.5)/2.5));
 if(!spec||!f)return volume(node,p);
 const q=p.slice(),[center,width,dx]=spec;
 for(let r=1;r<32;r++){let t=(r-center)/width,w=Math.abs(t)<1?Math.cos(t*Math.PI/2)**2:0;for(let j=0;j<28;j++)q[(r*28+j)*3]+=f*w*dx;}
 return volume(node,q);
}
if(typeof module!=='undefined')module.exports=costalClearanceTrial;
