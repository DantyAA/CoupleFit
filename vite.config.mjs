import {defineConfig} from 'vite';
import {copyFile,mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';

// Precache only files produced by this build, never user data or API responses.
function preserveLegacyPwaFiles(){
 return {name:'preserve-legacy-pwa-files',async closeBundle(){
  await mkdir('dist',{recursive:true});
  for(const file of ['pet-care.js','manifest.json','icon.svg']) await copyFile(file,'dist/'+file);
  await mkdir('dist/docs/integration',{recursive:true});
  await copyFile('docs/integration/local-source-inventory.json','dist/docs/integration/local-source-inventory.json');
  const ledger=JSON.parse(await readFile('docs/integration/local-source-inventory.json','utf8'));
  for(const file of new Set(ledger.files.map(item=>item.methodMap?.path).filter(Boolean))){
   if(!/^docs\/integration\/[A-Za-z0-9_/-]+\.md$/.test(file))throw new Error('Invalid method map path');
   await mkdir(path.dirname('dist/'+file),{recursive:true});await copyFile(file,'dist/'+file);
  }
  const assets=await readdir('dist/assets');
  const files=['index.html','game/index.html','pet-care.js','manifest.json','icon.svg',...assets.map(file=>'assets/'+file)].sort();
  const hash=createHash('sha256');
  for(const file of files){hash.update(file);hash.update(await readFile(path.join('dist',file)));}
  const source=await readFile('sw.js','utf8');
  const name=`couplefit-shell-${hash.digest('hex').slice(0,16)}`;
  const manifest=files.map(file=>'./'+file);
  const output=source.replace(/^const C = .*; \/\/ BUILD_CACHE_NAME$/m,`const C = ${JSON.stringify(name)}; // BUILD_CACHE_NAME`)
   .replace(/^const appShell = .*; \/\/ BUILD_PRECACHE$/m,`const appShell = ${JSON.stringify(manifest)}; // BUILD_PRECACHE`);
  if(output===source || !output.includes(name) || !output.includes(JSON.stringify(manifest))) throw new Error('Service worker manifest generation failed');
  await writeFile('dist/sw.js',output);
 }};
}
export default defineConfig({base:'./',publicDir:false,plugins:[preserveLegacyPwaFiles()],server:{host:'127.0.0.1',port:5173,strictPort:true},build:{target:'es2022',outDir:'dist',emptyOutDir:true,rollupOptions:{input:{health:'index.html',game:'game/index.html',progress:'integration-progress.html'}}}});
