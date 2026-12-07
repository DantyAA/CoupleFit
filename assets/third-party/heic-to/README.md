# heic-to 1.6.7

Unmodified ES module from npm `heic-to@1.6.7/dist/heic-to.min.js`, LGPL-3.0 (LICENSE alongside).
Only loaded when native browser decoding of HEIC fails. Conversion stays on the device.

- Wrapper source and replaceable distribution: https://github.com/hoppergee/heic-to/tree/v1.6.7
- Exact npm source package: https://registry.npmjs.org/heic-to/-/heic-to-1.6.7.tgz
- Included decoder source/build instructions: upstream `src` and README; libheif 1.23.7 https://github.com/strukturag/libheif/tree/v1.23.7 (LGPL-3.0); libde265 https://github.com/strukturag/libde265 (LGPL-3.0).
- Users may replace this separately loaded module with a compatible `heicTo` implementation. No code from this dependency is inlined into CoupleFit source.

Live Photos are saved as a JPEG still image, not a moving Live Photo or video.
