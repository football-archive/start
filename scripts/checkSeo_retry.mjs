// WFA: read-only generated HTML audit. Node.js 18+; no additional packages.
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(process.argv[2] || 'dist');
const out = path.resolve(process.argv[3] || 'seo-audit');
const site = 'https://worldfootballarchive.com';
if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) throw new Error(`Build directory not found: ${root}`);
if (out === root || out.startsWith(root + path.sep)) throw new Error('Output must be outside build directory');
function* walk(dir) { for (const e of fs.readdirSync(dir,{withFileTypes:true})) { const p=path.join(dir,e.name); if(e.isDirectory()) yield* walk(p); else if(e.isFile() && /\.html$/i.test(e.name)) yield p; } }
const decode = s => s.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,(m,k)=>{if(k[0]==='#'){const n=k[1].toLowerCase()==='x'?parseInt(k.slice(2),16):Number(k.slice(1));return n>0&&n<=0x10ffff?String.fromCodePoint(n):m;}return ({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '})[k.toLowerCase()]??m;});
const clean = s => decode(s.replace(/<[^>]*>/g,'')).replace(/\s+/g,' ').trim();
const attrs = s => {const a={}; for(const m of s.matchAll(/([^\s=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) a[m[1].toLowerCase()]=decode(m[2]??m[3]??m[4]??''); return a;};
const tags = (s,n) => [...s.matchAll(new RegExp(`<${n}\\b((?:"[^"]*"|'[^']*'|[^'">])*)>`,'gi'))].map(m=>attrs(m[1]));
const elements = (s,n) => [...s.matchAll(new RegExp(`<${n}\\b(?:"[^"]*"|'[^']*'|[^'">])*>([\\s\\S]*?)<\\/${n}\\s*>`,'gi'))].map(m=>clean(m[1]));
const rows=[];
for(const file of walk(root)){
 const rel=path.relative(root,file).split(path.sep).join('/');
 const url='/'+rel.replace(/(^|\/)index\.html$/,'$1');
 const expected=new URL(url.split('/').map(encodeURIComponent).join('/'),site).href;
 const html=fs.readFileSync(file,'utf8').replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
 const head=html.match(/<head\b[^>]*>([\s\S]*?)<\/head\s*>/i)?.[1]??'';
 const body=html.match(/<body\b[^>]*>([\s\S]*?)<\/body\s*>/i)?.[1]??html;
 const titles=elements(head,'title'), h1=elements(body,'h1'), h1Count=tags(body,'h1').length;
 const meta=tags(head,'meta'), desc=meta.filter(a=>a.name?.toLowerCase()==='description'), robots=meta.filter(a=>a.name?.toLowerCase()==='robots').map(a=>a.content??'').join(',');
 const canon=tags(head,'link').filter(a=>a.rel?.toLowerCase().split(/\s+/).includes('canonical'));
 const imgs=tags(body,'img'), missing=imgs.filter(a=>!Object.hasOwn(a,'alt'));
 const title=titles[0]??'', description=(desc[0]?.content??'').trim(), canonical=canon[0]?.href??'';
 const flags=[]; if(!title)flags.push('title_missing'); if(titles.length>1)flags.push('title_multiple'); if(!description)flags.push('description_missing'); if(desc.length>1)flags.push('description_multiple'); if(!h1Count)flags.push('h1_missing'); if(h1Count>1)flags.push('h1_multiple'); if(h1Count && h1.some(x=>!x))flags.push('h1_empty'); if(missing.length)flags.push('img_alt_missing'); if(!canonical)flags.push('canonical_missing'); else if(canonical!==expected)flags.push('canonical_review'); if(canon.length>1)flags.push('canonical_multiple'); if(/\bnoindex\b/i.test(robots))flags.push('noindex_review'); if((title.match(/World Football Archive/gi)||[]).length>1)flags.push('brand_repeated');
 rows.push({url,category:url.split('/')[1]||'home',file:rel,title,title_chars:[...title].length,description,description_chars:[...description].length,h1_count:h1Count,h1:h1.join(' | '),img_count:imgs.length,img_alt_missing:missing.length,img_alt_empty:imgs.filter(a=>a.alt==='').length,missing_alt_src:missing.map(a=>a.src??'').join(' | '),canonical,expected_canonical:expected,robots,flags});
}
if(!rows.length)throw new Error('No HTML files found');
for(const key of ['title','description']){const counts=new Map(); for(const r of rows)if(r[key])counts.set(r[key],(counts.get(r[key])||0)+1); for(const r of rows)if(counts.get(r[key])>1)r.flags.push(`${key}_duplicate_review`);}
const summary={pages:rows.length,flags:{},categories:{}};
for(const r of rows){const c=summary.categories[r.category]??={pages:0,flags:{}};c.pages++;for(const f of r.flags){summary.flags[f]=(summary.flags[f]||0)+1;c.flags[f]=(c.flags[f]||0)+1;}}
fs.mkdirSync(out,{recursive:true});
const keys=Object.keys(rows[0]);const cell=v=>'"'+String(Array.isArray(v)?v.join('; '):v).replaceAll('"','""')+'"';
function csv(name,data){fs.writeFileSync(path.join(out,name),'\ufeff'+keys.join(',')+'\r\n'+data.map(r=>keys.map(k=>cell(r[k])).join(',')).join('\r\n')+'\r\n');}
csv('all-pages.csv',rows);csv('review-pages.csv',rows.filter(r=>r.flags.length));fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify({pages:summary.pages,flags:summary.flags,output:out},null,2));
