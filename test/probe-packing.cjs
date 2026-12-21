// Ensure that the 64px faces and all roughness bands of all 240 views
// fit without aliasing. Keep the baker in lockstep with reflectionTile().
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('src/reflections.js','utf8'),sites=require('../baked/reflections/sites.json');
const {tile,w,h}=vm.runInNewContext(src.slice(0,src.indexOf('const REFLECT='))+
  '({tile:reflectionTile,w:REF_W,h:REF_H})',{REF_SITES:sites});
assert.equal(sites.length,240);
assert.equal(w,1536);assert.equal(h,3456);
const used=new Uint8Array(w*h);
let pixels=0;
for(const [i,s] of sites.entries()){
  const [x,y]=tile(i);
  assert.ok(s.slice(1).every(Number.isFinite));
  for(const [offset,size] of [[0,64],[128,32],[192,16],[224,16]]){
    if(size===64&&i>=96)continue;
    assert.ok(x>=0&&x+3*size<=w&&y+offset>=0&&y+offset+2*size<=h);
    for(let j=0;j<2*size;j++){
      const k=(y+offset+j)*w+x;
      for(let t=k;t<k+3*size;t++){
        if(used[t])throw Error('Overlapping probes '+i+' and '+(used[t]-1));
        used[t]=i+1;pixels++;
      }
    }
  }
}
assert.equal(pixels,96*33792+144*9216);
assert.ok(pixels/(w*h)>.86);
assert.ok(sites.length<256,'One byte per address');
// Each remaining 48x64 strip has a two-pixel gutter. Verify every byte
// on both sides of every seam independently of the baker's tile loop.
const {tileAddress,packLevel,filterLevels}=require('../tools/photoreal/elevations.cjs');
const data=Buffer.alloc(w*h*3);
const v=(f,m,x,y)=>[(x+y*13+f*7)%256,(y+x*5+f*17)%256,17*f+19*m+1];
let area=0;
for(let f=0;f<4;f++)for(let m=0;m<4;m++){
  const width=352>>m,height=300>>m;
  const img=Buffer.alloc(3*width*height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)img.set(v(f,m,x,y),(y*width+x)*3);
  packLevel(data,f,m,img,width,height);
  const cols=8>>m,rows=Math.ceil(height/60);
  for(let ty=0;ty<rows;ty++)for(let tx=0;tx<cols;tx++){
    const slot=f*57+[0,40,52,56][m]+ty*cols+tx;
    const [a,b]=tileAddress(slot),j=slot>>4;
    assert.deepEqual([a,b],[slot%16*96+48,j<12?j*256+192:(j-12)*128+3136]);
    assert.ok(a+48<=w&&b+64<=h);
    for(let dy=0;dy<64;dy++)for(let dx=0;dx<48;dx++){
      const dst=(b+dy)*w+a+dx;
      assert.equal(used[dst],0);
      used[dst]=255;area++;
      const x=Math.max(0,Math.min(width-1,44*tx+dx-2));
      const y=Math.max(0,Math.min(height-1,60*ty+dy-2));
      const rgb=v(f,m,x,y);
      for(let c=0;c<3;c++)assert.equal(data[3*dst+c],rgb[c]);
    }
  }
}
assert.equal(area,228*48*64);
assert.equal(w*h-pixels-area,12*48*64);
const raw=Buffer.alloc(3*352*3*300*3);
// A bright red column for every eight and half green, with level blue.
// Linear light preserves equal total power through all four footprints.
for(let y=0;y<900;y++)for(let x=0,j=y*1056*3;x<1056;x++,j+=3){
  raw[j]=x%8===4?240:0;raw[j+1]=y%2===0?190:0;raw[j+2]=22;
}
for(const {rgb,w:width,h:height,lod} of filterLevels(raw,352,300)){
  assert.deepEqual([width,height],[352>>lod,300>>lod]);
  const sum=[0,0,0];
  for(let i=0;i<rgb.length;i++)sum[i%3]+=rgb[i]**3;
  for(const [c,mean] of [120,Math.cbrt(.5)*190,22].entries())
    assert.ok(Math.abs(Math.cbrt(sum[c]/(width*height))-mean)<.67);
}
console.log({cameras:sites.length,elevations:4,pixels:area+pixels,width:w,height:h,used:(pixels+area)/(w*h)});
