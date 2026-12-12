// Neutral, matched views of any embedded GLBs. Run from the game root with Chrome and Playwright.
const fs=require('fs'), path=require('path'), {chromium}=require('playwright');
const [out,...files]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--ignore-gpu-blocklist']});
 try {
  const p=await b.newPage({viewport:{width:800,height:800}});
  p.on('pageerror',e=>console.log(e.message.slice(0,200)));
  const imports=fs.readFileSync('index.html','utf8').match(/<script type="importmap">.*?<\/script>/)[0];
  await p.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.hostname!=='localhost')return r.abort();
    if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:imports+'<body></body>'});
    const file=path.resolve('.'+u.pathname);
    if(u.pathname.startsWith('/vendor/')&&file.startsWith(path.resolve('vendor')+path.sep))return r.fulfill({path:file});
    const m=/^\/(\d+)\.glb$/.exec(u.pathname);
    if(m&&files[m[1]])return r.fulfill({path:path.resolve(files[m[1]])});
    return r.abort();
  });
  await p.goto('http://localhost/');
  await p.evaluate(async()=>{
    const T=await import('three/webgpu');
    const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
    const R=new T.WebGPURenderer({antialias:true});
    R.setSize(800,800); await R.init();
    document.body.append(R.domElement);
    const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,1,.02,40);
    scene.background=new T.Color(0x303946);
    scene.add(new T.HemisphereLight(0xe4f2ff,0x998a83,2.15));
    const key=new T.DirectionalLight(0xffefd6,2.3);key.position.set(2,4,3);scene.add(key);
    const rim=new T.DirectionalLight(0xc2e4ff,2.3);rim.position.set(-4,3,-2);scene.add(rim);
    window.inspectAsset=async(i,lod,view)=>{
      if(!window.source||window.index!==i){
        window.index=i;window.source=await new GLTFLoader().loadAsync('/'+i+'.glb');
      }
      const obj=window.source.scenes[lod];if(!obj)return;
      scene.add(obj);
      const bounds=new T.Box3().setFromObject(obj),center=bounds.getCenter(new T.Vector3());
      const size=bounds.getSize(new T.Vector3()),v=new T.Vector3(...view).normalize();
      cam.position.copy(center).add(v.multiplyScalar(Math.max(size.x,size.y,size.z)*2.48));cam.lookAt(center);
      R.render(scene,cam);await R.backend.device?.queue.onSubmittedWorkDone();
      let tris=0;obj.traverse(m=>{if(m.isMesh)tris+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3});
      scene.remove(obj);
      return {image:R.domElement.toDataURL('image/png').split(',')[1],tris,size:size.toArray()};
    };
  });
  for(let i=0;i<files.length;i++){
    const name=path.basename(files[i],'.glb');
    const views=[[.52,.31,1],[-.52,.31,-1],[1,.26,-.55],[-1,.26,.55]];
    views.push(views[0],views[0]); // compare LOD1 and LOD2 at the same angle
    for(let j=0;j<views.length;j++){
      const s=await p.evaluate(([i,j,v])=>window.inspectAsset(i,j>=4?j-3:0,v),[i,j,views[j]]);
      if(!s)break;
      if(j===0)console.log(name,s.tris,s.size.map(n=>n.toFixed(3)));
      fs.writeFileSync(path.join(out,name+'-'+j+'.png'),Buffer.from(s.image,'base64'));
    }
  }
 }finally{await b.close()}
})();
