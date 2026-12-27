/* Bilgi Penaltıları. Three.js dünya eksenleri +X kaleye, +Y yukarı, +Z ekran sağına. */
(function(DK,T){
  'use strict';
  if (!T) return;
  const F=DK.FIELD, line=F.W-F.cx, R=F.ballR, step=1/120, flight=.56;
  const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const sat=x=>Math.max(0,Math.min(1,x));
  const smooth=(a,b,x)=>{const u=sat((x-a)/(b-a));return u*u*(3-2*u)};
  const pos=b=>b.getWorldPosition(vec());
  const forward=vec(-1), clips={};
  const bytes=Uint8Array.from(atob(DK.keeperGLB),c=>c.charCodeAt(0));
  new T.GLTFLoader().parse(bytes.buffer,'',g=>{
    for(const a of g.animations) clips[a.name]=a.tracks.map(tr=>{
      const [bone,property]=tr.name.split('.');
      return {bone,property,sample:tr.createInterpolant()};
    });
  },console.error);
  // Yalnızca kalça izi yer değiştirir. Model grubu kale çizgisinde sabittir.
  function sample(k,name,time,height){
    const lo=clips[name+'Low'],hi=clips[name+'High'];
    if(!k.penTracks) k.penTracks=lo.map(t=>k.inner.getObjectByName(t.bone)[t.property]);
    for(let i=0;i<lo.length;i++){
      const a=k.penTracks[i],b=lo[i].sample.evaluate(time),c=hi[i].sample.evaluate(time);
      a.fromArray(b);
      if(a.isQuaternion)a.slerp(tmpQ.fromArray(c),height);
      else a.lerp(tmpV.fromArray(c),height);
    }
  }
  const tmpQ=new T.Quaternion(),tmpV=vec();
  function basis(k){
    const l=pos(k.b.uaL),r=pos(k.b.uaR),lat=l.clone().sub(r);
    lat.x=0;lat.normalize();
    return {mid:l.lerp(r,.5),lat,up:vec().crossVectors(forward,lat).normalize()};
  }
  function worldRotation(b,q){
    b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q));
    b.updateMatrixWorld(true);
  }
  function pose(g,collide=false){
    const k=g.rig,t=Math.max(0,g.clock-g.delay),a=g.read;
    const name=a?a.name:'Center';
    sample(k,name,t,a?a.height:.6);
    // Şut öncesi kısa ağırlık aktarımı iki yöne de aynı.
    if(g.prep>0){
      const w=Math.sin(Math.PI*g.prep)**2;
      k.b.hips.position.x+=.048*w;
      k.b.hips.position.z-=.032*w;
    }
    k.groundFix=0;
    k.place(line-.34,0,-Math.PI/2,0,0);
    // Klip geçişinde ayakkabıları ve alttaki omzu zeminin üstünde tut.
    const floor=Math.max(0,.077-Math.min(pos(k.b.uaL).y,pos(k.b.uaR).y),
      .01-Math.min(pos(k.b.toL).y,pos(k.b.toR).y));
    if(floor>0){k.obj.position.y+=floor;k.obj.updateMatrixWorld(true)}
    if(g.prep>0){
      const w=Math.sin(Math.PI*g.prep)**2;
      k.legIK(1,.235,.112,.02,1);
      k.legIK(-1,-.235,.112+.058*w,-.02,1);
    }
    const {mid,lat,up}=basis(k);
    const extend=smooth(.07,.35,t)*(1-smooth(.45,.85,t));
    const pull=g.kind==='catch'?smooth(0,.32,g.after):0;
    const chest=mid.clone().addScaledVector(up,-.135).addScaledVector(forward,.316);
    const grip=mid.clone().addScaledVector(up,-.28).addScaledVector(forward,.42);
    if(a)grip.lerp(a.target,extend);
    if(g.kind==='catch'){
      // İki el ve top için ortak, omuzlarla birlikte dönen tutuş çerçevesi.
      const d=g.local;
      grip.copy(mid).addScaledVector(up,d.y).addScaledVector(lat,d.z).addScaledVector(forward,d.x).lerp(chest,pull);
      grip.y=Math.max(grip.y,R+.148*Math.abs(lat.y));
      g.ball.copy(grip);
    }
    const contacts=[];
    for(const s of [1,-1]){
      const side=s>0?'L':'R',hand=k.b['hd'+side];
      const close=g.kind==='catch'?1:extend;
      const wrist=grip.clone().addScaledVector(lat,s*(.31-.148*close)).addScaledVector(forward,g.kind==="catch"?-.094:-.116);
      wrist.y=Math.max(.09,wrist.y);
      const pole=mid.clone().addScaledVector(lat,s*.52).addScaledVector(up,-.49).addScaledVector(forward,-.09);
      if(pole.y<.12)pole.y=.12;
      DK.ik3d.ik2(k.b['ua'+side],k.b['fa'+side],hand,wrist,pole,1);
      // Elin yerel Y ekseni orta parmağa, Z başparmağa bakar.
      const finger=forward.clone().addScaledVector(lat,-s*.16).addScaledVector(up,-.45*(1-close)).normalize();
      const over=sat((wrist.distanceTo(pos(k.b['ua'+side]))-.54)/.13);
      if(over>0)finger.lerp(pos(hand).sub(pos(k.b['fa'+side])).normalize(),over*.84).normalize();
      const across=vec().crossVectors(finger,up).normalize();
      worldRotation(hand,new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(across,finger,vec().crossVectors(across,finger))));
      contacts.push({p:pos(hand).addScaledVector(finger,.076),r:.021});
    }
    if(collide){
      const hip=pos(k.b.hips),head=pos(k.b.head);
      for(const [p,r] of [[head,.113],[mid,.14],[hip,.143],[mid.clone().lerp(hip,.33),.15],[mid.clone().lerp(hip,.66),.14]])contacts.push({p,r});
      for(const side of ['L','R']){
        for(const [a,b,r] of [['ua','fa',.06],['fa','hd',.047],['th','sn',.085],['sn','ft',.061]]){
          const start=pos(k.b[a+side]),end=pos(k.b[b+side]);
          for(let i=0;i<3;i++)contacts.push({p:start.clone().lerp(end,i/3),r});
        }
        contacts.push({p:pos(k.b['ft'+side]),r:.075});
      }
    }
    return contacts;
  }
  // Hareketli iki kürenin göreli süpürmesi, ilk temas zamanı [0,1].
  function hit(b0,b1,a,b){
    const m=b0.clone().sub(a.p),v=b1.clone().sub(b.p).sub(m);
    const c=m.lengthSq()-(R+b.r)**2,d=m.dot(v),q=v.lengthSq(),disc=d*d-q*c;
    if(c<=0)return 0;
    if(d>=0||disc<0||q<1e-12)return Infinity;
    const u=(-d-Math.sqrt(disc))/q;
    return u>=0&&u<=1?u:Infinity;
  }
  function finish(g,result,kind){
    g.result=result;g.kind=kind;g.after=0;
    g.impact=g.ball.clone();g.when=g.clock;
    if(kind==='catch'){
      const {mid,lat,up}=basis(g.rig),delta=g.ball.clone().sub(mid);
      g.local=vec(delta.dot(forward),delta.dot(up),delta.dot(lat));
    }
  }
  function read(g){
    // Vuruştan sonraki konum ve hız dışında nişan verisi kullanılmaz.
    const dt=(line-.85-g.ball.x)/g.v.x;
    const target=g.ball.clone().addScaledVector(g.v,dt);
    target.y-=4.905*dt*dt;
    target.x-=.023;
    const side=Math.abs(target.z)>.72;
    g.read={target,name:side?(target.z>0?'Right':'Left'):'Center',
      height:sat(side?(target.y-.42)/1.35:(target.y-.5)/1.3)};
  }
  function advance(g){
    g.clock+=step;
    if(g.result){
      g.after+=step;
      if(g.kind!=='catch'){
        g.ball.addScaledVector(g.v,step);g.v.y-=9.81*step;
        if(g.ball.y<R){g.ball.y=R;g.v.y=Math.abs(g.v.y)*.35;g.v.multiplyScalar(.92)}
        if(g.result==='goal'){
          const side=F.goalHalf-R;
          if(Math.abs(g.ball.z)>side){g.ball.z=Math.sign(g.ball.z)*side;g.v.z*=-.18}
          if(g.ball.y>F.goalH-R){g.ball.y=F.goalH-R;g.v.y*=-.18}
        }
        if(g.result==='goal'&&g.ball.x>line+F.goalDepth-R){
          g.ball.x=line+F.goalDepth-R;g.v.x*=-.12;g.v.z*=.12;
        }
      }
      return;
    }
    const prev=g.ball.clone();
    g.ball.addScaledVector(g.v,step);g.ball.y-=4.905*step*step;g.v.y-=9.81*step;
    if(g.clock>=g.delay&&!g.read)read(g);
    if(g.ball.x<line-1.65)return;
    const points=pose(g,true),old=g.old||points;g.old=points;
    let u=Infinity,id=-1;
    for(let i=0;i<points.length;i++){
      const h=hit(prev,g.ball,old[i],points[i]);
      if(h<u){u=h;id=i}
    }
    if(id>=0&&prev.x+u*(g.ball.x-prev.x)<line){
      g.ball.lerp(prev,1-u);
      const palm=i=>old[i].p.clone().lerp(points[i].p,u);
      const d=[palm(0).distanceTo(g.ball),palm(1).distanceTo(g.ball)];
      g.distances=d;
      if(id<2&&Math.max(...d)<=R+.023&&Math.abs(g.ball.z)<1.66){
        finish(g,'save','catch');g.v.set(0,0,0);return;
      }
      const n=g.ball.clone().sub(palm(id)).normalize();
      const velocity=points[id].p.clone().sub(old[id].p).multiplyScalar(1/step).clampLength(0,7);
      g.v.reflect(n).multiplyScalar(.36).addScaledVector(velocity,.48);
      g.v.x=-Math.max(3.4,Math.abs(g.v.x));
      finish(g,'save',id<2?'parry':'block');return;
    }
    const z=Math.abs(g.ball.z),y=g.ball.y,edge=R+F.postR;
    if(g.ball.x>=line-edge&&Math.max(z-F.goalHalf,y-F.goalH)<=edge&&
      Math.hypot(Math.min(0,g.ball.x-line),Math.min(Math.abs(z-F.goalHalf),Math.abs(y-F.goalH)))<=edge){
      finish(g,'post','post');g.v.x*=-.54;return;
    }
    if(g.ball.x>=line+R){
      const inside=z<F.goalHalf&&y<F.goalH;
      finish(g,inside?'goal':'miss',inside?'goal':'miss');
      if(inside)g.v.multiplyScalar(.54);
    }
  }
  DK.penKeeper={
    create(rig,level){
      if(!rig||!clips.CenterLow)return null;
      rig.applyMix([1,0,0,0],null);
      return {rig,delay:({kolay:.175,orta:.12,zor:.095})[level]||.12,
        ball:vec(line-F.spot,R,0),v:vec(),clock:0,after:0,carry:0,prep:0};
    },
    kick(p){
      const g=p.gk;g.prep=0;
      g.v.set(F.spot/flight,(Math.max(R,p.aimY*F.goalH)-R)/flight+4.905*flight,p.aimX*F.goalHalf/flight);
    },
    update(p,dt){
      const g=p.gk;g.carry+=dt;
      while(g.carry+1e-10>=step){advance(g);g.carry-=step}
      p.ballP=sat(g.clock/flight);
      if(g.result&&!p.result){
        p.stage='result';p.result=g.result;p.t=g.after;
        p.resultText=({goal:'GOL!',save:'KURTARDI!',post:'DİREK!',miss:'AUTA GİTTİ'})[g.result];
        return g.result;
      }
      return null;
    },
    draw(g){
      pose(g);
      return {x:g.ball.x+F.cx,y:g.ball.z+F.cy,z:g.ball.y-R,vx:g.v.x,vy:g.v.z};
    }
  };
})(window.DK,window.THREE);

