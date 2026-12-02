# Local environment conversion and preview

Original meshes/textures: **Stylized Nature Pack by ElijahCobden**, CC BY 4.0.
Source: https://elijahcobden.itch.io/stylized-nature-pack
License: https://creativecommons.org/licenses/by/4.0/

Changes by CoupleFit: imported source FBX using official Blender 4.5.9 LTS,
corrected source Y-up orientation, centered each group on its ground base,
reconstructed portable materials from the supplied Unity GUID references,
adapted leaf tint to a calm green palette, exported embedded-texture GLB.
The source Unity wind, leaf scattering, gradient and lighting shaders are NOT ported.
Do not describe these approximated materials as an exact reproduction of the demo.

Runtime subset: `StylisedTree1.glb`, `StylisedTree3.glb`, `StylisedBush.glb`.
Validation reports also record three additional local study exports not distributed here.
Exported files use standard glTF Y-up coordinates; use an engine hierarchy
bounding box for final game scale. Source dimensions are in CONVERSION-REPORT.json.
Textures are embedded, and leaf materials are double sided with alpha-mask cutouts.
Tint is baked into derived textures. Mobile overdraw still needs performance testing.

`environment-material-preview.png` is an actual Cycles render of the converted
geometry/materials in a separate test arrangement, not a screenshot of CoupleFit.
Visual check corrected an initial orientation and texture assignment issue.
The result has fine leaf silhouettes and painted trunks, but the preview remains
a sparse asset gallery; it is not a finished island or proof of the requested
coherent, polished game world. No main game scene was changed in this conversion.

GLTF-VALIDATION.json records Khronos validation and hashes. All six exports have
zero errors; three tree exports retain one unused-UV warning each.
Conversion script is preserved as `convert_preview.py`; reproducing requires the
original free Unity package from the author and adjusting its local input paths.
