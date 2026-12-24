// Rebuild the standalone, no-network HTML edition using Node.js alone.
'use strict';
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const dest=path.resolve(process.argv[2]||path.join(__dirname,'dist','Ronin-of-Two-Shores.html'));
if(path.extname(dest).toLowerCase()!=='.html'||['index.html','classic.html'].includes(path.basename(dest).toLowerCase()))throw new Error('Choose a standalone .html filename.');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const inline=name=>'data:image/'+path.extname(name).slice(1).replace('jpg','jpeg')+';base64,'+fs.readFileSync(path.join(__dirname,name)).toString('base64');
const art={};
for(const key of fs.readdirSync(path.join(__dirname,'rain/art'))){
  if(key.endsWith('.webp')||key.endsWith('.jpg'))art[key]=inline('rain/art/'+key);
}
const css=read('rain/style.css').replace(/url\(art\/([^)]+)\)/g,(_,key)=>'url('+art[key]+')');
const html=read('index.html')
  .replace('<template id="sources">','')
  .replace(/<\/template>\s*<script id="launch">[\s\S]*?<\/script>/,'')
  .replace(/<link[^>]*>/g,'').replace(/<script>[^<]*manifest\.webmanifest[^<]*<\/script>/,'')
  .replace('</head>',()=>'<style>'+css+'</style><link rel="icon" href="'+inline('rain/art/small.png')+'"></head>')
  .replace('<body>',()=>'<body><script>window.RainTextures='+JSON.stringify(art)+'</script>')
  .replace(/<script src="(rain\/[a-z0-9-]+\.js)"><\/script>/g,(_,name)=>{
    const code=read(name).replace(/^.*navigator\.serviceWorker\.register.*$/m,'');
    new vm.Script(code,{filename:name});
    return '<script>\n'+code.replace(/<\/script/gi,'<\\/script')+'\n</script>';
  });
if(/<script src=|url\(undefined\)|navigator\.serviceWorker\.register/.test(html))throw new Error('Unexpected dependencies');
fs.mkdirSync(path.dirname(dest),{recursive:true});
fs.writeFileSync(dest,html);
console.log(path.basename(dest),Buffer.byteLength(html),'bytes');
