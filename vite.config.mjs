import {defineConfig} from 'vite';
import {copyFile,mkdir,cp} from 'node:fs/promises';
export default defineConfig({base:'./',publicDir:false,plugins:[{
 name:'preserve-legacy-pwa-files',
 async closeBundle(){
  await mkdir('dist',{recursive:true});
  for(const file of ['pet-care.js','sw.js','manifest.json','icon.svg'])await copyFile(file,'dist/'+file);
  await cp('assets/third-party/quaternius/licenses','dist/licenses/quaternius',{recursive:true});
  await cp('assets/third-party/kaykit-adventurers/licenses','dist/licenses/kaykit-adventurers',{recursive:true});
  await cp('assets/third-party/smooth-pets/LICENSE.txt','dist/licenses/smooth-pets-LICENSE.txt');
  await cp('assets/third-party/elijahcobden/CC-BY-4.0.txt','dist/licenses/elijahcobden-CC-BY-4.0.txt');
  await cp('assets/third-party/elijahcobden/README.md','dist/licenses/elijahcobden-CHANGES.md');
  await cp('assets/third-party/kenchoo-cat/CC-BY-4.0.txt','dist/licenses/kenchoo-cat-CC-BY-4.0.txt');
  await cp('assets/third-party/vrm-samples/CC0-1.0.txt','dist/licenses/vrm-samples-CC0-1.0.txt');
  await cp('assets/third-party/quaternius-ual/SOURCE-License.txt','dist/licenses/quaternius-ual-LICENSE.txt');
  await cp('node_modules/meshoptimizer/LICENSE.md','dist/licenses/meshoptimizer-LICENSE.md');
  await copyFile('assets/SOURCES.md','dist/licenses/SOURCES.md');
 }
}],server:{host:'127.0.0.1',port:5173,strictPort:true},build:{target:'es2022',outDir:'dist',emptyOutDir:true,rollupOptions:{input:{health:'index.html',game:'game/index.html'}}}});
