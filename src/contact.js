// High: one depth-only, half-resolution ambient obscurance pass. Use the existing
// resolved world depth, with no additional city draw. Ultra uses GTAO
// and a denoiser. Performance relies on the static occlusion field.
const CONTACT={strength:uniform(1)};
// The first-person lens has a different near plane and field of view.
// Re-use its resolved coverage and depth. A pair of equal and opposite
// slopes cancels across a plane, leaving just recessed contact folds.
// Reject the background, the string at a distance and missing samples.
function gloveShadow(passNode,coverage){
  const depth=passNode.getTextureNode('depth');
  return Fn(()=>{
    const factor=float(1).toVar();
    If(coverage.greaterThan(.12),()=>{
      const z=uv=>float(.02).div(max(.0004,float(1).sub(depth.sample(cameraUV(uv)).r.mul(1-.02/50)))).toVar();
      const d=z(passUV),res=GRADE_U.uRes;
      const gap=clampT(res.y.mul(.0032).div(max(.15,d)),2,11).toVar();
      const shade=float(0).toVar();
      for(const [x,y] of [[1,0],[0,1],[.365,.365],[.365,-.365]]){
        const du=vec2(x,y).mul(gap).div(res);
        const a=d.sub(z(passUV.add(du))),b=d.sub(z(passUV.sub(du)));
        const weight=t=>smoothstep(.001,.011,t).mul(smoothstep(.015,.06,t).oneMinus());
        shade.addAssign(weight(a).mul(smoothstep(-.009,-.001,b)).add(weight(b).mul(smoothstep(-.009,-.001,a))));
      }
      factor.assign(float(1).sub(min(.42,shade.mul(.134))));
    });
    return factor;
  })();
}
// Shadows and scattering must agree at depth discontinuities. These
// are the main camera's fixed clipping planes, separate from the bow.
function sceneViewDepth(source,pt){
  const k=camera.near/camera.far;
  return float(camera.near).div(max(float(1).sub(source.sample(cameraUV(pt)).r.mul(1-k)),k));
}
function contactShadow(world){
  const source=world.getTextureNode('depth'), res=GRADE_U.uRes;
  const depthAt=pt=>sceneViewDepth(source,pt);
  const ratio=uniform(new THREE.Vector2(1,1)).onRenderUpdate(()=>{
    const tangent=Math.tan(camera.fov*Math.PI/360);
    return ratio.value.set(tangent*camera.aspect,tangent);
  });
  const raw=convertToTexture(Fn(()=>{
    const px=vec2(1).div(res);
    // Pixel centres align even on odd-sized and dynamically scaled targets.
    const anchor=floor(passUV.mul(res)).add(.5).mul(px).toVar();
    const unproject=pt=>{
      const z=depthAt(pt).toVar();
      return vec3(pt.mul(2).sub(1).mul(ratio).mul(z),z).toVar();
    };
    const p=unproject(anchor), z=p.z, sum=float(0).toVar();
    If(z.lessThan(42),()=>{
      const axis=dir=>{
        const r=unproject(anchor.add(dir)).sub(p), l=p.sub(unproject(anchor.sub(dir)));
        return select(abs(r.z).lessThan(abs(l.z)),r,l);
      };
      const dx=axis(vec2(px.x,0)),dy=axis(vec2(0,px.y));
      const normal=normalize(cross(dy,dx).add(vec3(0,0,-1e-10))).toVar();
      const r=clampT(res.y.mul(.56).div(z.mul(ratio.y)),5,62).toVar();
      // Interleaved rotation decorrelates adjacent samples. Keep the pattern
      // stationary during a pause and avoid temporal noise on non-TAA paths.
      const seed=fract(dot(floor(anchor.mul(res).mul(.5)),vec2(.75487767,.5698403)));
      const a=seed.mul(6.283185), turn=vec2(cos(a),sin(a)).toVar();
      for(let i=0;i<12;i++){
        const angle=i*2.399963, rad=(i+.52)/12;
        const cs=Math.cos(angle),sn=Math.sin(angle);
        const dir=vec2(turn.x.mul(cs).sub(turn.y.mul(sn)),turn.x.mul(sn).add(turn.y.mul(cs)));
        const offset=floor(dir.mul(r.mul(rad*rad).add(1.6)).add(.5));
        const q=unproject(anchor.add(offset.mul(px))), v=q.sub(p).toVar();
        const d2=dot(v,v).toVar(), len=sqrt(d2.add(1e-7));
        const falloff=clampT(float(1).sub(d2.mul(.59)),0,1);
        const elev=dot(normal,v).sub(.0012).div(len).sub(.055);
        sum.addAssign(max(0,elev).mul(falloff).mul(falloff));
      }
    });
    const k=clampT(sum.mul(.224),0,.72).mul(smoothstep(20,42,z).oneMinus());
    return vec4(k,min(z,64),0,1);
  })(),null,null,{depthBuffer:false,resolutionScale:.5});
  raw.name='Contact shadows';
  const factor=Fn(()=>{
    const z=min(depthAt(passUV),64), px=vec2(1).div(res);
    const sum=float(0).toVar(), weight=float(0).toVar();
    // Soft bilateral gather. Reject samples behind the frontmost surface.
    for(const [x,y,base] of [[0,0,2],[-1,-1,1],[-1,1,1],[1,-1,1],[1,1,1]]){
      const q=raw.sample(effectUV(passUV.add(px.mul(vec2(x*1.42,y*1.42))))).rg.toVar();
      const dist=abs(z.sub(q.y)).div(z.mul(.022).add(.035));
      const w=float(base).div(dist.mul(dist).add(1));
      sum.addAssign(q.x.mul(w));weight.addAssign(w);
    }
    return float(1).sub(sum.div(max(.96,weight)).mul(CONTACT.strength));
  })();
  return {raw,factor};
}
