const {test}=require('node:test');const assert=require('node:assert/strict');
test('camera preference is isolated and rejects corrupt or out-of-range writes',async()=>{
 const {createCameraZoomSetting,CAMERA_ZOOM_KEY,FARM_ZOOM}=await import('../game/camera-zoom-setting.mjs');
 const values=new Map([['health','private-sentinel'],['farm','unchanged']]);let fail=false;
 const store=createCameraZoomSetting({getItem:k=>values.get(k)??null,setItem(k,v){if(fail)throw Error('unavailable');values.set(k,v)}});
 assert.equal(store.read(),FARM_ZOOM.default);store.write(1.5);assert.equal(store.read(),1.5);
 const raw=values.get(CAMERA_ZOOM_KEY);for(const n of [NaN,Infinity,0,1.6])assert.throws(()=>store.write(n));assert.equal(values.get(CAMERA_ZOOM_KEY),raw);
 fail=true;assert.throws(()=>store.write(.8));assert.equal(store.read(),1.5);fail=false;
 for(const raw of ['bad','null','{"schemaVersion":2,"zoom":1}','{"schemaVersion":1,"zoom":9}']){values.set(CAMERA_ZOOM_KEY,raw);assert.equal(store.read(),.8);assert.equal(values.get(CAMERA_ZOOM_KEY),raw);}
 assert.equal(values.get('health'),'private-sentinel');assert.equal(values.get('farm'),'unchanged');
});
