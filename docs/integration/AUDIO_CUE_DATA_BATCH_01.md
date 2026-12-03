# AudioCueData: real purr audio consumer

2026-12-04. Read the complete user-provided source. It is a decompiled input, not an open-source license grant.
StardewValley.GameData/StardewValley.GameData/AudioCueData.cs
SHA256: 80b42b367ed8acf909ce3084ce6b3bd3b2db4f0edef90f17903647fc5654005e

All seven fields retain source defaults: Id/FilePaths/Category/CustomFields=null, StreamedVorbis/Looped/UseReverb=false. Existing shape helpers validate them.

Reuse native browser Audio and the existing click-to-play lifecycle. The session cue bank replaces a cue by Id, resetting metadata; closing the pet panel does not delete its definition. Each user play selects a real file, applies loop/preload and volume, then synchronously calls play under user activation. StreamedVorbis requires .ogg and uses native preload policy; it does not claim XACT decompression/cache parity. Reverb requires an explicit provider; no provider means a clear error. No category settings UI exists; default volume1 preserves existing behavior.

pet-sound.mjs registers CoupleFit.Purr with the existing Kerzoven purr WAV. The existing README records the author release as CC0, original/processed hashes and editing steps. No original-game sound or regenerated cat/audio asset is introduced. Processed WAV SHA256: 5576bd88ea1885b31a20676dd2b02c0373bb693e812f6fc494b322372a4f39c6

Stop, visibility, close and stale play-request cancellation retain the existing lifecycle. One native Chromium user-click check passed: playing=true, decoded=true, loop=false, volume1, preload=auto, error=null. Evidence: /tmp/couplefit-audio-cue-live.log. A single pure chain also confirmed defaults and session overrides.

Remaining: full sound bank, music-context priority, category controls, reverb, world-effect cue registration and additional sound assets. Data plus the existing purr consumer is connected; the audio engine is not claimed complete.
