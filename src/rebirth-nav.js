// A local half-metre field around stacked streets. Nodes at the same XZ are
// distinct. Link only adjacent floors within a step, never through a ceiling.
// Outside each rectangle the original city flow field remains authoritative.
class FloorField {
  constructor(x0, z0, x1, z1) {
    this.x0=x0; this.z0=z0; this.w=(x1-x0)*2; this.h=(z1-z0)*2;
    const w=this.w, n=w*this.h;
    const head=this.head=new Int32Array(n).fill(-1);
    const cell=[], height=[], next=[];
    for(let c=0;c<n;c++){
      const x=x0+.25+(c%w)*.5,z=z0+.25+Math.floor(c/w)*.5;
      const [boxes,circles]=worldCandidates(x-.42,x+.42,z-.42,z+.42);
      const levels=[0], obstacles=[];
      for(const b of boxes){
        if(x<b.x0-.38||x>b.x1+.38||z<b.z0-.38||z>b.z1+.38)continue;
        obstacles.push(b);
        if(b.walkable&&x>=b.x0&&x<=b.x1&&z>=b.z0&&z<=b.z1&&!levels.includes(b.y1)) levels.push(b.y1);
      }
      level: for(const y of levels){
        for(const b of obstacles){
          if(b.y0>y+2.2||b.y1<=y+.015)continue;
          if(b.walkable && b.y1-y<.46 && (x<b.x0||x>b.x1||z<b.z0||z>b.z1))continue;
          continue level;
        }
        for(const a of circles)if(a.h>y+.33&&(x-a.x)**2+(z-a.z)**2<(a.r+.38)**2)continue level;
        next.push(head[c]);head[c]=height.length;cell.push(c);height.push(y);
      }
    }
    this.next=Int32Array.from(next);this.cell=Int32Array.from(cell);this.height=Float32Array.from(height);
    const count=cell.length, edges=this.edges=new Int32Array(count*8).fill(-1);
    for(let i=0;i<count;i++){
      const c=cell[i], x=c%w;
      for(let d=0;d<8;d++){
        const a=x+NB_DI[d],k=c+NB_DI[d]+NB_DJ[d]*w;
        if(a<0||a>=w||k<0||k>=n)continue;
        // Diagonal shortcuts must have both cardinal neighbours on this level.
        if(d>=4&&(edges[i*8+(NB_DI[d]>0?0:1)]<0||edges[i*8+(NB_DJ[d]>0?2:3)]<0))continue;
        for(let j=head[k];j>=0;j=next[j])if(Math.abs(height[i]-height[j])<.455){
          if(d>=4&&Math.abs(height[i]-height[j])>.25)continue;
          edges[i*8+d]=j;break;
        }
      }
    }
    this.q=new Int32Array(count);this.parent=new Int32Array(count).fill(-1);
    this.cost=new Uint16Array(count);this.goal=-1;
  }
  contains(x,z){return x>=this.x0&&z>=this.z0&&x<this.x0+this.w*.5&&z<this.z0+this.h*.5}
  nearest(x,y,z){
    const fx=(x-this.x0)*2-.5,fz=(z-this.z0)*2-.5;
    let best=-1,score=32;
    for(let r=0;r<=4;r++){
      for(let j=Math.max(0,Math.round(fz)-r);j<=Math.min(this.h-1,Math.round(fz)+r);j++)
        for(let i=Math.max(0,Math.round(fx)-r);i<=Math.min(this.w-1,Math.round(fx)+r);i++){
          for(let k=this.head[i+j*this.w];k>=0;k=this.next[k]){
            const d=(i-fx)**2+(j-fz)**2+6*(this.height[k]-y)**2;
            if(d<score){best=k;score=d}
          }
        }
      if(score<(r+.5)**2)break;
    }
    return best;
  }
  flood(x,y,z){
    const start=this.nearest(x,y,z);
    if(start===this.goal)return;
    this.goal=start;const {q,parent,cost,edges}=this;parent.fill(-1);
    if(start<0)return;
    q[0]=parent[start]=start;cost[start]=0;
    for(let a=0,b=1;a<b;a++){
      const k=q[a];
      for(let d=0;d<8;d++){
        const v=edges[k*8+d];
        if(v<0||parent[v]>=0)continue;
        q[b++]=v;parent[v]=k;cost[v]=cost[k]+1;
      }
    }
  }
  steer(z,out){
    if(!this.contains(z.x,z.z))return false;
    let k=this.nearest(z.x,z.y,z.z);
    if(k<0||this.parent[k]<0||k===this.goal)return false;
    z.pathMetres=this.cost[k]*.5;
    // A short look-ahead keeps momentum on the stairs without cutting corners.
    for(let a=0;a<3;a++)k=this.parent[k];
    const c=this.cell[k];out[0]=this.x0+.25+(c%this.w)*.5;
    out[1]=this.z0+.25+Math.floor(c/this.w)*.5;return true;
  }
}

const FLOOR_NAV={fields:[], active:null};
function buildFloorNav(){
  FLOOR_NAV.fields=[new FloorField(-140,-35,-68,37), new FloorField(-140,56,-55,152),
    new FloorField(-60,-215,60,-109), new FloorField(108,66,169,105),
    new FloorField(201,119,227,144), new FloorField(-14,204,14,227)];
}
function updateFloorNav(x,z){
  const f=FLOOR_NAV.active=FLOOR_NAV.fields.find(q=>q.contains(x,z));
  if(f)f.flood(x,PLAYER.y||0,z);
}
function drawUpperMap(hx,s){
  const f=FLOOR_NAV.active;
  if(!f||PLAYER.y<.55)return;
  // Show the current storey in turquoise over the muted street map.
  hx.fillStyle='rgba(61,175,180,.72)';
  for(const b of WORLD.boxes){
    if(!b.walkable||Math.abs(b.y1-PLAYER.y)>1.15)continue;
    hx.fillRect((b.x0-PLAYER.x)*s,(b.z0-PLAYER.z)*s,(b.x1-b.x0)*s,(b.z1-b.z0)*s);
  }
  hx.fillStyle='rgba(10,20,35,.86)';
  for(const b of WORLD.boxes)if(b.y0<PLAYER.y+1.8&&b.y1>PLAYER.y+.4&&!b.walkable)
    hx.fillRect((b.x0-PLAYER.x)*s,(b.z0-PLAYER.z)*s,Math.max(.85,(b.x1-b.x0)*s),Math.max(.85,(b.z1-b.z0)*s));
}
