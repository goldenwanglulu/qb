import {mkdir, copyFile} from 'node:fs/promises';
const names=['index.html','styles.css','app.js','model.js','storage.js','questions.js','cloud.js','translations.js','legacy.html'];
await mkdir('dist',{recursive:true});
for(const name of names)await copyFile(name,'dist/'+name);
