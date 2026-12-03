/** Session-scoped cue definitions; native browser Audio remains the player.
 * No timers, autoplay, copied sound bank or health/storage side effects. */
import {normalizeAudioCueData} from './ported/data/audio/audio-cue-data.mjs';
const fail=code=>{const error=new Error(code);error.code=code;throw error;};
export function createAudioCueBank(){
 const cues=new Map();
 return Object.freeze({
  register(input){const data=normalizeAudioCueData(input);if(typeof data.Id!=='string'||!data.Id.trim())fail('AUDIO_CUE_ID_REQUIRED');cues.set(data.Id,data);return structuredClone(data);},
  dataForId(id){return cues.has(id)?structuredClone(cues.get(id)):null;},
  prepare(audio,id,{rng=Math.random,volumeForCategory=()=>1,applyReverb}={}){
   const data=cues.get(id);if(!data)fail('AUDIO_CUE_NOT_REGISTERED');
   if(!data.FilePaths?.length||data.FilePaths.some(path=>typeof path!=='string'||!path))fail('AUDIO_CUE_FILES_REQUIRED');
   if(data.UseReverb&&typeof applyReverb!=='function')fail('AUDIO_REVERB_PROVIDER_REQUIRED');
   const random=rng();if(!Number.isFinite(random)||random<0||random>=1)fail('AUDIO_RANDOM_INVALID');
   const path=data.FilePaths[Math.floor(random*data.FilePaths.length)],category=data.Category||'Default',volume=volumeForCategory(category);
   if(!Number.isFinite(volume)||volume<0||volume>1)fail('AUDIO_VOLUME_INVALID');
   if(data.StreamedVorbis&&!/\.ogg(?:[?#]|$)/i.test(path))fail('AUDIO_STREAMED_VORBIS_REQUIRED');
   audio.src=path;audio.loop=data.Looped;audio.preload=data.StreamedVorbis?'metadata':'auto';audio.volume=volume;
   if(data.UseReverb)applyReverb(audio);
   return{cueId:id,path,category,looped:data.Looped,streamed:data.StreamedVorbis};
  }
 });
}
