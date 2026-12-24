// Rewrite the offline file list in sw.js from the files that really ship.
//   node sw-list.cjs            update sw.js
//   node sw-list.cjs --check    only report (exit 1 when the list is stale)
//   node sw-list.cjs --edition 3.2.0-name   also stamp a new edition in sw.js and index.html
'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=__dirname,args=process.argv.slice(2),check=args.includes('--check');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const ships=/\.(js|css|webp|jpg|png|svg|mp3|ogg|m4a|woff2|json)$/i;
function walk(dir){
  return fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(e=>{
    if(/^[._~]/.test(e.name))return [];
    const name=dir+'/'+e.name;
    return e.isDirectory()?walk(name):ships.test(e.name)?[name]:[];
  }).sort();
}
const files=['index.html','manifest.webmanifest','THREE-LICENSE.txt',...walk('rain')];
const index=read('index.html'),worker=read('sw.js');
const block=/const ASSETS = \[[\s\S]*?\];/,now=worker.match(block)[0];
const listed=[...now.matchAll(/"([^"]+)"/g)].map(m=>m[1]);
const problems=[];
for(const f of files)if(!listed.includes(f))problems.push('missing from sw.js: '+f);
for(const f of listed)if(!files.includes(f))problems.push('listed but absent: '+f);
const twice=listed.filter((f,i)=>listed.indexOf(f)!==i);
if(twice.length)problems.push('listed twice: '+twice.join(', '));
// Every script the page asks for must exist, and every rain script must be asked for.
const scripts=[...index.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]);
for(const f of scripts)if(!fs.existsSync(path.join(root,f)))problems.push('index.html loads a missing file: '+f);
const idle=files.filter(f=>f.endsWith('.js')&&!scripts.includes(f));
for(const f of idle)problems.push('never loaded by index.html: '+f);
let edition=worker.match(/const VERSION = '([^']+)'/)[1];
const page=index.match(/name="edition" content="([^"]+)"/)[1];
const next=args[args.indexOf('--edition')+1];
if(args.includes('--edition')&&next){
  fs.writeFileSync(path.join(root,'index.html'),index.replace(/(name="edition" content=")[^"]+/,(_,a)=>a+next));edition=next;
}else if(page!==edition)problems.push('editions differ: index '+page+', worker '+edition);
// Art that no script or style mentions only makes the download heavier.
const code=files.filter(f=>/\.(js|css)$/.test(f)&&!f.endsWith('three.js')).map(read).join('\n')+index+read('manifest.webmanifest');
for(const f of files.filter(f=>f.startsWith('rain/art/'))){
  // Names are often assembled in code: 'shore'+i, 'foe-'+part, 'empire'+i+'-cut'.
  const base=path.basename(f),parts=base.replace(/\.\w+$/,'').split(/(?<=[a-z]-)|\d+/).filter(Boolean);
  if(!code.includes(base)&&!parts.every(p=>code.includes(p)))console.log('note, unused art: '+f+' ('+Math.round(fs.statSync(path.join(root,f)).size/1024)+' KB)');
}
const size=files.reduce((n,f)=>n+fs.statSync(path.join(root,f)).size,0);
if(!check){
  const eol=worker.includes('\r\n')?'\r\n':'\n';
  const text=worker.replace(block,()=>'const ASSETS = ['+eol+files.map(f=>'  '+JSON.stringify(f)).join(','+eol)+eol+'];')
    .replace(/const VERSION = '[^']+'/,()=>"const VERSION = '"+edition+"'");
  if(text!==worker)fs.writeFileSync(path.join(root,'sw.js'),text);
}
const left=check?problems:problems.filter(p=>!/sw\.js|absent|twice/.test(p));
console.log(files.length+' files, '+(size/1048576).toFixed(1)+' MB, edition '+edition);
if(left.length){console.error('Error: '+left.join('\n  '));process.exit(1)}
