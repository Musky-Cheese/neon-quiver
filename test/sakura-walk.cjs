// The opening pose of each chapter is the only position assignment.
// Walk with WASD through actual movement, friction, contact, weather and nav.
const fs=require('node:fs'),path=require('node:path');
module.exports=async(p,save)=>{
 const out=process.argv[2],film=!!process.env.FILM;
 for(const route of process.env.ROUTES?.split(',')||['house','lake','bridge']){
  if(film)fs.mkdirSync(path.join(out,route),{recursive:true});
  await p.evaluate(route=>{
    const N=NQ,S=N.sakura,P=N.PLAYER;
    const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
    const start=route==='house'?[0,204,Math.PI,.106]:route==='lake'?[-13.15,200.95,-.13,-.14]:[0,150,3.14,-.021];
    resetScene(start);N.setTheme(route==='bridge'?'noir':'neon');
    if(route!=='bridge')Object.assign(N.WX,{forced:'dry',state:'dry',wet:.11,wind:.15,precip:0,snow:0,cover:0});
    const trail=[S.trail[0],...S.trail.slice(1).reverse()];
    const near=pt=>trail.reduce((best,p,i)=>d(pt,p)<d(pt,trail[best])?i:best,0);
    const deck=near([10,309]),end=near([16,232]);
    const points=route==='lake'?
      [[-15.72,205],...S.links[0].slice(0,-1),[-16,232,'vista'],...trail.slice(1,deck),[10,308.9],[10,304],[10,298.15,'deck'],[10,304],[10,308.9],...trail.slice(deck+1,end+1),...S.links[1].slice(0,-1).reverse()]:
      route==='house'?[[0,210],[0,214,'entry'],[0,216],[2.83,216.45,'hearth'],[2.94,219.5,'pot'],[2.9,221.56],[0,221.8],[-2.9,221.56,'room'],[-2.9,216.6],[0,216,'door'],[0,211],[0,207]]:
      [[0,155],[0,158.5,'river'],[0,163],[0,171],[0,179],[-.05,189],[-1.3,191.75,'pond'],[-5,191.96],[-10,191.98],[-16,192],[-19,192],[-21,195],[-19.7,198.9,'lamps']];
    const stops={vista:[-2.68,.008,74],deck:[.22,.035,64],entry:[Math.PI,-.107,37],hearth:[2.45,-.32,47],
      pot:[1.41,-.396,54],room:[-.9,-.165,48],door:[0,-.013,21],river:[1.48,-.256,65],pond:[1.52,-.171,53],lamps:[-.88,-.247,62]};
    let index=0,hold=route==='lake'?55:21,since=0,last,metres=0,frames=0,stop=null,mark=[];
    const clamp=(x,k)=>Math.max(-k,Math.min(k,x));
    const turn=x=>Math.atan2(Math.sin(x),Math.cos(x));
    window.walkFrame=()=>{
      const me=[P.x,P.z];N.INPUT.keys={};
      let target=points[index],next=target;
      if(target&&d(target,me)<(target[2]?.35:.53)&&hold===0){
        if(target[2]){hold=stops[target[2]][2];stop=stops[target[2]];mark.push([target[2],frames]);}
        index++;since=0;target=points[index];
      }
      let yaw=P.yaw,pitch=P.pitch;
      if(hold>0){
        if(stop)[yaw,pitch]=stop;
        hold--;
      }else if(target){
        const a=Math.atan2(P.x-target[0],P.z-target[1]);
        for(let i=index+1;i<points.length;i++){
          next=points[i];if(next[2]||d(next,me)>5.4)break;
        }
        yaw=Math.atan2(P.x-next[0],P.z-next[1]);pitch=-.066;
        if(route==='house'){
          if(P.z<213.4 && index<3)pitch=.106;
          if(index>=3&&index<=8){yaw=Math.atan2(P.x,P.z-219.17);pitch=-.274;}
          if(index>=9){yaw=0;pitch=-.126;}
        }
        if(route==='lake'){
          if(P.z<231&&P.x<0){yaw=Math.PI;pitch=-.018;}
          else if(P.z>296&&Math.abs(P.x-10)<1.37&&index>deck-2&&index<deck+23){yaw=0;pitch=-.038;}
          else if(P.z>233){
            const inward=Math.atan2(P.x,P.z-269);
            yaw+=clamp(turn(inward-yaw),1.57)*(.46+.32*Math.sin(frames*.032));
            pitch=-.047+.044*Math.sin(frames*.023);
          }
        }
        if(route==='bridge'&&P.z>189){yaw=1.56;pitch=-.14;}
        const moving=Math.abs(turn(yaw-P.yaw))<1.03||since>18;
        if(moving&&(route!=='house'||frames%3!==0)){
          const angle=Math.round(turn(a-P.yaw)*4/Math.PI)*Math.PI/4;
          if(Math.cos(angle)>.39)N.INPUT.keys.KeyW=true;
          if(Math.cos(angle)<-.39)N.INPUT.keys.KeyS=true;
          if(Math.sin(angle)>.39)N.INPUT.keys.KeyA=true;
          if(Math.sin(angle)<-.39)N.INPUT.keys.KeyD=true;
        }
        if(++since>137)throw Error(JSON.stringify({route,index,target,me,y:P.y,frames,yaw:P.yaw}));
      }else return null;
      P.yaw+=clamp(turn(yaw-P.yaw)*.123,.071);P.pitch+=clamp((pitch-P.pitch)*.14,.024);
      N.run(3,1/72);
      if(S.inside(S.deep,P.x,P.z))throw Error('Inside deep water on '+route);
      const step=Math.hypot(P.x-me[0],P.z-me[1]);
      if(step>.35)throw Error('Discontinuous step '+step);
      metres+=step;frames++;
      last=[frames,P.x,P.z,P.y,P.yaw,P.pitch,metres,index];
      return last;
    };
    window.walkReport=()=>({route,frames,metres,mark,last,points:points.length,programs:N.renderer.info.memory.programs});
    for(let j=0;j<9;j++)N.renderOnce();
  },route);
  if(film){
    let i=0;
    for(;;){
      const img=await p.evaluate(()=>{if(!walkFrame())return null;NQ.renderOnce();return snap()});
      if(!img)break;
      fs.writeFileSync(path.join(out,route,String(i++).padStart(5,'0')+'.jpg'),Buffer.from(img,'base64'));
    }
  }else await p.evaluate(()=>{while(walkFrame()){}});
  const report=await p.evaluate(()=>walkReport());
  console.log(route,report.last,report.points);save(route+'-walk',report);
 }
};
