// Compare real renderer._pipelines.programs keys after a matched traversal.
// Normalize only generated buffer, member and uniform identifiers.
// A bijection within each source preserves all references, counts, constants,
// expressions, control flow, whitespace and the order of declarations.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const [base,trial,out]=process.argv.slice(2);
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
function normalize(src){
 const ids=new Map();
 return src.replace(/\b(?:NodeBuffer_\d+|nqInstances|nqBody\d+)(?:Struct)?\b|\b(?:nodeUniform\d+|buffer\d+|nqValues\d+|nqMatrices)\b/g,id=>{
  const key=id.replace(/Struct$/,'');
  if(!ids.has(key))ids.set(key,ids.size);
  return 'B'+ids.get(key)+(id.endsWith('Struct')?'Struct':'');
 });
}
const read=(folder,k)=>JSON.parse(fs.readFileSync(path.join(folder,k+'.json')));
function collect(folder){
 const r=read(folder,'ready-keys'),{trace,after,events}=read(folder,'trace');
 const passes={},all={vertex:new Set(),fragment:new Set()};
 for(const [pass,v,f] of trace.passes){
  const p=passes[pass]??={vertex:new Set(),fragment:new Set(),pairs:new Set()};
  all.vertex.add(trace.programs[v]);all.fragment.add(trace.programs[f]);
  p.vertex.add(v);p.fragment.add(f);p.pairs.add(v+'/'+f);
 }
 const counts=Object.fromEntries(Object.entries(passes).map(([k,s])=>[k,[s.vertex.size,s.fragment.size,s.pairs.size]]));
 const stage=k=>{
  const set=list=>new Map(list.map(s=>[digest(normalize(s)),s]));
  // Program.code is the exact Map key in r186. Include transient keys
  // evicted before either snapshot as well as every retained entry.
  const retained=set(after[k]),initial=set(r[k]);
  const union=new Set([...all[k],...after[k],...r[k]]);
  const end=set([...union]);
  return {ready:r[k].length,after:after[k].length,emitted:union.size,unique:end.size,
    rawNewAfterReady:after[k].filter(s=>!r[k].includes(s)).map(digest),
    retained:[...retained.keys()].sort(),
    newAfterReady:[...retained.keys()].filter(s=>!initial.has(s)),end};
 };
 return {counts,events,vertex:stage('vertex'),fragment:stage('fragment')};
}
const a=collect(base),b=collect(trial),delta={};
for(const k of ['vertex','fragment']){
 const x=a[k].end,y=b[k].end;
 const only=(p,q)=>[...p.keys()].filter(i=>!q.has(i));
 const removed=only(x,y),added=only(y,x);
 delta[k]={removed,added,
   lostFromResidentSet: a[k].retained.filter(h=>!b[k].retained.includes(h)),
   newInResidentSet: b[k].retained.filter(h=>!a[k].retained.includes(h)),
   matched:[...x.keys()].filter(s=>y.has(s)).length,hashes:[...y.keys()].sort()};
 if(removed.length||added.length)console.log(k,'old lengths',removed.map(i=>x.get(i).length),'new lengths',added.map(i=>y.get(i).length));
 delete a[k].end;delete b[k].end;
}
fs.writeFileSync(out,JSON.stringify({base:a,trial:b,delta},null,2));
console.log({baseline:[a.vertex.after,a.fragment.after],trial:[b.vertex.after,b.fragment.after],different:Object.values(delta).map(d=>d.added.length+d.removed.length),late:[b.vertex.newAfterReady.length,b.fragment.newAfterReady.length]});
