const {test,expect}=require('@playwright/test');
test('real cottage loads with isolated ownership, ground projection and tree-only occlusion candidates',async({page},testInfo)=>{
 test.setTimeout(120000);const errors=[];page.on('pageerror',error=>errors.push(error.message));
 // Routed HTML skips Vite's HTML transform. Resolve the same prebundled core
 // URL used by the real module instead of introducing a second Babylon copy.
 const source=await(await page.request.get('http://127.0.0.1:5173/game/courtyard-scene.mjs')).text();
 const core=source.match(/from\s*["']([^"']*@babylonjs_core[^"']*)["']/)?.[1];expect(core).toBeTruthy();
 await page.route('**/__courtyard-scene-test.html',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,canvas{margin:0;width:100%;height:100%;display:block;overflow:hidden}</style><canvas></canvas><script type="importmap">${JSON.stringify({imports:{'@babylonjs/core':core}})}</script><script type="module">
 import {Engine,Scene,ArcRotateCamera,Vector3,HemisphericLight,Color4,MeshBuilder,StandardMaterial} from '@babylonjs/core';
 import {loadCourtyardScene} from '/game/courtyard-scene.mjs';
 const engine=new Engine(document.querySelector('canvas'),true,{preserveDrawingBuffer:true});const scene=new Scene(engine);scene.clearColor=new Color4(.8,.86,.82,1);
 const camera=new ArcRotateCamera('camera',-1.8,1.14,11,new Vector3(-2.05,2.8,-5.7),scene);new HemisphericLight('light',Vector3.Up(),scene);
 const unrelated=MeshBuilder.CreateBox('unrelated',{size:.1},scene);unrelated.position.set(50,0,50);const ownMaterial=new StandardMaterial('unrelated-material',scene);unrelated.material=ownMaterial;
 window.harness={scene,engine,unrelated,ownMaterial};
 try{const courtyard=await loadCourtyardScene(scene);harness.courtyard=courtyard;scene.render();engine.runRenderLoop(()=>scene.render());window.ready=true}catch(error){window.failure=String(error);throw error}
 </script></html>`}));
 await page.goto('http://127.0.0.1:5173/__courtyard-scene-test.html');await page.waitForFunction(()=>window.ready||window.failure,null,{timeout:90000});
 expect(await page.evaluate(()=>window.failure)).toBeUndefined();
 const report=await page.evaluate(()=>{
  const c=harness.courtyard,b=c.getBounds(),point=c.projectToGround({x:-2.6,z:-5.7},{offsetY:.1});
  let forced=0;const originals=c.meshes.map(mesh=>{const original=mesh.computeWorldMatrix;mesh.computeWorldMatrix=function(force,...args){if(force===true)forced++;return original.call(this,force,...args)};return[mesh,original]});
  for(let i=0;i<20;i++)c.groundAt(-2.6,-5.7);for(const[mesh,fn]of originals)mesh.computeWorldMatrix=fn;
  return{...c.report,bounds:{min:b.min.asArray(),max:b.max.asArray()},groundY:c.groundAt(-2.6,-5.7),outside:c.groundAt(100,100),projection:point.asArray(),forcedGroundProbeMatrices:forced,
   groundNames:c.groundMeshes.map(m=>m.name),treeNames:c.occluderRoots.map(m=>m.name),overlap:c.occluderRoots.some(m=>c.groundMeshes.includes(m)),allParented:c.meshes.every(m=>m.isDescendantOf(c.root)),
   materials:new Set(c.meshes.map(m=>m.material)).size,textured:c.meshes.filter(m=>m.material?.albedoTexture).length,attribution:c.attribution};
 });
 expect(report.meshCount).toBe(593);expect(report.groundCount).toBe(3);expect(report.treeCount).toBe(9);expect(report.obstacleCount).toBeGreaterThan(30);
 expect(report.bounds.max[1]-report.bounds.min[1]).toBeCloseTo(10,4);expect(report.bounds.min[1]).toBeCloseTo(0,4);
 expect(report.groundY).toBeGreaterThan(1.65);expect(report.groundY).toBeLessThan(1.75);expect(report.outside).toBeNull();expect(report.projection[1]).toBeCloseTo(report.groundY+.1,6);
 expect(report.forcedGroundProbeMatrices).toBe(0);expect(report.overlap).toBe(false);expect(report.allParented).toBe(true);expect(report.textured).toBeGreaterThan(500);expect(report.attribution.author).toBe('Tom Pauwaert');
 await page.screenshot({path:testInfo.outputPath('courtyard-real-load.png')});await testInfo.attach('courtyard-report',{body:JSON.stringify(report,null,2),contentType:'application/json'});
 const cleanup=await page.evaluate(()=>{const c=harness.courtyard;const meshes=c.meshes;c.dispose();c.dispose();let rejected=false;try{c.groundAt(0,0)}catch{rejected=true}return{allDisposed:meshes.every(m=>m.isDisposed()),unrelatedAlive:!harness.unrelated.isDisposed(),materialAlive:harness.scene.materials.includes(harness.ownMaterial),rejected}});
 expect(cleanup).toEqual({allDisposed:true,unrelatedAlive:true,materialAlive:true,rejected:true});expect(errors).toEqual([]);
});
