// Millimetres from the same reference frame as the face measurements.
// Project cloth onto the bind pose. A spatial index keeps lookups local.
// Rigid fittings take a single tangent frame and one set of skin weights.
// No per-frame work and no new draw calls or textures.
function fitWardrobe(name,geo,X,Y,Z,extra,vertex,primary,detail){
  if(name==='boss'||name==='climber')return;
  const {position,normal,skinIndex,skinWeight}=geo.attributes;
  const src=geo.index.array,cell=32,bins=new Map();
  const cx=new Float32Array(position.count),cy=new Float32Array(position.count),cz=new Float32Array(position.count);
  for(let i=0;i<cx.length;i++){cx[i]=X(i);cy[i]=Y(i);cz[i]=Z(i)}
  const div=v=>Math.floor(v/cell);
  for(let j=0;j<src.length;j+=3){
    const a=src[j],b=src[j+1],c=src[j+2];
    const y0=Math.min(cy[a],cy[b],cy[c]),y1=Math.max(cy[a],cy[b],cy[c]);
    if(y1< -415||y0>325)continue;
    const x0=Math.min(cx[a],cx[b],cx[c]),x1=Math.max(cx[a],cx[b],cx[c]);
    if(x1< -205||x0>205)continue;
    const det=(cx[b]-cx[a])*(cy[c]-cy[a])-(cx[c]-cx[a])*(cy[b]-cy[a]);
    if(Math.abs(det)<1.e-4)continue;
    for(let v=div(y0);v<=div(y1);v++)for(let u=div(x0);u<=div(x1);u++){
      const key=(v+128)*256+u;
      if(!bins.has(key))bins.set(key,[]);
      bins.get(key).push(j,1/det);
    }
  }
  const ivory=[.557,.496,.372],aluminium=[.4,.411,.394],brass=[.486,.252,.083];
  const rubber=[.014,.012,.011],oil=[.041,.034,.029],steel=[.126,.124,.123],indigo=[.019,.078,.105];
  const bloodOrange=[.398,.101,.019],umber=[.136,.057,.019];
  const tint=(c,m)=>[c[0]*m,c[1]*m,c[2]*m];
  let face=1,part=0,frame,idx=primary;
  function sample(x,y){
    const bucket=bins.get((div(y)+128)*256+div(x));
    let best=-Infinity,at=-1,r=0,s=0;
    for(let j=0;j<(bucket?.length||0);j+=2){
      const k=bucket[j],a=src[k],b=src[k+1],c=src[k+2],area=bucket[j+1];
      const qx=x-cx[a],qy=y-cy[a];
      const u=(qx*(cy[c]-cy[a])-qy*(cx[c]-cx[a]))*area;
      if(u<-.0001||u>1.0001)continue;
      const v=(qy*(cx[b]-cx[a])-qx*(cy[b]-cy[a]))*area;
      if(v<-.0001||u+v>1.0001)continue;
      const z=(cz[a]*(1-u-v)+cz[b]*u+cz[c]*v)*face;
      if(z>best){best=z;at=k;r=u;s=v}
    }
    if(at<0)return null;
    const w=new Map();let nx=0,ny=0;
    for(let h=0;h<3;h++){
      const a=src[at+h],m=[1-r-s,r,s][h];
      nx+=normal.getX(a)*m;ny+=normal.getY(a)*m;
      for(let j=0;j<4;j++){
        const weight=skinWeight.getComponent(a,j)*m;
        if(weight<=.00001)continue;
        const bone=skinIndex.getComponent(a,j);
        w.set(bone,(w.get(bone)||0)+weight);
      }
    }
    const joints=[...w.entries()].sort((a,b)=>b[1]-a[1]).slice(0,4);
    const total=joints.reduce((v,e)=>v+e[1],0);
    for(const e of joints)e[1]/=total;
    return {x,y,z:best,nx,ny,joints};
  }
  function point(x,y,d,col,tag,sx=0,sy=0,flex=0){
    const f=frame||sample(x,y);
    if(!f)return -1;
    const z=f.z+d-(frame?(x-f.x)*f.nx+(y-f.y)*f.ny:0);
    const a=vertex(x,y,z*face,f.nx+sx,f.ny+sy,face,col,tag,0,part,0,flex);
    const j=extra.skinWeight.length-4;
    for(let i=0;i<4;i++){
      const b=f.joints[i];
      extra.skinIndex[j+i]=b?b[0]:0;extra.skinWeight[j+i]=b?b[1]:0;
    }
    return a;
  }
  function fixed(x,y,nx,ny,build){
    frame=sample(x,y);
    if(!frame)return;
    frame.nx=nx;frame.ny=ny;
    build();frame=null;
  }
  const tri=(a,b,c)=>{
    if(a>=0&&b>=0&&c>=0)face>0?idx.push(a,b,c):idx.push(a,c,b);
  };
  function patch(nx,ny,build){
    let last=[];
    for(let v=0;v<=ny;v++){
      const row=[];
      for(let u=0;u<=nx;u++){
        const a=build(u/nx,v/ny,u,v);row.push(a);
        if(u&&v){
          tri(last[u-1],last[u],a);
          tri(last[u-1],a,row[u-1]);
        }
      }
      last=row;
    }
  }
  // A welt or strap can follow a sequence of anchors. Roll the normals
  // across the edges so even a narrow trim catches glancing light.
  function strip(coords,width,d,col,tag=7){
    const broad=width>=7,steps=broad?3:2;
    for(let i=1;i<coords.length;i++){
      const [x,y]=coords[i-1],[a,b]=coords[i],len=Math.hypot(a-x,b-y);
      const nx=-(b-y)/len,ny=(a-x)/len;
      patch(frame?1:Math.ceil(len/15),steps,(u,v,k,j)=>{
        const m=broad?[0,.16,.84,1][j]:v,e=j===0?-1:j===steps?1:0;
        const lift=e?0:Math.min(.17*width,1.44);
        return point(lerp(x,a,u)+nx*width*(m-.5),lerp(y,b,u)+ny*width*(m-.5),d+lift,
          e?tint(col,.67):col,tag,nx*e*.8,ny*e*.8);
      });
    }
  }
  function plate(x,y,w,h,d,col,tag=8,turn=0,bevel=0){
    const si=Math.sin(turn),co=Math.cos(turn);
    const cuts=bevel?[0,.095,.905,1]:[0,1];
    patch(cuts.length-1,cuts.length-1,(u,v,i,j)=>{
      const a=(cuts[i]-.5)*w,b=(cuts[j]-.5)*h;
      const nx=bevel*(i===0?-1:i===3?1:0),ny=bevel*(j===0?-1:j===3?1:0);
      const edge=nx||ny;
      return point(x+a*co-b*si,y+a*si+b*co,d+(edge?0:bevel),
        edge?tint(col,.59):col,tag,nx,ny);
    });
  }
  // Profiles are [radius, protrusion, linear colour, material]. The first
  // ring sinks into the scanned surface. The final ring closes the cap.
  function lathe(x,y,rings,n=14){
    const end=rings.length-1;
    patch(n,end,(u,v,i,j)=>{
      const [r,d,c,t]=rings[j],a=u*TAU,cs=Math.cos(a),sn=Math.sin(a);
      const [r0,z0]=rings[Math.max(0,j-1)],[r1,z1]=rings[Math.min(end,j+1)];
      const slope=clamp((z1-z0)/Math.max(.01,r0-r1),-1.8,2.8);
      return point(x+r*cs,y+r*sn,d,c,t,slope*cs,slope*sn);
    });
  }
  function stud(x,y,d,r,c=brass){
    lathe(x,y,[[r,d,tint(c,.34),8],[r*.7,d+r*.44,c,8],[0,d+r*.58,c,8]],8);
  }
  if(name==='walker'){
    // Welts, pocket lip, worn access pass and spring clip.
    for(const k of [-1,1]){
      const path=[[k*85,25],[k*114,-37],[k*92,-53],[k*118,-66],[k*92,-173],[k*84,-214]];
      strip(path,10,3.5,[.023,.021,.023]);
      strip(path,2,5.7,[.064,.059,.057]);
    }
    strip([[92,-88],[162,-80]],11,3.6,[.034,.03,.03]);
    fixed(125,-130,.365,.141,()=>{
      const card=(x,y,w,h,d,c,tag=7,bevel=0)=>plate(125+x-y*.122,-130+y+x*.122,w,h,d,c,tag,.121,bevel);
      card(0,0,57,81,9,oil,7,1);card(0,-1,52,74,11,tint(ivory,.69));
      card(0,30,52,13,11.6,indigo);card(0,-26,52,6,11.7,bloodOrange);
      card(-13,4,18,24,11.9,steel);
      card(-13,-3,13,8,12.4,oil);card(-13,7,9,12,12.54,oil);
      card(0,46,10,28,12.5,rubber,7,1);
      card(0,51,12,11,14,aluminium,8,.85);
      idx=detail;
      for(let i=0;i<4;i++)card(10,13-i*5,19-(i%3)*3,1.65,12.5,oil);
      for(let i=0;i<13;i++)card(-18+i*3,-16,i%4===1?2.2:1.12,6,12.3,oil);
      card(-5,30,29,3.4,12.2,ivory);
      stud(120,-91,14,3.7,steel);
    });
    idx=primary;
    fixed(6,-178,.05,.04,()=>{
      plate(3,-178,51,6,4,steel,8,-.072,.85);
      plate(3,-177,49,2,5.2,aluminium,8,-.072);
    });
  }
  if(name==='walker_dock'){
    // Vest piping, retroreflective tape and a scratched helmet light.
    for(const k of [-1,1]){
      strip([[k*114,16],[k*96,-43],[k*97,-144],[k*83,-217],[k*109,-326]],5,5,umber);
      strip([[k*173,7],[k*176,-48],[k*164,-134],[k*148,-208]],16,5,[.259,.267,.216],9);
    }
    part=5;
    strip([[-80,273],[-45,268],[0,265],[45,269],[80,273]],21,2.87,[.024,.019,.014]);
    strip([[-78,278],[-45,274],[0,271],[45,275],[78,278]],2.6,4.59,[.178,.126,.057]);
    fixed(0,266,0,.227,()=>{
      lathe(0,266,[[24,-16,oil,8],[24,1,rubber,8],[19,2,rubber,8]],14);
      plate(0,265,70,42,1,rubber,7,0,1.31);
      plate(0,266,66,34,3,oil,8,0,.96);
      for(const k of [-1,1]){
        plate(27*k,265,10,24,5,steel,8,0,1);
        stud(k*27,265,6,3.45);
      }
      lathe(0,266,[[21,1,oil,8],[20,12,steel,8],[19,14,aluminium,8],[16,14,oil,8],[15,12,rubber,8]],18);
      lathe(0,266,[[15,12,[.034,.049,.054],10],[10,13,[.204,.217,.224],10],[4,15,oil,10],[0,15,ivory,10]],18);
    });
    part=0;face=-1;
    for(const k of [-1,1])strip([[k*174,9],[k*152,-120],[k*127,-244]],21,3.5,[.258,.262,.203],9);
    strip([[-145,-262],[-47,-268],[56,-269],[143,-263]],18,3.7,[.236,.243,.214],9);
    face=1;
  }
  if(name==='walker_vendor'){
    const c=[.218,.16,.117];
    strip([[-90,-48],[-28,-56],[32,-58],[109,-49]],12,4,c);
    for(const [x,y] of [[-85,-49],[96,-48]])stud(x,y,6.2,7,brass);
    strip([[-5,-118],[82,-126],[85,-211],[5,-202],[-5,-118]],4,4,c);
    strip([[-6,-125],[83,-133]],12,5,[.133,.094,.071]);
    fixed(55,-103,.117,.54,()=>{
      plate(55,-106,9,50,6.6,indigo,7,.034,.73);
      plate(54,-86,10,11,8.1,steel,8,.034,.6);
      plate(52,-107,3,34,9,aluminium,8,.034,.55);
      plate(36,-109,6,38,6.8,bloodOrange,7,.194,.54);
      plate(33,-92,6,5,8,rubber,7,.194);
    });
    idx=detail;
    for(let j=0;j<13;j++){
      const x=6+j*6;
      strip([[x,-200-.105*x],[x+3,-200.3-.105*x]],1.2,5.6,ivory);
    }
  }

  if(name==='runner'||name==='spitter'){
    // Tarnished zip teeth and a pull hanging below the open collar.
    const hoodie=name==='runner',c=hoodie?steel:[.18,.15,.084];
    for(const k of [-1,1]){
      const path=hoodie?[[k*77,21],[k*53,-48],[k*32,-107],[k*5,-165],[k*6,-276]]:
        [[k*139,-8],[k*119,-89],[k*119,-171],[k*123,-249],[k*132,-307]];
      strip(path,7,3.5,oil);strip(path,2.6,5.1,c,8);
      idx=detail;
      for(let j=1;j<path.length;j++){
        const [x0,y0]=path[j-1],[x1,y1]=path[j];
        for(let y=y0-3;y>y1;y-=7){
          const x=lerp(x0,x1,(y-y0)/(y1-y0));
          plate(x-k*1.6,y,3.6,2.49,6.4,aluminium,8,.28*k);
        }
      }
      idx=primary;
    }
    const x=hoodie?0:120,y=hoodie?-164:-115;
    fixed(x,y,hoodie?0:.21,.084,()=>{
      plate(x,y,13,18,6,steel,8,0,1.2);
      plate(x-2,y-11,8,28,8,aluminium,8,-.16,.8);
      plate(x-3,y-17,4,9,9,oil,7,-.16);
    });
    if(!hoodie)fixed(157,-122,.641,.067,()=>{
      plate(157,-122,51,31,7,oil,7,-.08,.79);
      for(let i=0;i<3;i++)plate(149+i*9,-122-i,4,21,8.5,[.464,.306,.086],9,-.423);
    });
  }
  if(name==='runner'){
    // Uneven lengths and a missing aglet. Both drawcords share the
    // hood's bind weights at the eyelet and gain inertia toward the tip.
    for(const k of [-1,1]){
      const x=k*74,y=-21,len=k===1?82:124;
      fixed(x,y,k*.37,.08,()=>{
        lathe(x,y,[[8,0,oil,7],[7,4,steel,8],[5.5,5,aluminium,8],[4.5,4,rubber,7],[0,4,rubber,7]],10);
      });
      const at=t=>[x-k*(7*t+Math.sin(t*2.84)*5),y-len*t];
      const cord=(i,j,radius,c,n)=>{
        patch(n,3,(u,v,a,b)=>{
          const t=lerp(i,j,u),[xx,yy]=at(t),e=[-1,-.55,.55,1][b];
          const d=6.3+Math.sin(t*2.017)*7.69+radius*Math.sqrt(1-e*e);
          return point(xx+e*radius,yy,d,tint(c,b===0||b===3?.49:1),7,e*1.1,0,t*.79);
        });
      };
      cord(0,.93,2.85,[.073,.061,.054],12);
      if(k===1)cord(.93,1,3.25,tint(ivory,.63),2);
      else cord(.93,.993,2.17,oil,2);
      idx=detail;
      for(let i=1;i<16;i++)cord(i*.056,i*.056+.011,2.97,steel,1);
      idx=primary;
      // Reflective seam at the shoulder gives the banking silhouette
      // a readable lateral cue as it crosses a lit shop front.
      strip([[k*92,14],[k*136,-8],[k*152,-26],[k*149,-58],[k*142,-95]],6,3,oil);
      strip([[k*95,13],[k*132,-7],[k*148,-26],[k*145,-52]],2.7,5,tint(ivory,.45),9);
    }
  }
  if(name==='brute'){
    part=5;
    // Rolled respirator rims and recessed aluminium intake grids.
    for(const k of [-1,1]){
      const x=k*66;
      fixed(x,119,k*.337,.067,()=>{
        lathe(x,119,[[33,-15,oil,8],[33,1,oil,8],[31,6,steel,8],[29,7,aluminium,8],
          [27,6,steel,8],[25,3,rubber,8],[23,3.4,rubber,8],[0,3.4,[.005,.004,.004],8]],18);
        for(let j=-3;j<=3;j++){
          const dy=j*6,w=2*Math.sqrt(23.5*23.5-dy*dy);
          plate(x,119+dy,w,3,4,steel,8,0,.67);
        }
        plate(x,119,5,48,5,oil,8,0,1.03);
      });
      part=0;
      fixed(125*k,-16,.164*k,-.27,()=>{
        plate(125*k,-16,64,42,7,oil,7,-k*.173,1);
        for(const i of [-1,1]){
          plate(125*k+3*i*k,-16+i*16,64,6,9,steel,8,-k*.173,1);
          plate(125*k+29*i,-16-i*k*5,6,34,9,steel,8,-k*.173,1);
        }
        plate(125*k,-16,41,32,10,[.034,.029,.022],7,-k*.173,1.2);
      });
      part=5;
    }
    part=0;
    // Civil response carrier. Let the webbing drape across the scan, with
    // each bar-tack and the elastic edge following the local skin weights.
    // Only the mic and the buckle hardware use a rigid tangent frame.
    const web=[.037,.043,.042],edge=[.085,.083,.067],body=[.021,.026,.028];
    for(const side of [-1,1]){
      const x=125*side;
      const route=[[x+side*9,46],[x,-6],[x-side*11,-70],[x-side*19,-132],[x-side*9,-206]];
      strip(route,34,4.5,web);
      strip(route,26,6.4,body);
      for(const h of [-1,1])strip(route.map(([u,v])=>[u+h*13,v]),1.85,8.1,edge);
      // Orange tear tabs, folded back under the keeper.
      fixed(x-side*7,-58,side*.153,-.137,()=>{
        const turn=-side*.172;
        plate(x-side*7,-58,28,28,10,oil,7,turn,1.04);
        plate(x-side*7,-59,23,10,11.8,bloodOrange,9,turn,.4);
        plate(x-side*6,-53,27,4,12,steel,8,turn,.51);
      });
    }
    // Three rows of stitched loops, worn edges, soft folds between tacks.
    for(let j=0;j<3;j++){
      const y=-169-j*35;
      const line=[[-124,y+7],[-76,y+2],[-38,y],[0,y-1],[38,y],[76,y+2],[124,y+7]];
      strip(line,23,3.2,web);
      idx=detail;
      strip(line.map(([x,y])=>[x,y+8]),1.1,5.12,edge);
      for(let i=-3;i<=3;i++){
        const x=37*i,a=y-1+i*i*.75;
        strip([[x,a-10],[x,a+10]],4.6,5.14,body);
        strip([[x+.8,a-7],[x+.8,a+7]],.96,6,edge);
      }
      idx=primary;
    }
    // Weathered unit patch with cloth piping, a stencil and a torn bar
    // of retroreflective tape. Its stitching only enters the close mesh.
    const path=[[-53,-87],[-18,-89],[19,-89],[54,-87]];
    strip(path,46,4.62,body);
    strip(path,38,6.17,[.053,.052,.041]);
    strip([[-46,-87],[-30,-88]],27,8.1,umber);
    strip([[-45,-86],[-32,-87]],19,9.68,bloodOrange,9);
    const mark=tint(ivory,.576);
    // Negative space in the two numerals is cut out in geometry.
    for(const s of [-1,1]){
      strip([[-8+s*8,-99],[-8+s*8,-77]],4.4,8.95,mark);
      strip([[-16,-88+11*s],[0,-88+11*s]],4.1,8.95,mark);
    }
    strip([[8,-77],[26,-77]],4.1,8.96,mark);
    strip([[25,-77],[13,-99]],4.44,9.05,mark);
    strip([[33,-98],[39,-76]],2.37,9.2,umber);
    idx=detail;
    for(let i=-7;i<=7;i++)for(const s of [-1,1]){
      const y=-89+s*17.7+i*i*.039;
      strip([[i*6.4-2,y],[i*6.4+2,y]],.82,8.25,edge);
    }
    idx=primary;
    // Push-to-talk microphone. A flexible lead seated in the shoulder
    // turns down inside the carrier. Leave the throat and filters clear.
    const lead=[[153,39],[166,22],[174,1],[176,-26],[178,-63],[171,-81],[143,-102]];
    strip(lead,9,6.6,rubber);
    strip(lead,2.3,8.81,steel);
    fixed(128,-109,.306,.026,()=>{
      const u=(x,y,w,h,d,c,t=7,b=.7)=>plate(128+x+.119*y,-109+y-.119*x,w,h,d,c,t,-.119,b);
      u(0,0,57,73,10,rubber);u(0,1,52,68,15,oil);
      u(-27,8,6,26,16,steel,8);
      u(14,37,11,12,14,oil);
      u(-12,34,14,6,15,bloodOrange);
      u(0,4,38,32,16,rubber);
      u(0,-22,23,4,16.6,tint(ivory,.48));
      idx=detail;
      for(let j=-2;j<=2;j++)u(0,j*5.4+4,38,2.74,17,steel,8,.59);
      for(const k of [-1,1])stud(125+18*k,-134-2*k,16,2.2,steel);
    });
    idx=primary;
  }
  if(name==='screamer'){
    // A plated chain and small keepsake caught on the neckline.
    const gold=[.352,.209,.074];
    for(const k of [-1,1]){
      const path=[[k*65,43],[k*58,11],[k*36,-34],[k*5,-76]];
      strip(path,2,4,steel,8);
      idx=detail;
      for(let i=1;i<path.length;i++){
        const [x,y]=path[i-1],[a,b]=path[i];
        const count=Math.floor(Math.hypot(a-x,b-y)/6.4);
        for(let j=0;j<count;j++){
          const t=(j+.5)/count;
          stud(lerp(x,a,t),lerp(y,b,t),5,1.86,gold);
        }
      }
      idx=primary;
    }
    fixed(0,-83,0,.51,()=>{
      lathe(0,-83,[[11,2,oil,8],[11,6,brass,8],[9,7,gold,8],[7,7,steel,8],[0,9,indigo,8]],14);
      stud(0,-73,6,3);
    });
  }
  if(name==='alpha'){
    part=5;
    for(const [x,y] of [[19,283],[59,254],[65,205],[48,171],[29,169],[13,221]])
      stud(x,y,2.34,4.2,[.36,.241,.093]);
  }
}

