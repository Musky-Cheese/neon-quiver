// node tools/pack-ground.cjs path/to/sources
// Poly Haven CC0, 1k JPG. Input folders contain Diffuse.jpg, nor_gl.jpg,
// AO.jpg and Rough.jpg. https://polyhaven.com/a/leafy_grass (Charlotte
// Baglioni), https://polyhaven.com/a/forrest_ground_01 (Rob Tuytel).
const path=require('node:path'), sharp=require('sharp');
const assert=require('node:assert/strict');
const sources=['leafy_grass','forrest_ground_01'];
const base=process.argv[2]||path.join(__dirname,'..','textures_src');
async function pack(){
  for(const [name,w,q,file] of [['albedo',1024,78,'Diffuse'],['normal',1024,81,'nor_gl'],['orm',512,77]]){
    const layers=[];
    for(const src of sources){
      const load=async (slot,grey=false)=>{
        let buf=sharp(path.join(base,src,slot+'.jpg')).resize(w,w);
        if(grey)buf=buf.greyscale();
        const data=await buf.raw().toBuffer();
        assert.equal(data.length,w*w*(grey?1:3));
        return data;
      };
      if(file)layers.push(await load(file));
      else{
        const ao=await load('AO',true), rough=await load('Rough',true);
        const data=Buffer.alloc(w*w*3);
        for(let i=0;i<ao.length;i++){
          data[i*3]=ao[i]; data[i*3+1]=rough[i]; data[i*3+2]=128;
        }
        layers.push(data);
      }
    }
    const dst=path.join(__dirname,'..','textures','ground-'+name+'.webp');
    const out=await sharp(Buffer.concat(layers),{raw:{width:w,height:w*layers.length,channels:3}})
      .webp({quality:q,effort:5,smartSubsample:true}).toFile(dst);
    console.log(name,out.size);
  }
}
pack().catch(e=>{console.error(e);process.exitCode=1});
