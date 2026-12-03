import purrUrl from '../assets/third-party/kerzoven-cat-audio/purr.wav';
import {createAudioCueBank} from './audio-cue-data-host.mjs';
const audioCues=createAudioCueBank();
audioCues.register({Id:'CoupleFit.Purr',FilePaths:[purrUrl],Category:'Sound'});

export function createPetSound() {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'pet-room-photo-button';
  button.textContent = '听团团打呼噜';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');

  let audio;
  let active = false;
  let attempt = 0;

  function stop() {
    attempt++;
    active = false;
    if (audio) {
      audio.pause();
      if (audio.currentTime > 0) audio.currentTime = 0;
    }
    button.textContent = '听团团打呼噜';
  }

  function onEnded() {
    if (audio.ended) stop();
  }

  button.onclick = async () => {
    status.textContent = '';
    if (active) {
      stop();
      return;
    }
    if (document.hidden) return;

    const current = ++attempt;
    active = true;
    button.textContent = '停止呼噜声';
    try {
      if (!audio) {
        audio = new Audio();
        audio.addEventListener('ended', onEnded);
      }
      audioCues.prepare(audio,'CoupleFit.Purr');
      // Invoke play before awaiting anything so the tap supplies user activation.
      await audio.play();
      if (current !== attempt && !active) audio.pause();
    } catch {
      if (current !== attempt) return;
      stop();
      status.textContent = '呼噜声暂时无法播放。';
    }
  };

  function onVisibility() {
    if (document.hidden) stop();
  }
  document.addEventListener('visibilitychange', onVisibility);

  return Object.freeze({
    button,
    status,
    close() {
      document.removeEventListener('visibilitychange', onVisibility);
      button.onclick = null;
      audio?.removeEventListener('ended', onEnded);
      stop();
    },
  });
}
