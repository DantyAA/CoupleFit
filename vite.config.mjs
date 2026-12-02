import {defineConfig} from 'vite';
import {copyFile,mkdir} from 'node:fs/promises';
export default defineConfig({base:'./',publicDir:false,plugins:[{name:'preserve-legacy-pwa-files',async closeBundle(){await mkdir('dist',{recursive:true});for(const file of ['pet-care.js','sw.js','manifest.json','icon.svg'])await copyFile(file,'dist/'+file)}}],server:{host:'127.0.0.1',port:5173,strictPort:true},build:{target:'es2022',outDir:'dist',emptyOutDir:true,rollupOptions:{input:{health:'index.html',game:'game/index.html'}}}});
