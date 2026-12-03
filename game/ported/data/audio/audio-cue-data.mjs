import {shape} from '../machines/schema-helpers.mjs';
export const AUDIO_CUE_DEFAULTS=Object.freeze({Id:null,FilePaths:null,Category:null,StreamedVorbis:false,Looped:false,UseReverb:false,CustomFields:null});
export function normalizeAudioCueData(input={}){return shape(input,AUDIO_CUE_DEFAULTS,{Id:'string',FilePaths:'strings',Category:'string',StreamedVorbis:'bool',Looped:'bool',UseReverb:'bool',CustomFields:'map'});}
