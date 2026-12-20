// Run with node test/rounded-forms.cjs from the repository root. Exercise
// the indexed geometry builder with positive and mirrored transforms.
const fs=require('node:fs'),assert=require('node:assert/strict');
const e=fs.readFileSync('src/engine.js','utf8');
const code=e.slice(0,e.indexOf('/* ---------------- renderer'))+e.slice(e.indexOf('let GEO_EMIT'),e.indexOf('  build() {'))+'}';
const {Geo,M4,R}=new Function(code+'\nreturn {Geo,M4,R:mulberry(72494)}')();
let count=0,vertices=0,faces=0;
for(const [seg,rings] of [[6,4],[8,5],[9,6],[10,6],[12,8],[15,12],[44,27]]){
  for(let j=0;j<13;j++){
    const g=new Geo();
    const m=j?M4.trs(M4.create(),R()*100,1,R()*200,R(),R(),R(),j%2?1:-1,.75+R(),1):null;
    g.blob(m,.42,.16,.318,.27,51*R(),[.25,.31,.21],.16,16.056,seg,rings,j%2);
    const V=2+seg*(rings-1),F=2*seg*(rings-1);
    assert.equal(g.n,V);assert.equal(g.i.length,3*F);
    assert.ok(g.v.every(Number.isFinite));
    const edges=new Map(),used=new Set(),v=g.v;
    for(let k=0;k<V;k++){
      const t=11*k;
      assert.ok(Math.abs(Math.hypot(v[t+3],v[t+4],v[t+5])-1)<1e-5,'unit normal');
    }
    for(let k=0;k<g.i.length;k+=3){
      const a=g.i[k],b=g.i[k+1],c=g.i[k+2];
      for(const [u,w] of [[a,b],[b,c],[c,a]]){
        assert.ok(u!==w&&u>=0&&u<V);
        const key=Math.min(u,w)*V+Math.max(u,w);
        const edge=edges.get(key)||[0,0];
        edge[0]++;edge[1]+=u<w?1:-1;edges.set(key,edge);used.add(u);
      }
      const i=a*11,t=b*11,r=c*11;
      const x=v[t]-v[i],y=v[t+1]-v[i+1],z=v[t+2]-v[i+2];
      const s=v[r]-v[i],h=v[r+1]-v[i+1],d=v[r+2]-v[i+2];
      assert.ok(Math.hypot(y*d-z*h,z*s-x*d,x*h-y*s)>1e-10,'nonzero face');
    }
    assert.equal(used.size,V);
    assert.equal(V-edges.size+F,2);
    for(const [n,wind] of edges.values()){assert.equal(n,2);assert.equal(wind,0,'opposite winding')}
    count++;vertices+=V;faces+=F;
  }
}
console.log(count,'closed forms,',vertices,'vertices,',faces,'faces');
