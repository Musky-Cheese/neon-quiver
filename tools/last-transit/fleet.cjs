// node tools/last-transit/forge.cjs --fleet
// Metres, Y up, nose +Z. Wheels, fuselage and glass use continuous normals.
// Only baked buffers and the existing shared texture pages ship to the game.
module.exports = function fleet(model, api) {
  const {T,V,near,mid,at,part,line,cyl,ring,plate,fan,bolts,vent,polygon,rand}=api;
  const truck=model!=='sedan', medical=model==='rescue';
  const sides=[-1,1], pi=Math.PI,H=pi/2,turn=[H,0,0],{sin,cos,abs,min,max,sqrt}=Math;
  const trim='25292a:2', tyre='343334:2', liner='111619:2', rubber='171a1c:2';
  const steel='8a8a83:1', plated='f5ede1:1', chrome='ccc7b8:1', rust='b97b4c:5';
  const paint=truck?(medical?'ece8db':'497072'):'9c4734', accent=medical?'c13e24':'edaf38';
  const win='37434b:4', lens='889da6:4', red='be2318:4',amber='eb7814:4', lamp='67eeff:9';
  const mix=(a,b,k)=>a+(b-a)*k, sat=x=>min(1,max(0,x));
  const curve=(lo,hi,x)=>{const t=sat((x-lo)/(hi-lo));return t*t*(3-2*t)};
  const steps=n=>Array.from({length:n+1},(_,i)=>i/n);
  const lod=(a,b,c)=>near?a:mid?b:c;
  // Local grid breaks at seams so that a rubber gasket never shares a
  // normal with a neighbouring piece of glass or the painted steel.
  function grid(us,vs,point,c,facing,map=(u,v)=>[u,v]){
    const geo=new T.BufferGeometry(),p=[],uv=[],ix=[],n=us.length;
    for(let j=0;j<vs.length;j++)for(let i=0;i<n;i++){
      const a=p.length/3,u=us[i],v=vs[j];
      p.push(...point(u,v));uv.push(...map(i/(n-1),j/(vs.length-1),u,v));
      if(i+1<n && j+1<vs.length)ix.push(a,a+1,a+n,a+1,a+n+1,a+n);
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    if(facing){
      let score=0;
      const f=V(...facing);
      for(let i=0;i<ix.length;i+=3){
        const a=V().fromArray(p,3*ix[i]),b=V().fromArray(p,3*ix[i+1]),d=V().fromArray(p,3*ix[i+2]);
        score+=b.sub(a).cross(d.sub(a)).dot(f);
      }
      if(score<0)for(let i=0;i<ix.length;i+=3)[ix[i],ix[i+1]]=[ix[i+1],ix[i]];
    }
    geo.setIndex(ix);
    geo.computeVertexNormals();
    part(geo,c);
  }
  function box(x,y,z,w,h,d,c,a,b){
    api.box(x,y,z,w,h,d,c,a,b>=.011?b:0);
  }
  // A single swept profile for each continuous bead of trim. Adjacent
  // segments share rings, so long quarter-light seals have no end caps.
  function pipe(points,r,c,square=false){
    const pts=points.map(p=>V(...p)),frames=[];
    let b;
    for(let i=0;i<pts.length;i++){
      const axis=pts[min(i+1,pts.length-1)].clone().sub(pts[max(i-1,0)]).normalize();
      if(!b)b=abs(axis.y)<.85?V(0,1,0):V(1,0,0);
      const a=b.clone().cross(axis).normalize();
      b=axis.clone().cross(a);
      frames.push({a,b,p:pts[i]});
    }
    const size=square?r*.707:r;
    grid(steps(square||!near?4:6),frames,(t,{a,b,p})=>{
      const theta=2*pi*t+(square?pi*.25:0);
      return p.clone().addScaledVector(a,size*cos(theta)).addScaledVector(b,size*sin(theta)).toArray();
    },c);
  }
  const skim=(n,m,point,c,facing,uv)=>grid(steps(n),steps(m),point,c,facing,uv);
  const lacquer=(u,v)=>[.115+.811*u,.113+.592*v];
  // Interpolate design stations with monotonic cubic Hermite curves so
  // the highlights turn continuously over the wings and boot lid.
  function loft(rows){
    const width=rows[0].length;
    const tangents=rows.map((r,i)=>r.map((_,k)=>{
      const before=rows[max(i-1,0)],after=rows[min(i+1,rows.length-1)];
      const a=(r[k]-before[k])/(r[0]-before[0]),b=(after[k]-r[k])/(after[0]-r[0]);
      return !i?b:!rows[i+1]?a:a*b<=0?0:2*a*b/(a+b);
    }));
    return z=>{
      let i=0;
      while(i+2<rows.length && rows[i+1][0]<z)i++;
      const a=rows[i],b=rows[i+1],d=b[0]-a[0],t=sat((z-a[0])/d),s=1-t,out=[];
      for(let k=1;k<width;k++)out.push(mix(a[k],b[k],t*t*(3-2*t))+
        d*s*t*(s*tangents[i][k]-t*tangents[i+1][k]));
      return out;
    };
  }
  const wR=truck?.414:.348, halfTyre=truck?.122:.112;
  const wheels=truck?[-1.676,1.681]:[-1.326,1.429];
  // A lathed shoulder, compressed contact patch, two circumferential
  // grooves, a separate cast rim and dished disc sit inside the well.
  function wheel(s,z){
    const r=wR,t=halfTyre;
    at(s*(truck?.898:.816),r-.008,z,s*H,()=>{
      const R=lod(36,20,11),point=(u,[x,y])=>[r*x*cos(u*2*pi),max(.008-r,r*x*sin(u*2*pi)),y*t];
      grid(steps(R),near?[[.49,-1],[.8,-1],[.943,-.94],[.989,-.78],[1,-.64],
        [1,-.36],[.982,-.31],[1,-.26],[1,.27],[.982,.32],[1,.37],[1,.67],
        [.984,.846],[.929,.969],[.839,1.034],[.74,1.036],[.63,1],[.581,.93]]:
        [[.53,-1],[.91,-.938],[1,-.69],[1,.69],[.941,.97],[.77,1.037],[.55,.94]],point,tyre);
      cyl(0,0,-.018,r*.638,t*1.706,rubber,turn,26);
      cyl(0,0,.49*t,r*.527,.019,steel,turn,26);
      const f=t*.993;
      grid(steps(R),[[.612,.46],[.622,.947],[.614,1.02],[.582,1.02],[.55,.829],[.542,.45]],point,chrome);
      if(!mid){
        cyl(0,0,f,r*.53,.029,steel,turn,24);
        cyl(0,0,f+.02,r*.225,.025,trim,turn,16);
        return;
      }
      box(r*.363,.012,t*.66,r*.141,r*.45,.034,truck?steel:'9e4934',0,.015);
      cyl(0,0,f-.02,r*.26,.067,chrome,turn,20);
      const n=truck?10:5;
      fan(0,0,f-.016,r*.387,n,(x,y,q,a,i)=>{
        if(truck)box(x,y,q,r*.363,.048,.033,steel,[0,0,a],.008);
        else for(const k of sides)box(x-.026*k*sin(a),y+.026*k*cos(a),q,r*.361,.032,.038,chrome,
          [0,-.039,a+k*.174],.008);
      });
      cyl(0,0,f+.019,r*.131,.017,trim,turn);
      if(!near)return;
      ring(0,0,t*1.038,r*.773,.002,trim,0,32);
      ring(0,0,t*1.02,r*.892,.0021,tyre,0,32);
      ring(0,0,.048,r*.421,.0032,chrome,0,24);
      fan(0,0,f+.016,r*.186,truck?8:5,(x,y,q)=>cyl(x,y,q,.0115,.017,plated,turn,6));
      fan(0,0,0,r*.969,36,(x,y,q,a,i)=>{
        if(y<.014-r)return;
        for(const k of sides)box(x,y,k*t*.616,.016,.018,t*.63,trim,[k*.28,0,a]);
      });
      const a=z>0?2.8:1.3;
      cyl(.53*r*cos(a),.53*r*sin(a),f-.004,.006,.037,rubber,turn,7);
    });
  }

  // Z, maximum half-width, belt height, rocker height. The actual body
  // has open wheel arches, including the cylindrical liner behind each.
  const stations=truck?[
    [-2.595,.893,1.078,.39],[-2.49,.986,1.116,.36],[-2.1,1.016,1.13,.309],[-.22,1.015,1.133,.314],
    [.42,1.005,1.293,.356],[.71,1.002,1.315,.318],[1.537,.99,1.264,.313],
    [2.016,.97,1.215,.292],[2.41,.946,1.112,.325],[2.582,.892,.996,.398],[2.638,.79,.942,.411]
  ]:[
    [-2.292,.68,.809,.374],[-2.232,.84,.927,.31],[-2.077,.893,.975,.267],[-1.735,.923,.983,.22],
    [-1.233,.924,.981,.187],[-.59,.905,.953,.185],[.33,.913,.936,.183],
    [1.04,.924,.925,.185],[1.422,.917,.904,.202],[1.916,.893,.851,.243],
    [2.121,.86,.788,.293],[2.236,.778,.756,.322],[2.263,.72,.741,.341]
  ];
  const profile=loft(stations),first=stations[0][0],last=stations.at(-1)[0],arch=wR+.049;
  const sampleZ=steps(lod(31,13,5)).map(t=>mix(first,last,t));
  for(const z of wheels)for(const t of steps(lod(16,9,5)))sampleZ.push(z+arch*cos(pi*t));
  for(const z of wheels)for(const s of sides)sampleZ.push(z+s*(arch+.003),z+s*(arch+.04));
  const Z=[...new Set([...sampleZ,...stations.map(a=>a[0])])].sort((a,b)=>a-b);
  const dist=z=>min(...wheels.map(w=>abs(z-w)));
  function sill(z){
    const d=dist(z),base=profile(z)[2];
    return d<=arch+1e-6?wR+sqrt(max(0,arch*arch-d*d)):mix(wR,base,sat((d-arch)/.012));
  }
  const waist=z=>profile(z)[1]-.053;
  function side(z,y){
    const [w,h]=profile(z),v=sat(1.62*(h-y));
    const flare=curve(arch+.128,arch+.038,Math.hypot(dist(z),y-wR));
    return w-.043*curve(.50,1,v)-.027*curve(.27,.025,v)+flare*.022+
      .008*curve(.057,.023,abs(h-y-.164));
  }
  function crown(x,z){
    const [w,h]=profile(z);
    return h+.027*(1-x*x)-.053*Math.pow(Math.abs(x),12)+
        (truck?.009:.014)*Math.exp(-(((abs(x)-.731)*13)**2))*curve(.85,1.41,z);
  }
  function cap(x,z,lift=0){
    const span=side(z,waist(z));
    return [x*span,crown(x,z)+lift,z];
  }
  const bodyZ=Z.filter((v,i)=>!i || v-Z[i-1]>.00031);
  const baseY=truck?.331:.171;
  box(0,baseY+.079,0,truck?1.493:1.309,.218,truck?4.89:4.3,liner,0,.068);
  for(const s of sides){
    const folds=mid?[0,.15,.31,.526,.665,.744,.798,.894,1]:[0,.47,.846,1];
    grid(bodyZ,folds,(z,t)=>{
      const y=mix(sill(z),waist(z),t);
      return [s*side(z,y),y,z];
    },paint,[s,0,0],(u,v,z,t)=>[.041+.918*(z-first)/(last-first),.085+.804*t]);
    grid(bodyZ,[0,1],(z,t)=>[s*mix(.632,side(z,sill(z)),t),sill(z),z],liner,[0,-1,0]);
    for(const z of wheels){
      wheel(s,z);
      const edge=(angle,d,over)=>{
        const a=pi*angle,u=z+cos(a)*(arch+d),y=wR+sin(a)*(arch+d);
        return [s*(side(u,y)+over),y,u];
      };
      const heights=steps(lod(24,12,6));
      grid(heights,[[.032,.006],[.011,.018],[-.005,.02],[-.01,-.022]],
        (u,[d,over])=>edge(u,d,over),truck?trim:paint,[s,0,0],lacquer);
      grid(heights,[0,1],(a,t)=>{
        const p=edge(a,-.01,-.022);
        return [mix(p[0],s*.587,t),p[1],p[2]];
      },liner,[0,-1,0]);
      if(mid){
        box(s*(truck?.919:.819),wR*.781,z-arch-.016,.192,wR*.784,.021,trim,[-.11,0,0]);
        if(near)for(const d of [-.066,.066])cyl(s*(truck?.919:.819)+d,wR*.95,z-arch-.044,.008,.012,steel,turn,7);
      }
    }
    const rocker=(wheels[0]+wheels[1])/2;
    box(s*(truck?.956:.872),baseY+.075,rocker,.099,.124,wheels[1]-wheels[0]-arch*2-.021,truck?trim:paint,0,.028);
    if(mid)box(s*(truck?1.003:.919),baseY+.073,rocker,.025,.025,wheels[1]-wheels[0]-arch*2-.069,steel);
  }
  grid(steps(lod(18,10,6)),bodyZ,(u,z)=>cap(2*u-1,z),paint,[0,1,0],(u,v,x,z)=>
    [.094+.788*u,.087+.543*(z-first)/(last-first)]);
  for(const s of sides){
    const z=s>0?last:first;
    skim(lod(18,10,6),3,(u,v)=>{
      const y=mix(sill(z),crown(2*u-1,z),v);
      return [(2*u-1)*side(z,min(waist(z),y)),y,z];
    },paint,[0,0,s],lacquer);
  }
  // Fine seams follow the changing cross section rather than lying on a plane.
  function seam(s,points,col=trim,width=.006){
    for(let i=1;i<points.length;i++)skim(near?7:3,1,(u,v)=>{
      const z=mix(points[i-1][0],points[i][0],u)+(v-.5)*width;
      const y=mix(points[i-1][1],points[i][1],u);
      return [s*(side(z,y)+.0042),y,z];
    },col,[s,0,0]);
  }
  function stripeSide(s,start,end,low,high,c,bias=.006){
    skim(lod(24,14,6),2,(u,v)=>{
      const z=mix(start,end,u),y=mix(low(z),high(z),v);
      return [s*(side(z,y)+bias),y,z];
    },c,[s,0,0],lacquer);
  }

  // Glass and pillars. The near-side window is missing, leaving the actual
  // seats, dash, controls, mirror and a few remnants of laminated glass visible.
  const cabin=truck?{lower:[.392,2.177],upper:[.426,1.475],roof:2.304,wide:.904,top:.817}
                   :{lower:[-1.695,1.146],upper:[-.883,.337],roof:1.441,wide:.826,top:.676};
  const {lower,upper,roof,wide,top}=cabin;
  function roofPoint(x,t){
    return [top*x*(.989+.018*sin(t*pi)),roof+.036*sin(pi*t)-.043*x*x,mix(...upper,t)];
  }
  skim(lod(16,9,5),lod(16,7,4),(u,v)=>roofPoint(2*u-1,v),paint,[0,1,0],lacquer);
  const eaves=(t,y)=>mix(...lower,t)*(1-y)+mix(...upper,t)*y;
  function upright(sign,t,v,shift=0){
    const z=eaves(t,v),x=mix(wide,top,v)+.016*sin(v*pi)+.005*sin(t*pi);
    return [sign*(x+shift),mix(crown(wide/side(eaves(t,0),waist(eaves(t,0))),eaves(t,0))-.017,roof-.043,v),z];
  }
  function screen(which,x,t,lift=0){
    const z=mix(lower[which],upper[which],t);
    const atSide=upright(1,which,t),w=atSide[0],toward=which?1:-1;
    const corner=crown(0,lower[which])-upright(1,which,0)[1];
    return [w*x,atSide[1]+(1-x*x)*mix(corner,.043,t)+lift*.514,
      z+toward*((1-x*x)*(.056+.048*sin(pi*t))*(1-t)+lift)];
  }
  for(const s of sides){
    const panes=truck?[[0,.096,paint],[.096,.123,rubber],[.123,.69,win],[.69,.704,rubber],[.704,.957,win],[.957,1,paint]]:
      [[0,.183,paint],[.183,.198,rubber],[.198,.454,win],[.454,.497,trim],[.497,.944,win],[.944,.967,trim],[.967,1,paint]];
    for(const [start,end,c] of panes){
      const missing=mid&&s===1&&c===win&&(truck?end<.695:start>.493);
      if(missing)continue;
      const n=lod(8,4,2);
      const panel=(u,v)=>upright(s,mix(start,end,u),v,c===win?-.017:0);
      skim(n,lod(10,5,2),panel,c,[s,0,0],lacquer);
      if(mid)skim(2,2,panel,c===win?win:trim,[-s,0,0]);
    }
    for(const [lo,hi,c] of [[0,.062,paint],[.06,.094,rubber],[.935,1,paint],[.905,.94,rubber]]){
      skim(lod(17,9,5),2,(u,v)=>upright(s,u,mix(lo,hi,v),.009),c,[s,0,0],lacquer);
    }
    for(const which of [0,1])if(mid){
      const pane=t=>screen(which,s,t);
      pipe(steps(lod(10,5,3)).map(pane),truck?.076:.049,paint,true);
    }
    if(mid){
      pipe(steps(12).map(t=>upright(s,t,.058,.011)),.011,chrome);
      pipe(steps(12).map(t=>upright(s,t,.984)),.023,paint);
      for(const [a,b,c] of panes)if(c===win)for(const u of [a,b]){
        pipe(steps(6).map(t=>upright(s,u,t,-.007)),.02,trim,true);
      }
      if(s===1&&near){
        const start=truck?.126:.502,end=truck?.683:.94;
        for(let k=0;k<12;k++){
          const a=mix(start,end,k/12),b=mix(start,end,(k+.92)/12),base=k%6?0:.15;
          polygon([upright(s,a,.071),upright(s,b,.071),upright(s,mix(a,b,rand()),.082+rand()*.083+base)],'71918e:4',true);
        }
      }
      // Door mirror with black mount and separate silvered face.
      const [x,y,z]=upright(s,.889,.188);
      line([x-s*.016,y-.076,z],[x+s*.145,y-.019,z-.02],.048,trim,true);
      const pos=x+s*(truck?.234:.174);
      at(pos,y,z-.038,s*.143,()=>{
        const w=truck?.216:.229,h=truck?.354:.119;
        box(0,0,0,w,h,.149,truck?trim:paint,0,.049);
        box(0,0,-.073,w*.988,h*.964,.031,trim,0,.012);
        box(0,0,-.089,w*.89,h*.827,.009,lens);
        if(near&&truck)box(0,-h*.28,-.104,w*.874,.013,.012,trim);
        if(near)box(s*.043,-.009,.074,w*.55,.012,.01,amber);
      });
    }
  }
  for(const end of [0,1]){
    const glass=(u,v)=>screen(end,u*2-1,v);
    const n=end?1:-1;
    skim(lod(18,10,5),lod(12,7,3),glass,truck&&!end?paint:win,[0,.34,n],lacquer);
    if(mid){
      skim(6,4,glass,win,[0,-.34,-n]);
      for(const [low,high] of [[0,.067],[.938,1]])skim(12,1,(u,v)=>screen(end,2*u-1,mix(low,high,v),.008),
        rubber,[0,.45,n],lacquer);
      for(const s of sides)skim(1,10,(u,v)=>screen(end,s*(.935+.064*u),v,.012),rubber,[0,.4,n]);
      if(!end && !truck && near)for(let k=0;k<11;k++)pipe(steps(10).map(t=>screen(0,(2*t-1)*.88,.15+k*.064,.005)),.0011,'6b4d2d',true);
    }
  }
  if(mid){
    // Wipers sit proud of the laminated windscreen. One crack radiates
    // from an impact below the driver's line of sight.
    for(const s of sides){
      const a=s>0?.606:-.257;
      pipe(steps(5).map(t=>screen(1,a-.562*t,.059+.114*t,.024)),.014,trim,true);
      pipe(steps(9).map(t=>screen(1,a-.793+.771*t,.171+.039*t,.026)),.015,rubber,true);
    }
    if(near){
      const hit=truck?[-.438,.543]:[.435,.474];
      for(let k=0;k<14;k++){
        const a=2*pi*(k+rand()*.4)/14,dist=.039+rand()**2*.249, points=[];
        for(let j=0;j<7;j++){
          const t=j/6*dist,r=a+(rand()-.5)*.211;
          points.push(screen(1,hit[0]+t*cos(r),sat(hit[1]+t*sin(r)*1.44),.007));
        }
        pipe(points,.0018,'95aaa9:4',true);
      }
    }
    // Cabin details stay behind the opening when the door is viewed edge-on.
    const row=truck?1.031:-.318,deck=truck?1.351:1.041;
    skim(6,5,(u,v)=>roofPoint(2*u-1,v),trim,[0,-1,0]);
    box(0,deck-.104,lower[1]-.482,wide*1.817,.148,.38,trim,0,.038);
    box(0,deck-.105,row+.307,.291,.183,.784,trim,0,.025);
    for(const s of sides){
      const x=s*(truck?.454:.385),h=truck?.696:.325;
      box(x,deck-.056,row+.226,.544,.118,.514,'393c3b:7',0,.051);
      box(x,deck+.304*h,row,.511,h,.132,'343938:7',[-.167,0,0],.057);
      box(x,deck+.315*h,row+.052,.394,h*.837,.089,'595b55:7',[-.167,0,0],.035);
      box(x,deck+h*.895,row-.082,.286,truck?.176:.138,.141,'323632:7',[-.138,0,0],.053);
      if(near){
        for(const k of sides)cyl(x+.079*k,deck+.786*h,row-.051,.008,.161,steel,[-.13,0,0],7);
        const anchor=upright(s,truck?.154:.462,.72,-.038);
        line(anchor,[x-s*.169,deck+.037,row+.226],.042,'171716:7',true);
        box(x,deck-.033,lower[1]-.389,.244,.028,.074,liner,0,.012);
      }
    }
    at(.403,deck+(truck?.151:.099),lower[1]-.701,.22,()=>{
      cyl(0,-.011,.138,.053,.327,trim,turn,10);
      ring(0,0,0,.166,.019,trim,[-.464,0,0],24);
      box(0,0,.01,.135,.109,.064,trim,0,.019);
      for(const s of sides)line([s*.055,0,0],[s*.156,.004,0],.034,steel,true);
    });
    const midZ=upper[1]-.081;
    box(0,roof-.12,midZ,.267,.085,.054,rubber,0,.017);
    line([0,roof,midZ],[0,roof-.106,midZ],.013,trim);
  }

  function tag(z,y,number,width){
    box(0,y,z,width+.047,.156,.027,rubber,0,.008);
    plate(number,0,y,z+.016,width,.117);
    if(near)bolts(0,y,z+.022,width*.902,.085);
  }
  // Fitted lamps have individual projector barrels, an indicator,
  // a lower LED row and dark seals. Only the live side illuminates.
  function projector(s,x,y,z,live){
    at(x,y,z,s*.205,()=>{
      box(0,0,0,.434,.146,.119,trim,0,.035);
      if(!mid){
        box(0,0,.067,.39,.105,.013,live?lamp:lens);
        return;
      }
      box(0,0,.059,.398,.111,.016,'637276:1',0,.008);
      for(const i of [-1,1]){
        const center=s*(.083*i-.025);
        cyl(center,0,.079,.051,.028,rubber,turn,16);
        cyl(center,0,.096,.041,.015,i>0&&live?'badfea:4':lens,turn,16);
        if(near)ring(center,0,.099,.044,.005,plated,0,16);
      }
      box(s*.167,0,.073,.038,.089,.029,amber);
      if(near)for(let k=0;k<11;k++)box(s*(k*.033-.176),-.052,.089,.023,.009,.007,live?lamp:plated);
    });
  }
  // Short undertray, cleared grille, cooling slots and integrated fog lights.
  const front=truck?.749:.607, bumper=truck?.484:.389;
  box(0,bumper,last-.094,truck?1.884:1.794,.259,.304,truck?trim:paint,0,.079);
  box(0,bumper-.103,last+.002,truck?1.816:1.685,.066,.147,trim,0,.024);
  box(0,front,last-.015,truck?1.067:.766,truck?.346:.184,.111,trim,0,.04);
  vent(0,front,last+.045,truck?.965:.703,truck?.258:.132,truck?6:4);
  if(mid){
    tag(last+.083,bumper+.009,truck?12:15,.428);
    cyl(0,front+.013,last+.086,.063,.019,chrome,turn,19);
    cyl(0,front+.013,last+.098,.047,.009,rubber,turn);
    for(const s of sides)box(s*.019,front+.01,last+.106,.013,.073,.01,plated,[0,0,s*.58]);
    box(0,front+(truck?.173:.101),last+.038,truck?1.118:.854,.023,.036,chrome);
    for(const s of sides){
      const x=s*(truck?.663:.583);
      box(x,bumper,last+.048,.328,.084,.047,liner,0,.019);
      box(x+s*.089,bumper,last+.074,.092,.057,.014,lens);
      if(near)for(let i=-1;i<=1;i++)box(x-s*.062,bumper+.021*i,last+.075,.174,.006,.006,trim);
    }
  }
  for(const s of sides){
    projector(s,s*(truck?.728:.649),front+(truck?.062:.04),last-.024,medical&&s===1);
    if(mid)pipe(steps(16).map(t=>cap(s*mix(.794,.514,t),mix(truck?2.156:1.113,last-.008,t),.003)),.005,rubber,true);
  }

  if(!truck){
    for(const s of sides){
      for(const [start,end] of [[-1.002,-.529],[-.222,-.169],[.881,.934]]){
        const topY=waist(start);
        if(mid)seam(s,[[start,topY+.004],[start,.849],[end,.449],[end+.024,.298]],rubber,.009);
      }
      for(const z of [-.739,.013])at(s*side(z,.748),.748,z,s*H,()=>{
        box(0,0,.004,.22,.057,.022,trim,0,.012);
        if(mid)box(0,.018,.024,.168,.023,.034,chrome,0,.01);
      });
      stripeSide(s,-.884,.976,()=>.399,()=>.453,trim,.008);
      if(mid)stripeSide(s,-.882,.974,()=>.443,()=>.45,plated,.011);
      if(near){
        // A scraped quarter and exposed primer fading out into the door skin.
        for(let k=0;k<19;k++){
          const start=-.957+.701*rand(),end=start+.096+.56*rand(),y=.574+.108*rand();
          const chip=.0014+.005*rand();
          skim(9,1,(u,v)=>{
            const z=mix(start,end,u),h=y+.043*u+(v-.5)*chip*(.095+sin(u*pi))+.004*sin(u*13.49);
            return [s*(side(z,h)+.008),h,z];
          },k%3?'9a8b7d:1':rust,[s,0,0]);
        }
      }
    }
    at(0,0,first,pi,()=>{
      box(0,.472,-.064,1.789,.333,.283,paint,0,.087);
      box(0,.383,-.035,1.706,.074,.223,trim,0,.028);
      box(0,.674,.016,1.59,.175,.089,rubber,0,.036);
      box(0,.791,.013,1.526,.025,.062,chrome);
      for (const s of sides){
        at(.582*s,.689,.05,s*.194,()=>{
          box(0,0,0,.527,.146,.135,red,0,.039);
          if(mid){
            box(-.143*s,.016,.063,.129,.061,.016,lens);
            box(.172*s,.03,.066,.101,.032,.011,amber);
            if(near)for(let i=-2;i<=2;i++)box(.035*s,.021*i,.07,.197,.007,.006,'f24731:4');
          }
        });
        if(mid){
          cyl(.611*s,.27,-.049,.047,.344,steel,turn,14);
          cyl(.611*s,.27,.126,.038,.009,rubber,turn,14);
        }
      }
      if(mid)tag(.083,.517,15,.43);
    });
    if(near){
      const x=-1.066,z=-.248;
      for(let i=0;i<24;i++){
        const u=x-.253*rand(),v=z+.954*rand(),r=.009+.034*rand();
        polygon([[u,.019,v],[u+r,.021,v+.015],[u+.008,.022,v+r]],'91b9bb:4',true);
      }
    }
    return;
  }

  // Box bodies share a cab and a subframe. Insulated doors, latches,
  // eaves, vents and service equipment differ between the two vehicles.
  box(0,1.825,-1.068,2.159,1.786,3.12,paint,0,.082);
  box(0,2.696,-1.053,2.109,.118,3.109,paint,0,.046);
  box(0,2.473,.41,1.877,.298,.449,paint,[.363,0,0],.079);
  for(const s of sides){
    if(mid){
      seam(s,[[.628,1.261],[.653,.591],[.684,.389]],rubber,.012);
      seam(s,[[1.998,1.159],[1.998,.946],[1.889,.907],[1.72,.941]],rubber,.012);
    }
    stripeSide(s,.55,2.157,z=>waist(z)-.172,z=>waist(z)-.028,accent,.009);
    stripeSide(s,.55,2.163,z=>waist(z)-.194,z=>waist(z)-.184,accent,.012);
    at(.994*s,0,0,s*H,()=>{
      box(-.823*s,1.022,.029,.214,.079,.035,trim,0,.011);
      if(mid)box(-.821*s,1.041,.054,.151,.029,.021,chrome,0,.008);
      box(-.711*s,.417,.029,.756,.101,.211,trim,0,.016);
      if(near)for(let k=0;k<4;k++)box(-.714*s,.473,.03+(k-1.5)*.052,.684,.011,.017,steel);
    });
    at(s*1.08,0,-1.065,s*H,()=>{
      // Rub rail and inset safety livery wrap around the service body.
      box(0,1.137,0,3.088,.303,.016,accent);
      box(0,1.342,0,3.089,.036,.016,accent);
      box(0,2.619,0,3.131,.059,.043,chrome);
      box(0,.952,0,3.136,.073,.045,steel);
      box(-1.493*s,1.784,.003,.052,1.702,.054,chrome);
      box(1.494*s,1.784,.003,.064,1.702,.056,steel);
      if(mid){
        box(-.291*s,.676,-.088,1.674,.453,.15,trim,0,.035);
        box(-.291*s,.676,-.009,1.583,.374,.018,paint,0,.009);
        box(-.364*s,.747,.017,.195,.074,.044,chrome,0,.009);
        box(-.364*s,.739,.045,.159,.046,.018,liner);
        for(let k=-1;k<=1;k++){
          box(k*1.182,2.561,.018,.11,.058,.031,trim);
          box(k*1.182,2.561,.036,.089,.038,.015,amber);
        }
        plate(medical?0:4,-.48*s,2.038,.017,1.681,.426);
        plate(medical?1:15,-.936*s,1.592,.021,.695,.174);
        if(medical){
          // Six-armed roadside rescue insignia with a white central staff.
          for(let k=0;k<3;k++)box(.88*s,1.973,.019+.0015*k,.216,.758,.011,'1d7887',[0,0,k*pi/3]);
          cyl(.88*s,1.973,.037,.061,.009,'e6e2d4',turn,12);
          box(.88*s,1.973,.046,.037,.459,.009,'e6e2d4');
          if(near)pipe(steps(22).map(t=>[.88*s+.067*sin(t*3*pi),1.824+.336*t,.055+.01*cos(t*3*pi)]),.011,'edecdf');
        }else{
          vent(.884*s,2.029,.014,.694,.453,9);
          plate(13,.873*s,1.641,.018,.485,.116);
        }
        if(near){
          for(let j=0;j<16;j++){
            box((j-7.5)*.178,1.269,.019,.142,.014,.012,j%2?plated:'ffa647:4');
            for(const h of [2.616,.948])cyl((j-7.5)*.182,h,.024,.007,.009,trim,turn,6);
          }
          for(const z of [-1.397,.367,1.377])box(z*s,1.791,.01,.012,1.542,.013,trim);
          for(let k=0;k<3;k++){
            box(.413*s,1.513+k*.414,.027,.061,.169,.038,chrome,0,.007);
            cyl(.413*s,1.513+k*.414,.052,.012,.114,steel);
          }
          for(let k=0;k<17;k++){
            const z=rand()*1.322-.836;
            box(z,.496+rand()*.106,.004,.028+rand()*.116,.009+.021*rand(),.009,rust,[0,0,.048+rand()*.144]);
          }
        }
      }
    });
  }
  at(0,0,-2.632,pi,()=>{
    box(0,.573,-.024,2.147,.219,.294,trim,0,.039);
    box(0,.797,.015,1.688,.168,.088,steel);
    for(const s of sides){
      box(.426*s,1.792,.008,.856,1.707,.038,rubber);
      box(.426*s,1.794,.034,.819,1.664,.024,paint);
      box(.426*s,1.137,.051,.824,.301,.014,accent);
      box(.426*s,1.343,.051,.824,.033,.014,accent);
      box(s*.943,1.235,.008,.124,.57,.101,trim);
      for(let j=0;j<3;j++)box(.943*s,1.235+.155*(j-1),.066,.096,.13,.017,[red,lens,amber][j]);
      if(mid){
        if(medical){
          box(.422*s,2.047,.06,.637,.637,.043,rubber,0,.019);
          box(.422*s,2.047,.081,.584,.584,.017,win);
        }else{
          cyl(.474*s,1.831,.073,.017,1.41,chrome);
          for(let k=-1;k<=1;k++)box(.474*s,1.765+k*.63,.067,.085,.126,.057,steel);
        }
        box(.143*s,1.545,.046,.173,.081,.043,trim);
        for(let j=0;j<3;j++)box(.852*s,1.181+j*.549,.059,.134,.063,.041,chrome);
        if(near)for(let j=0;j<4;j++)box(.211*s+.14*s*j,.752,.086,.077,.091,.012,amber,[0,0,s*.53]);
      }
    }
    if(mid){
      plate(medical?2:4,.411,1.144,.07,.642,.156);
      tag(.128,.581,12,.475);
    }
  });
  if(medical){
    box(0,2.794,-.803,.87,.138,.792,paint,0,.037);
    box(0,2.782,.293,1.765,.083,.238,trim,0,.024);
    for(const s of sides){
      box(.548*s,2.867,.281,.615,.128,.19,s>0?'21689c:4':red,0,.046);
      box(.941*s,2.587,-2.64,.132,.178,.082,s>0?red:'255f92:4',0,.036);
      if(mid){
        for(let i=0;i<4;i++)box(s*(.31+i*.151),2.87,.381,.116,.069,.017,s>0?lamp:'f96545:4');
        cyl(.869*s,2.809,-1.88,.03,.126,trim);
        line([.869*s,2.867,-1.88],[.89*s,3.092,-1.973],.005,trim);
      }
    }
    if(near)for(let k=-1;k<=1;k++){
      cyl(.239*k,2.866,-.797,.113,.012,trim,0,24);
      ring(.239*k,2.878,-.797,.097,.006,steel,turn,20);
      for(let i=0;i<9;i++)box(.239*k,2.884,-.797,.212,.012,.009,steel,pi*i/9);
    }
  }else{
    box(0,2.639,.501,1.332,.567,.466,'dedddd',0,.076);
    if(mid)vent(0,2.666,.749,1.044,.303,7);
    for(const s of sides)box(s*.906,2.759,-1.06,.068,.119,2.716,trim,0,.024);
  }
};
