// Exercise the actual canvas paths in reticle space, including a rotated
// player. One filled point should face the bearing of each committed attack.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = fs.readFileSync('src/threats.js','utf8');
const player = {x:2,z:3,yaw:0}, attackers=[], game={playT:42};
let projection, angle, points, arrows;
const warn = new Function('PLAYER','ZOMBIES','GAME','clamp','toScreen',
  source+'\nreturn warnOffscreen;')(player,attackers,game,(x,a,b)=>Math.min(b,Math.max(a,x)),()=>projection);
const context={
  save(){},restore(){},translate(){},rotate(a){angle=a},
  beginPath(){points=[]},closePath(){},stroke(){},
  moveTo(x,y){points.push([x,y])},lineTo(x,y){points.push([x,y])},
  fill(){arrows.push({angle,points})}
};
function draw(){
  arrows=[];
  warn(context,640,360,1280,720);
  return arrows;
}
for(const yaw of [0,1.23,-2.6]){
  player.yaw=yaw;
  const c=Math.cos(yaw),s=Math.sin(yaw);
  for(const [right,rear] of [[1,0],[-1,0],[0,1],[.6,.8],[-.6,-.8]]){
    const z={x:2+3*(right*c+rear*s),z:3+3*(rear*c-right*s),y:0,scale:1,
      type:'walker',moveName:'rake',atkT:.16};
    attackers[0]=z;
    projection=null;
    const [cue]=draw();
    assert.ok(Math.abs(Math.cos(cue.angle)-right)<1e-6);
    assert.ok(Math.abs(Math.sin(cue.angle)-rear)<1e-6);
    const tips=cue.points.filter(([x])=>x===Math.max(...cue.points.map(p=>p[0])));
    assert.equal(tips.length,1);
    assert.equal(tips[0][1],0);
    projection=[620,330,3];assert.equal(draw().length,0);
    projection=null;z.hitDone=true;assert.equal(draw().length,0);
    z.hitDone=false;z.dead=true;assert.equal(draw().length,0);
    z.dead=false;z.moveName=null;assert.equal(draw().length,0);
  }
}
console.log('Threat bearings and suppression passed');
