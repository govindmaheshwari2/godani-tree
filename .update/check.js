// node .update/check.js <numbers added or changed>: compares index.html with the live copy on origin/main, then opens it and searches
const {execSync}=require('child_process'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const root=path.join(__dirname,'..'),want=process.argv.slice(2).map(n=>n-1),bad=[];
const rd=h=>h.split('\n').find(l=>l.startsWith('const D={')),hi=h=>h.split('\n').find(l=>l.startsWith('const HI={'))||'',people=h=>JSON.parse(rd(h).replace(/^const D=/,'').replace(/;\s*$/,'')).p;
const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),old=execSync('git show origin/main:index.html',{cwd:root,maxBuffer:1e8}).toString();
const p=people(html),q=people(old);
const HI=JSON.parse(hi(html).replace(/^const HI=/,'').replace(/;\s*$/,'')),rest=h=>h.replace(rd(h),'').replace(hi(h),'');
if(rest(html)!==rest(old))bad.push('something other than the people changed');
if(p.length<q.length)bad.push('people are missing');
p.forEach((x,i)=>{const n=i+1,o=q[i];
 if(JSON.stringify(x)!==JSON.stringify(o)){console.log(n,JSON.stringify(o||'new'),'->',JSON.stringify(x));
  if(!want.includes(i))bad.push(n+' changed but was not named');
  if(x.length<2){if(p[x[0]]?.length>1&&p[x[0]][1]===o?.[1])return;bad.push(n+' does not point to the same name');return}
  if(p[x[0]]?.length<2)bad.push(n+' has a father who was merged: use the number that stays');
  for(const w of x[1].match(/[A-Za-z]+/g)||[])if(!HI.n[w])bad.push(n+': add '+w+' in Hindi to HI');
  for(const c of x[2]?x[2].split('/'):[])if(!HI.c[c])bad.push(n+': add the city '+c+' in Hindi to HI');
  if(o&&o[0]!==x[0]&&!(p[o[0]]?.length<2&&p[o[0]][0]===x[0]))bad.push(n+' has another father');
  if(o&&o[3]!==x[3])bad.push(n+' has other flags');
  if(!o&&!(x[0]>=0&&x[0]<i))bad.push(n+' has no father');
  if(!/^[\p{L}\p{M}][\p{L}\p{M} .]*$/u.test(x[1])||!/^[\p{L}\p{M} .,()-]*$/u.test(x[2]))bad.push(n+' has odd characters');
  if(p.some((y,j)=>j!==i&&y.length>1&&y[0]===x[0]&&y[1].toLowerCase()===x[1].toLowerCase()))bad.push(n+' is there twice')}});
for(const i of want)if(!p[i])bad.push(i+1+' does not exist');
(async()=>{const b=await chromium.launch();
 for(const viewport of [{width:390,height:844},{width:1366,height:800}]){const g=await b.newPage({viewport});g.on('pageerror',e=>bad.push('page error: '+e.message));
  await g.goto('file://'+path.join(root,'index.html'));await g.waitForTimeout(2000);
  for(const i of want.filter(i=>p[i]?.length>1)){await g.locator('input:visible').first().fill(p[i][1]);await g.waitForTimeout(500);
   const t=await g.evaluate(()=>document.body.innerText),f=p[i][0]<0?'':p[p[i][0]][1];
   if(!t.includes(p[i][1])||!t.includes(f))bad.push(i+1+' is not found by search')}
  for(const h of ['#p-'+(want[0]+1||94),'#update','#extract','#share']){await g.goto('about:blank');await g.goto('file://'+path.join(root,'index.html')+h);await g.waitForTimeout(700);
   if((await g.evaluate(()=>document.body.innerText)).length<100)bad.push(h+' is empty')}
  await g.close()}
 await b.close();console.log(p.length+' people');console.log(bad.length?'STOP\n'+bad.join('\n'):'OK');process.exit(bad.length?1:0)})();
