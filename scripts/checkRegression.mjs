// WFA regression audit, Node 18+, no dependencies. Run from project root.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const [mode, rootArg='dist', outArg='regression-audit']=process.argv.slice(2);
if(!['baseline','compare'].includes(mode)) throw Error('Usage: node scripts/checkRegression.mjs baseline|compare [dist] [regression-audit]');
const root=path.resolve(rootArg), out=path.resolve(outArg);
if(out===root||out.startsWith(root+path.sep)||root.startsWith(out+path.sep)) throw Error('Use separate build and audit directories');
const baseline=path.join(out,'baseline.json');
if(mode==='baseline'&&fs.existsSync(baseline)) throw Error('Baseline already exists; use a new audit directory to preserve it.');
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const norm=s=>s.replace(/\s+/g,' ').trim();
const attrs=s=>{const a={};for(const m of s.matchAll(/([^\s=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))a[m[1].toLowerCase()]=m[2]??m[3]??m[4]??'';return a;};
const tags=(s,n)=>[...s.matchAll(new RegExp(`<${n}\\b((?:"[^"]*"|'[^']*'|[^'">])*)>`,'gi'))].map(m=>attrs(m[1]));
const clean=s=>norm(s.replace(/<[^>]*>/g,' '));
const elements=(s,n)=>[...s.matchAll(new RegExp(`<${n}\\b(?:"[^"]*"|'[^']*'|[^'">])*?>([\\s\\S]*?)<\\/${n}\\s*>`,'gi'))].map(m=>clean(m[1]));
const pick=(a,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(a,k)).map(k=>[k,a[k]]));
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
function* walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){const p=path.join(d,e.name);if(e.isDirectory())yield*walk(p);else if(e.isFile())yield p;}}
function inspect(raw){
 const html=raw.replace(/<!--[\s\S]*?-->/g,'');
 const head=html.match(/<head\b[^>]*>([\s\S]*?)<\/head\s*>/i)?.[1]??'';
 const bodyRaw=html.match(/<body\b[^>]*>([\s\S]*?)<\/body\s*>/i)?.[1]??html;
 const body=bodyRaw.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
 const jsonld=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)].filter(m=>attrs(m[1]).type==='application/ld+json').map(m=>{try{return stable(JSON.parse(m[2]));}catch{return norm(m[2]);}});
 const all=[...body.matchAll(/<[a-z][\w:-]*\b((?:"[^"]*"|'[^']*'|[^'">])*)>/gi)].map(m=>attrs(m[1]));
 const tables=[...body.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table\s*>/gi)].map(t=>[...t[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)].map(r=>[...r[1].matchAll(/<(td|th)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi)].map(c=>[c[1],pick(attrs(c[2]),['rowspan','colspan']),clean(c[3])])));
 const values={text:clean(body),headings:[...body.matchAll(/<(h[1-6])\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)].map(m=>[m[1],clean(m[2])]),tables,links:tags(body,'a').map(a=>pick(a,['href','target','rel','aria-label','title'])),anchors:all.filter(a=>Object.hasOwn(a,'id')).map(a=>a.id),images:tags(body,'img').map(a=>pick(a,['src','srcset','alt','width','height','loading'])),seo:{title:elements(head,'title'),meta:tags(head,'meta').map(a=>stable(a)),links:tags(head,'link').filter(a=>/canonical|alternate/i.test(a.rel??'')).map(stable)},jsonld,ads:all.filter(a=>Object.keys(a).some(k=>k.startsWith('data-ad-'))||/\badsbygoogle\b/.test(a.class??'')).map(a=>pick(a,Object.keys(a).filter(k=>k.startsWith('data-ad-')).sort())),controls:all.filter(a=>Object.hasOwn(a,'aria-controls')||Object.hasOwn(a,'aria-expanded')).map(a=>pick(a,['id','aria-controls','aria-expanded']))};
 return Object.fromEntries(Object.entries(values).map(([k,v])=>[k,hash(v)]));
}
const pages={}, sitemaps={};
for(const f of walk(root)){const rel=path.relative(root,f).split(path.sep).join('/');if(/\.html$/i.test(f))pages[rel]=inspect(fs.readFileSync(f,'utf8'));else if(/(?:^|\/)sitemap[^/]*\.xml$/i.test(rel))sitemaps[rel]=hash(fs.readFileSync(f,'utf8').replace(/>\s+</g,'><').trim());}
if(!Object.keys(pages).length)throw Error('No HTML pages found');
const current={version:1,pages,sitemaps};fs.mkdirSync(out,{recursive:true});
if(mode==='baseline'){fs.writeFileSync(baseline,JSON.stringify(current));console.log(`Baseline saved: ${Object.keys(pages).length} pages, ${Object.keys(sitemaps).length} sitemaps`);}
else{const old=JSON.parse(fs.readFileSync(baseline,'utf8'));if(old.version!==current.version)throw Error('Baseline version mismatch');const changes=[];for(const section of ['pages','sitemaps'])for(const key of [...new Set([...Object.keys(old[section]),...Object.keys(current[section])])].sort()){const a=old[section][key],b=current[section][key];if(!a||!b)changes.push({section,file:key,fields:!a?'ADDED':'REMOVED'});else if(section==='sitemaps'?a!==b:JSON.stringify(a)!==JSON.stringify(b))changes.push({section,file:key,fields:section==='sitemaps'?'xml':Object.keys(b).filter(k=>a[k]!==b[k]).join('; ')});}
const summary={baselinePages:Object.keys(old.pages).length,currentPages:Object.keys(pages).length,changedPages:changes.filter(c=>c.section==='pages'&&!['ADDED','REMOVED'].includes(c.fields)).length,addedPages:changes.filter(c=>c.section==='pages'&&c.fields==='ADDED').length,removedPages:changes.filter(c=>c.section==='pages'&&c.fields==='REMOVED').length,sitemapChanges:changes.filter(c=>c.section==='sitemaps').length,changedFields:{}};for(const c of changes)for(const k of c.fields.split('; '))summary.changedFields[k]=(summary.changedFields[k]??0)+1;
fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2));const cell=v=>'"'+String(v).replaceAll('"','""')+'"';fs.writeFileSync(path.join(out,'diff-pages.csv'),'\ufeffsection,file,fields\r\n'+changes.map(c=>[c.section,c.file,c.fields].map(cell).join(',')).join('\r\n')+'\r\n');console.log(JSON.stringify(summary,null,2));if(changes.length)process.exitCode=2;}