// Stitch the guards directly to the Brute's knuckles. Slice across the
// curled hand, then cast outward from each digit. The two sides have
// different resting spreads and the index finger ends considerably higher.
function fitBruteGlove({arm,side,bone,first,wrist,geo,ox,oy,oz,X,Y,Z,extra,vertex,tone,grid,index,fine}){
  const {position:p,normal:n,skinIndex:id,skinWeight:wt,part}=geo.attributes;
  // Use the 32 degree resting roll and 58 degree bend measured in bind
  // space. In this frame section height increases towards the fingertips.
  const c=.8480481,s=.5299193,a=.5299193,d=.8480481;
  const points=new Array(p.count),bins=new Map();
  const x0=(wrist.x-ox)*1000,y0=(wrist.y-oy)*1000,z0=(wrist.z-oz)*1000;
  for(const j of arm){
    const x=side*(X(j)-x0),y=y0-Y(j),z=Z(j)-z0;
    const depth=x*c+z*s;
    points[j]=[z*c-x*s,y*a-depth*d,y*d+depth*a,wt.getX(j),wt.getY(j),wt.getZ(j),wt.getW(j)];
  }
  // On the two near meshes use the original triangles for the glove
  // backing. Share their positions and weights with the cuff. No
  // coincident second surface under the pads or extra skinning joints.
  const glove=new Map();
  function backing(j){
    if(glove.has(j))return glove.get(j);
    const [u,v,w]=points[j];
    const shade=.86+.104*Math.cos(u*1.26-v*.33+w*.08);
    const i=vertex(X(j),Y(j),Z(j),n.getX(j),n.getY(j),n.getZ(j),
      tone([.033,.032,.031],shade),7.1875,0,part.getX(j),.032*(u+.46*w),.029*(v-.47*w),bone);
    const dst=(i-p.count)*4;
    for(let k=0;k<4;k++){
      extra.skinIndex[dst+k]=id.getComponent(j,k);
      extra.skinWeight[dst+k]=wt.getComponent(j,k);
    }
    glove.set(j,i);
    return i;
  }
  for(let j=0;j<index.length;j+=3){
    const e=index[j],f=index[j+1],g=index[j+2];
    const u=points[e],v=points[f],w=points[g];
    if(!(u&&v&&w))continue;
    const start=Math.floor(Math.min(u[1],v[1],w[1])/8);
    const end=Math.floor(Math.max(u[1],v[1],w[1])/8);
    const tri=[u,v,w];
    for(let b=start;b<=end;b++){
      if(!bins.has(b))bins.set(b,[]);
      bins.get(b).push(tri);
    }
    if(Math.max(Y(e),Y(f),Y(g))<y0+7){
      index[j]=backing(e);index[j+1]=backing(f);index[j+2]=backing(g);
    }
  }
  const partId=part.getX(arm[0]),slices=new Map();
  const edgeStart=fine.length,padStart=extra.part.length;
  let fitted=true;
  function section(y){
    if(slices.has(y))return slices.get(y);
    const segments=[];
    for(const f of bins.get(Math.floor(y/8))||[]){
      if((f[0][1]>y)===(f[1][1]>y)&&(f[0][1]>y)===(f[2][1]>y))continue;
      for(let j=0;j<3;j++){
        const b=f[j],e=f[(j+1)%3];
        if((b[1]>y)===(e[1]>y))continue;
        const t=(y-b[1])/(e[1]-b[1]);
        segments.push(b.map((v,k)=>v+(e[k]-v)*t));
      }
    }
    slices.set(y,segments);
    return segments;
  }
  const mould=[.058,.057,.055];
  const right=side>0;
  const fingers=[
    // centre at 148, proximal and distal lateral slope, bend, rest depth
    [-25,.056,.358,78,.219,-.194,134,188,-.28],
    [4,.269,.379,95,.157,-.154,135,196,-.104],
    [36,.389,.408,104,.084,-.143,125,196,-.012],
    [80,.451,.385,104,-.04,-.136,112,166,.106]
  ];
  const centre=(i,y)=>{
    const [x,lo,hi,z,up,down]=fingers[i],t=y-148;
    return [x+(t<0?lo:hi)*t-(right?i+2:0),z+(t<0?up:down)*t-(right?i<3?5.5:3.2:0)-Math.max(0,117-y)*.492];
  };
  const base=(u,v,w)=>[side*(c*(w*a-v*d)-u*s),-v*a-w*d,s*(w*a-v*d)+u*c];
  // Nearest crossing from inside a finger, outermost for the back
  // of the palm. Blend skin weights along the intersected edge.
  function stitch(y,cx,cz,angle,relief,q,h,col,tag=7,flat=false,u=0,v=0){
    const x=Math.sin(angle),z=Math.cos(angle),ring=section(y);
    let radius=Infinity,lo,hi,m;
    for(let j=0;j<ring.length;j+=2){
      const l=ring[j],r=ring[j+1],bx=l[0]-cx,bz=l[2]-cz;
      const dx=r[0]-l[0],dz=r[2]-l[2],det=z*dx-x*dz;
      if(Math.abs(det)<1e-7)continue;
      const mix=(x*bz-z*bx)/det;
      if(mix<-.0001||mix>1.0001)continue;
      const reach=(bx+dx*mix)*x+(bz+dz*mix)*z;
      if(reach<=0||lo&&(flat?reach<=radius:reach>=radius))continue;
      radius=reach;lo=l;hi=r;m=clamp(mix,0,1);
    }
    if(!lo){fitted=false;return 0}
    const [X1,Y1,Z1]=base(cx+x*(radius+relief),y,cz+z*(radius+relief));
    const normal=base(x+z*q,h,z-x*q);
    const j=vertex(x0+X1,y0+Y1,z0+Z1,...normal,col,tag,0,partId,u,v,bone);
    const i=(j-p.count)*4;
    extra.skinIndex[i+1]=first;extra.skinIndex[i+2]=first+1;extra.skinIndex[i+3]=first+2;
    for(let k=0;k<4;k++)extra.skinWeight[i+k]=lerp(lo[3+k],hi[3+k],m);
    return j;
  }
  function armour(i,from,to,angle,span,lift,colour,material,style){
    // Bevel the transition between the leather, the seam and each
    // moulded pad. Vary the corner radii on the hand side of a joint.
    const rows=[0,.038,.115,.207,.373,.464,.549,.713,.872,.946,1];
    const cols=[0,.069,.158,.264,.387,.5,.614,.742,.842,.931,1];
    grid(10,10,(u,v,j,k)=>{
      const t=rows[k],y=lerp(from,to,t),[mx,mz]=centre(i,y);
      const e=Math.min(j,10-j),b=Math.min(k,10-k);
      const l=(cols[j]-.5)*2;
      const taper=b===0?.61:b===1?.812:b===2?.961:1;
      const theta=angle+l*span*taper*(.967+Math.sin(t*3.1)*.06)+.084*(t-.5);
      const edge=Math.min(e,b),rib=style&&edge>2&&(k===4||k===7);
      const face=edge===0?-.68:edge===1?.35:edge===2?.75:1-.117*l*l;
      const q=Math.sign(u-.5)*(e===0?1.21:e===1?.75:e===2?.21:.026);
      const h=Math.sign(v-.5)*(b===0?1.36:b===1?.65:b===2?.231:0);
      const shade=edge===0?.216:edge===1?.48:edge===2?1.17:.932+.13*Math.sin(j*7+k*.712+i);
      return stitch(y,mx,mz,theta,face*lift+(rib?-.91:0),q,h-(rib?.17:0),
        tone(colour,shade*(rib?.51:1)),material,false,cols[j],t);
    },side<0);
  }
  const ribbed=[.038,.036,.035],rubber=[.026,.021,.019];
  for(let i=0;i<4;i++){
    const f=fingers[i],lo=f[6],hi=f[7],u=f[8],mid=lo+.527*(hi-lo);
    armour(i,lo-2,mid-.72,u,1.217,2.649,ribbed,7.34,true);
    armour(i,mid+2,hi,u,1.155,1.925,mould,7.25,false);
    const hinge=[116,118,109,98][i];
    armour(i,hinge-19,lo-5,[-.645,-.489,-.279,.058][i],.656,4.66,mould,i===3?7.475:7.43,true);
  }
  // Protective leather over the tendons, tucked beneath the sleeve.
  function dorsal(x0,x1,y0,y1,lift,col,tag,over){
    grid(20,15,(u,v,j,k)=>{
      const y=lerp(y0,y1,v);
      const e=Math.min(j,20-j),b=Math.min(k,15-k),edge=Math.min(b,e);
      const f=(b===0?.641:b===1?.899:b===2?.976:1)*(.812+.214*v);
      const x=lerp(x0,x1,.5+(u-.5)*f)+v*9+(right?-4:0);
      const q=Math.sign(u-.5)*(e===0?1.1:e===1?.39:0);
      const h=Math.sign(v-.5)*(b===0?1.36:b===1?.63:0);
      const w=edge===0?(over?.25:-.31):edge===1?.77:1;
      const shade=edge===0?.53:edge===1?1.18:edge===2?.712:.91+Math.sin(x+y)*.11;
      const rib=over?.79*Math.cos(25.133*u)*Math.sin(v*Math.PI):0;
      return stitch(y,x,12+(right?-5:0),0,lift*w+rib,q+.346*(u-.5),h-.543,tone(col,shade),tag,true,u,v);
    },side<0);
  }
  dorsal(-34,45,9,81,3.014,rubber,7.25,false);
  dorsal(-29,39,23,69,5.742,mould,7.43,true);
  if(!fitted){
    // A replacement scan may lack one of these digits. Keep just the
    // glove surface when the guards no longer fit.
    fine.length=edgeStart;
    for(const [k,a] of Object.entries(geo.attributes))extra[k].length=padStart*a.itemSize;
  }
}
