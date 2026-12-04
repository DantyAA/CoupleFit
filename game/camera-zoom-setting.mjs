/** Device presentation preference only. Never reads or writes gameplay/health keys. */
export const CAMERA_ZOOM_KEY='couplefit-camera-zoom-v1';
export const FARM_ZOOM=Object.freeze({min:.45,max:1.5,default:.8});
export const zoomToSlider=zoom=>Math.round((zoom-FARM_ZOOM.min)/(FARM_ZOOM.max-FARM_ZOOM.min)*100);
export const sliderToZoom=value=>Math.round((FARM_ZOOM.min+(FARM_ZOOM.max-FARM_ZOOM.min)*value/100)*10000)/10000;
export function createCameraZoomSetting(storage){
 function read(){try{const value=JSON.parse(storage.getItem(CAMERA_ZOOM_KEY));if(value?.schemaVersion===1&&Number.isFinite(value.zoom)&&value.zoom>=FARM_ZOOM.min&&value.zoom<=FARM_ZOOM.max)return value.zoom;}catch{}return FARM_ZOOM.default;}
 function write(zoom){if(!Number.isFinite(zoom)||zoom<FARM_ZOOM.min||zoom>FARM_ZOOM.max)throw Error('CAMERA_ZOOM_OUT_OF_RANGE');storage.setItem(CAMERA_ZOOM_KEY,JSON.stringify({schemaVersion:1,zoom}));return zoom;}
 return Object.freeze({read,write});
}
