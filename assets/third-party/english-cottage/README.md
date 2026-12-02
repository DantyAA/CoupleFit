# English Cottage candidate

`cottage.glb` is a derived development candidate from **1GGP03 Tom Pauwaert - English Cottage Diorama**, by Tom Pauwaert, licensed CC BY 4.0. Original and attribution links, original SHA256, mirror and license are in `SOURCES.json` and `ATTRIBUTION.txt`; license text is in `CC-BY-4.0.txt`.

CoupleFit change: the 37 embedded diffuse PNG textures were converted to WebP at quality 95 with alpha quality 100; other glTF buffer views were repacked without changing their bytes. This is a lossy derivative, not the original. `Q95-WEBP-REPORT.json` records hashes and byte sizes. The original was independently checked against author metadata and retains SHA256 `c67bb359e58ded70841d3e479c44a74831524494e7e376f060776630e89037cb`.

To reproduce, retrieve the original from the source in `SOURCES.json` as `cottage-original.glb`, install `cwebp`, then run `node pack-webp.mjs quality95` in this directory. Never overwrite the original source. Babylon Chromium and WebKit isolated loading succeeded; mobile device performance, terrain navigation, material consistency and final art approval are not yet established.
