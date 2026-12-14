const esbuild=require('esbuild'),fs=require('fs');
const src=fs.readFileSync('index.html','utf8').replace('STYLES',()=>fs.readFileSync('style.css','utf8'));
const js=esbuild.buildSync({entryPoints:['main.js'],bundle:true,format:'iife',target:'es2020',minify:true,write:false,define:{TEST:process.env.TEST?'true':'false'},loader:{'.mp3':'binary','.jpg':'dataurl','.png':'dataurl','.txt':'text'}}).outputFiles[0].text;
const html=src.replace('GAMECODE',()=>js.replace(/<\/script/gi,'<\\/script'));
fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html',html);
