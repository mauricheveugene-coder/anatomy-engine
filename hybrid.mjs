import load from './mujoco.js';
export async function createHybrid(){
 const mj=await load();
 const model=mj.MjModel.from_xml_string(`<mujoco><compiler angle="degree"/><option timestep="0.002" gravity="0 0 0" integrator="implicitfast"/><worldbody><body><joint name="shoulder" type="hinge" axis="0 1 0" damping="2"/><geom type="capsule" fromto="0 0 0 0 0 -.28" size=".025" mass="2"/></body></worldbody><actuator><position joint="shoulder" kp="180" kv="8"/></actuator></mujoco>`);
 const data=new mj.MjData(model), rad=Math.PI/180;
 return {step(old,target,lo,hi){data.qpos[0]=old*rad;data.qvel[0]=0;data.ctrl[0]=target*rad;mj.mj_forward(model,data);for(let i=0;i<16;i++)mj.mj_step(model,data);const x=data.qpos[0]/rad;if(!Number.isFinite(x))throw Error('MuJoCo nonfinite');return Math.max(lo,Math.min(hi,Math.min(Math.max(old,target),Math.max(Math.min(old,target),x))));},dispose(){data.delete();model.delete();}};
}
if(typeof document!=='undefined'){
 const status=document.getElementById('hybridStatus');
 createHybrid().then(b=>{window.anatomyHybrid=b;status.textContent='MuJoCo 4.0.1 · плечи активны';}).catch(e=>{status.textContent='MuJoCo недоступен · обычное управление';console.error(e);});
}
