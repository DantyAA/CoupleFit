const {test}=require('node:test');const assert=require('node:assert/strict');
const modules=Promise.all([import('@babylonjs/core'),import('../game/foreground-occlusion.mjs')]);
async function setup(options={}){
 const [B,{createForegroundOcclusion}]=await modules;
 const engine=new B.NullEngine(),scene=new B.Scene(engine),camera=new B.FreeCamera('camera',new B.Vector3(0,1,-6),scene);camera.setTarget(new B.Vector3(0,1,0));
 const actor=new B.TransformNode('human',scene),pet=new B.TransformNode('pet',scene),environment=new B.TransformNode('garden',scene);
 const box=(name,z,parent=environment)=>{const m=B.MeshBuilder.CreateBox(name,{size:1},scene);m.position.set(0,1,z);m.parent=parent;m.computeWorldMatrix(true);return m;};
 const front=box('tree',-3),behind=box('behind-subject',2),human=box('human-mesh',-1,actor),cat=box('cat-mesh',-2,pet);
 let targets=[{root:actor,point:new B.Vector3(0,1,0)}],roots=[environment,actor,pet],protectedRoots=[actor,pet];
 const controller=createForegroundOcclusion({scene,camera,getTargets:()=>targets,getOccluderRoots:()=>roots,getProtectedRoots:()=>protectedRoots,autoUpdate:false,probeRadius:0,...options});
 return{B,engine,scene,camera,actor,pet,environment,front,behind,human,cat,box,controller,setTargets:v=>targets=v,setRoots:v=>roots=v,setProtected:v=>protectedRoots=v,close(){controller.dispose();scene.dispose();engine.dispose()}};
}
test('real ray intersections fade only foreground environment, preserve shared materials and restore exact alpha',async()=>{
 const x=await setup();try{
 const material=new x.B.StandardMaterial('shared',x.scene);material.alpha=.7;x.front.material=x.human.material=material;x.front.visibility=.6;
 assert.equal(x.controller.update(90),1);assert.ok(Math.abs(x.front.visibility-.354)<1e-6);
 x.controller.update(90);assert.ok(Math.abs(x.front.visibility-.108)<1e-6);
 assert.equal(material.alpha,.7);assert.equal(x.human.visibility,1);assert.equal(x.cat.visibility,1);assert.equal(x.behind.visibility,1);
 assert.equal(x.front.isVisible,true);assert.equal(x.front.isEnabled(),true);
 x.setTargets([]);x.controller.update(130);assert.ok(x.front.visibility>.108&&x.front.visibility<.6);x.controller.update(130);assert.equal(x.front.visibility,.6);assert.equal(x.controller.getState().meshes.length,0);
 }finally{x.close()}
});
test('originally hidden/disabled meshes, ground, rigged objects and protected descendants never fade',async()=>{
 const x=await setup();try{
 x.front.isVisible=false;const disabled=x.box('disabled',-3);disabled.setEnabled(false);
 const ground=x.box('ground',-3);ground.metadata={ground:true};const rig=x.box('rig',-3);rig.skeleton=new x.B.Skeleton('rig','rig',x.scene);
 const transparent=x.box('invisible',-3);transparent.visibility=0;
 assert.equal(x.controller.update(200),0);assert.equal(x.front.isVisible,false);assert.equal(disabled.isEnabled(),false);assert.equal(ground.visibility,1);assert.equal(rig.visibility,1);assert.equal(transparent.visibility,0);
 }finally{x.close()}
});
test('camera/target changes release occluders and dispose restores mid-transition without changing flags',async()=>{
 const x=await setup();try{
 x.front.visibility=.45;x.controller.update(50);assert.ok(x.front.visibility<.45);
 x.camera.position.x=10;x.controller.update(500);assert.equal(x.front.visibility,.45);
 x.camera.position.x=0;x.controller.update(50);x.front.isVisible=false;x.controller.dispose();assert.equal(x.front.visibility,.45);assert.equal(x.front.isVisible,false);
 x.controller.dispose();assert.equal(x.controller.update(500),0);assert.equal(x.controller.getState().disposed,true);
 }finally{x.close()}
});
test('new protected roots are released immediately, removed scenery restores and disposed meshes are safe',async()=>{
 const x=await setup();try{
 x.controller.update(180);assert.equal(x.front.visibility,.18);x.setProtected([x.actor,x.pet,x.environment]);x.controller.update(0);assert.equal(x.front.visibility,1);
 x.setProtected([x.actor,x.pet]);x.controller.update(180);x.setRoots([]);x.controller.update(260);assert.equal(x.front.visibility,1);
 x.setRoots([x.environment]);x.controller.update(100);x.front.dispose();assert.doesNotThrow(()=>x.controller.update(100));
 assert.throws(()=>x.controller.update(NaN),RangeError);assert.throws(()=>x.controller.update(-1),RangeError);
 }finally{x.close()}
});
test('scene disposal removes automatic observer and restores faded meshes',async()=>{
 const x=await setup({autoUpdate:true});const count=x.scene.onBeforeRenderObservable.observers.length;
 x.controller.update(100);assert.ok(x.front.visibility<1);x.controller.dispose();assert.equal(x.front.visibility,1);await new Promise(resolve=>setTimeout(resolve,0));assert.equal(x.scene.onBeforeRenderObservable.observers.length,count-1);
 x.close();const y=await setup();y.controller.update(90);y.scene.onDisposeObservable.notifyObservers(y.scene);assert.equal(y.front.visibility,1);assert.equal(y.controller.getState().disposed,true);y.close();
});
test('zero-alpha occluders stay faded while blocked and peripheral probes cover the subject silhouette',async()=>{
 const x=await setup({fadeTo:0});try{x.controller.update(180);assert.equal(x.front.visibility,0);x.controller.update(180);assert.equal(x.front.visibility,0);x.setTargets([]);x.controller.update(260);assert.equal(x.front.visibility,1)}finally{x.close()}
 const y=await setup({probeRadius:.5});try{y.front.scaling.x=.2;y.front.position.x=.25;y.front.computeWorldMatrix(true);assert.equal(y.controller.update(180),1);assert.equal(y.front.visibility,.18)}finally{y.close()}
});
