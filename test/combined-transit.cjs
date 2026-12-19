// Run with node test/rebirth.cjs build/transit webgpu test test/combined-transit.cjs
// Exercise the real streaming and LOD passes, including a return to the plaza.
const assert = require('node:assert/strict');
module.exports = async (p, save) => {
  const state = await p.evaluate(() => {
    const N = NQ, pos = new N.THREE.Matrix4();
    const get = name => N.scene.getObjectByName(name);
    const transit = get('street-asset-transit'), original = get('meshy-cars'), police = get('street-asset-police');
    for(const [name,mesh] of Object.entries({transit,original,police})){
      if(!mesh || !Number.isFinite(mesh.boundingSphere?.radius))throw Error('Missing or invalid vehicle bounds for '+name);
      for(const a of Object.values(mesh.geometry.attributes))if(!a.array.every(Number.isFinite))
        throw Error('Invalid vertex on '+mesh.name);
    }
    const q=original.geometry.attributes.nqm,ix=original.geometry.index.array;
    for(let i=0;i<ix.length;i+=3){
      const m=q.getY(ix[i]);
      if(m!==q.getY(ix[i+1]) || m!==q.getY(ix[i+2]))throw Error('Mixed vehicle materials in triangle '+i/3);
    }
    const slots = batch => Array.from({length:batch.instanceCount}, (_,i) => {
      batch.getMatrixAt(i,pos);
      return [pos.elements[12],pos.elements[14]];
    });
    const index = (list,x,z) => list.findIndex(([a,b]) => Math.hypot(x-a,z-b) < .001);
    const added = slots(transit), rescue = index(added,-21,12);
    const inGarden = added.filter(([x,z]) => N.districtAt(x,z)?.id === 'garden');
    const cars = N.WORLD.carSpots.map(({x,z}) => {
      const counts = [added,slots(original),slots(police)].map(list =>
        list.filter(([a,b]) => Math.hypot(x-a,z-b)<.001).length);
      return {x,z,counts};
    });
    const stream = [];
    for (const cam of [[-19.4,7.86,2.8], [0,30,0], [208,0,-1.27], [-19.4,7.86,2.8]]) {
      resetScene(cam);
      N.renderOnce();
      stream.push([transit.getVisibleAt(rescue),transit.getGeometryIdAt(rescue)]);
    }
    const kinds = new Set();
    for(let i=0;i<transit.instanceCount;i++) kinds.add(Math.floor(transit.getGeometryIdAt(i)/3));
    return {cars,stream,inGarden,instances:transit.instanceCount,models:kinds.size,
      atlas:!!(transit.material.vertexColors && transit.material.map && transit.material.normalMap &&
        transit.material.roughnessMap && transit.material.emissiveMap)};
  });
  save('transit', state);
  assert.ok(state.atlas);
  assert.equal(state.models, 18);
  assert.deepEqual(state.inGarden, [], 'Preserve the original garden lightmap geometry');
  for(const {x,z,counts} of state.cars) {
    const checkpoint = (x===15 && z===-17) || (x===-2.8 && z===-58);
    const upgraded = [[-21,12],[-5.5,84.2],[57,2.6],[24,22],[-55,-3]].some(([a,b]) => x===a && z===b);
    assert.deepEqual(counts,checkpoint ? [0,0,1] : upgraded ? [1,0,0] : [0,1,0], 'vehicle at '+x+','+z);
  }
  const [near,mid,away,back] = state.stream;
  assert.ok(near[0] && mid[0] && !away[0]);
  assert.notEqual(near[1],mid[1]);
  assert.deepEqual(back,near);
  console.log(state.instances,'placements',state.models,'models',state.cars.length,'vehicle checks');
};
