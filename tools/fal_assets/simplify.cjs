// Attribute-aware collapse keeps panel graphics straight on a low-poly surface.
const fs = require('fs');
const {MeshoptSimplifier: S, MeshoptEncoder: E} = require('meshoptimizer');
const [folder,...limits] = process.argv.slice(2);
const file = name => folder + '/' + name;
const read = (name, T) => new T(Uint8Array.from(fs.readFileSync(file(name))).buffer);
(async () => {
  await Promise.all([S.ready,E.ready]);
  const positions=read('pos',Float32Array), attributes=read('attr',Float32Array);
  const src=read('idx',Uint32Array);
  for (const [i, goal] of limits.entries()) {
    const [indices, error] = S.simplifyWithAttributes(src, positions, 3, attributes, 5,
      [0.035,0.035,0.035,1.2,1.2], null, +goal * 3, 0.025, []);
    const [remap,n]=E.reorderMesh(indices, true, true);
    const order=new Uint32Array(n);
    remap.forEach((v,k)=>{if(v!==0xffffffff)order[v]=k});
    console.log('LOD', i, 'triangles', indices.length/3, 'vertices',n,'error',error.toFixed(5));
    fs.writeFileSync(file('indices'+i),indices);
    fs.writeFileSync(file('order'+i),order);
  }
})();
