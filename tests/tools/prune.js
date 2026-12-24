const fs=require('fs'),vm=require('vm');const un=process.argv.slice(2);
const ev=()=>{global.window={};for(const f of F)vm.runInThisContext(fs.readFileSync('www/'+f,'utf8'));return JSON.parse(JSON.stringify(window.I18N))},F=['i18n.js','i18n-it.js','i18n-de.js','i18n-nl.js'];
global.navigator={language:'en'};const a=ev();let n=0;
for(const f of F){let s=fs.readFileSync('www/'+f,'utf8');for(const k of un){s=s.replace(new RegExp("([{,]\\s*|^\\s*)"+k+":\\s*('(?:[^'\\\\\\n]|\\\\.)*'|\"(?:[^\"\\\\\\n]|\\\\.)*\"|`[^`]*`),[ ]?",'gm'),(m,p)=>{n++;return p})}fs.writeFileSync('www/'+f,s)}
const b=ev();let bad=0;for(const L in a){for(const k in a[L])if(!un.includes(k)&&JSON.stringify(a[L][k])!==JSON.stringify(b[L][k])){bad++;console.log('changed',L,k)}}
console.log('removed',n,'bad',bad,'left',un.filter(k=>k in b.en).join(' '));
