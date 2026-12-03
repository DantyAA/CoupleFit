import {createIndoorPetMotion} from './pet-indoor-motion.mjs';

const textureKey = 'cat-blink';
const blinkKey = 'cat-idle-blink';
const firstBlinkDelay = 2500;
const blinkInterval = 4500;

/** Present the indoor follower on a scene's existing canvas. The host supplies
 * geometry and frame times and calls pause/close on its own transitions.
 * The shared cat texture and blink animation are registered by the farm. */
export function createPhaserIndoorPet({scene, ...motionOptions} = {}) {
  if (typeof scene?.add?.sprite !== 'function' || typeof scene?.textures?.exists !== 'function')
    throw new TypeError('Indoor pet requires a Phaser scene');
  const motion = createIndoorPetMotion(motionOptions);
  let sprite, nextBlink = null, closed = false;

  function resetBlink() {
    nextBlink = null;
    if (!sprite?.active) return;
    if (sprite.anims.isPlaying) sprite.anims.stop();
    if (String(sprite.frame.name) !== '0') sprite.setFrame(0);
  }

  function hide() {
    resetBlink();
    if (sprite?.active && sprite.visible) sprite.setVisible(false);
  }

  function pause() {
    if (closed) return;
    motion.pause();
    hide();
  }

  function setGeometry(options) {
    if (closed) return;
    motion.setGeometry(options);
    hide();
  }

  function update({owner, time, delta, visiting = true, reducedMotion = false} = {}) {
    if (closed) return null;
    if (!visiting || (!sprite && !scene.textures.exists(textureKey))) {
      pause();
      return null;
    }
    const frame = motion.step({owner, time, delta});
    if (!frame) {
      hide();
      return null;
    }
    sprite ??= scene.add.sprite(0, 0, textureKey, 0).setOrigin(.5, 1).setDisplaySize(48, 64);
    if (!sprite.active) {
      pause();
      return null;
    }
    const {x, y} = frame.position;
    sprite.setPosition(x, y).setDepth(y).setFlipX(frame.facingLeft).setVisible(true);

    if (frame.moving || reducedMotion) resetBlink();
    else {
      nextBlink ??= time + firstBlinkDelay;
      if (time >= nextBlink) {
        if (!sprite.anims.isPlaying && scene.anims?.exists?.(blinkKey)) sprite.play(blinkKey);
        nextBlink = time + blinkInterval;
      }
    }
    return frame;
  }

  function close() {
    if (closed) return;
    pause();
    closed = true;
    motion.close();
    sprite?.destroy();
    sprite = null;
  }

  return Object.freeze({setGeometry, update, pause, close});
}
