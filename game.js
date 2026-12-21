// VOIDLANCE prototype. One canvas, drawn at a fixed 960x540 and scaled to fit the window.
// Sprites come from sprites.png, positions from sprites.js.
const cv=document.getElementById('c'),g=cv.getContext('2d'),W=960,H=540;
const rnd=(a,b)=>a+Math.random()*(b-a),cl=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b,c,d)=>Math.hypot(a-c,b-d);
// keep the canvas resolution matched to the window (and sharp on high-dpi screens)
function fit(){const r=devicePixelRatio||1;cv.width=innerWidth*r;cv.height=innerHeight*r}addEventListener('resize',fit);fit();
const MAP=SPRITES;  // from sprites.js
const A=new Image();A.src='sprites.png';
const BG=[0,1,2,3,4].map(n=>{const i=new Image();i.src='bg'+n+'.jpg';return i});
// draw one sprite from the atlas, centred on x,y. s = scale, rot = radians, al = alpha
function spr(k,x,y,s=1,rot=0,al=1){const m=MAP[k];if(!m||!A.complete)return;g.save();g.translate(x,y);if(rot)g.rotate(rot);g.globalAlpha=al;g.drawImage(A,m[0],m[1],m[2],m[3],-m[2]*s/2,-m[3]*s/2,m[2]*s,m[3]*s);g.restore()}
// soft additive light blob. Used for engine flames, pickups and boss weak points
function glow(x,y,r,c,a=1){g.save();g.globalCompositeOperation='lighter';g.globalAlpha=a;const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,c);q.addColorStop(1,c+'00');g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2);g.restore()}
// settings and best score, saved in the browser so they survive a refresh
let cfg={diff:1,auto:false,al:3,best:0};try{Object.assign(cfg,JSON.parse(localStorage.getItem('vl3')||'{}'))}catch(e){}
const save=()=>{try{localStorage.setItem('vl3',JSON.stringify(cfg))}catch(e){}};
const DN=['EASY','NORMAL','HARD','INSANE'];
// how much faster waves come on each difficulty (smaller = busier)
const DR=()=>[1.15,1,.85,.6][cfg.diff];
// scene is the current screen: menu, missions, help, set, intro, play, pause, clear, over
// S holds everything about the mission that is running
let scene='menu',S=null,mt=0,btns=[],keys={},joy=null,hold=0,ptr={},tb=[];
// background stars, they drift past at different speeds
const stars=[...Array(70)].map(()=>({x:Math.random()*W,y:Math.random()*H,z:Math.random()*2+.5}));
// set up a fresh mission. o carries score and lives over from the previous one
function start(m,o){o=o||{score:0,lives:3};S={m,t:0,score:o.score,lives:o.lives,p:{x:110,y:H/2,hp:100,cd:0,inv:2,dead:0},w:[0,1,2].map(()=>({x:60,y:H/2,cd:0,a:0})),pb:[],eb:[],en:[],pu:[],fx:[],q:[],sw:null,sh:0,bm:0,bu:null,att:false,bs:[],endless:m==6,rd:0,nb:35,ns:0,es:null,bgi:null,md:0,fd:0,fin:0,nw:1.5,cl:0,intro:3.2,shake:0,warn:0};if(S.endless)S.es=Object.assign({},MS[6]);scene='intro';joy=null;hold=0;ptr={}}
// little spark particles
function fx(x,y,n,c){for(let i=0;i<n;i++){const a=Math.random()*6.28,s=rnd(40,230);S.fx.push({t:'p',x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,l:rnd(.3,.7),m:.7,c})}}
// explosion sprite plus sparks. n is the size (30+ uses the big one)
function boomAt(x,y,n){S.fx.push({t:'e',x,y,l:.55,m:.55,k:n>=30?'big':'ex'+Math.floor(Math.random()*6),s:.5+n/40});fx(x,y,Math.min(n,30),'#ff8a40')}
// fire one enemy bullet from x,y at angle a (radians) and speed sp
function eb(x,y,a,sp){S.eb.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp})}
// enemy shoots at wherever the player is right now
function aim(e,sp){eb(e.x-10,e.y,Math.atan2(S.p.y-e.y,S.p.x-e.x),sp)}
// drop a random wave from this mission's pattern list into the spawn queue
function pat(){const M=S.endless?S.es:MS[S.m],p=M.pats[Math.floor(Math.random()*M.pats.length)],y=rnd(80,H-80),[a,b]=M.set,add=o=>S.q.push(o);
 if(p=='line')for(let i=0;i<5;i++)add({at:S.t+i*.32,s:a,m:'sin',y,ph:i,hp:1});
 if(p=='strafe')for(let i=0;i<4;i++)add({at:S.t+i*.35,s:b,m:'str',y:rnd(60,H-60),hp:2});
 if(p=='pin')for(let i=0;i<3;i++){add({at:S.t+i*.5,s:b,m:'pin',y:-20,d:1,hp:2});add({at:S.t+i*.5,s:b,m:'pin',y:H+20,d:-1,hp:2})}
 if(p=='tur')add({at:S.t,s:M.tu,m:'tur',y:rnd(100,H-100),hp:5});
 if(p=='mine')for(let i=0;i<3;i++)add({at:S.t+i*.4,s:M.mn,m:'mine',y:rnd(60,H-60),hp:2});
 if(p=='hvy')add({at:S.t,s:M.hv,m:'hvy',y:rnd(120,H-120),hp:12});
 if(p=='rock')for(let i=0;i<6;i++)add({at:S.t+i*.3,s:'r'+(i%3),m:'rock',y:rnd(40,H-40),hp:6})}
// turn a queued entry into a live enemy. HP scales with difficulty
function spawn(q){S.en.push({s:q.s,m:q.m,x:W+40,y:q.y,y0:q.y,t:0,hp:q.hp*[.85,1,1.25,1.8][cfg.diff]*(S.endless?1+S.rd*.12:1),r:R[q.m],sc:SCR[q.m],cd:rnd(.6,1.6),ph:q.ph||0,d:q.d||1})}
// enemy movement and shooting, one branch per movement type
function updE(e,dt){e.t+=dt;
 if(e.m=='sin'){e.x-=170*dt;e.y=e.y0+Math.sin(e.t*3+e.ph*.5)*70}
 else if(e.m=='str')e.x-=260*dt;
 else if(e.m=='pin'){e.x-=140*dt;if(e.t<1.4)e.y+=e.d*130*dt}
 else if(e.m=='tur'){e.x-=(e.x>W-200?110:15)*dt;e.cd-=dt;if(e.cd<=0){e.cd=1.3;aim(e,240)}}
 else if(e.m=='hvy'){e.x-=(e.x>W-250?90:10)*dt;e.y+=Math.sin(e.t)*25*dt;e.cd-=dt;if(e.cd<=0){e.cd=1.8;for(let i=-1;i<=1;i++)eb(e.x-20,e.y,Math.PI+i*.25,230)}}
 else if(e.m=='mine'){e.x-=70*dt;e.y+=Math.sin(e.t*2)*18*dt}
 else e.x-=110*dt;
 if(e.m=='sin'||e.m=='str'||e.m=='pin'){e.cd-=dt;if(e.cd<=0){e.cd=rnd(1.8,3.4)*[1.2,1,.85,.55][cfg.diff];if(Math.random()<.55)aim(e,230)}}}
// build the boss for this mission. Weak points sit on its front edge (positions tuned by eye)
function mkBoss(mini,d,i=0,n=1){d=d||(mini?MS[S.m].mb:MS[S.m].fb);
 const m=MAP[d.k],sc=d.s*[1,.8,.62][n-1],w=m[2]*sc,h=m[3]*sc,cy=H*(i+1)/(n+1);
 // with several bosses each one gets its own lane so they don't pile up. Later rounds in endless are tougher
 const hp=(mini?40:70+10*Math.min(S.m,5))*[.8,1,1.3,1.9][cfg.diff]*(S.endless?1+S.rd*.12:1)*(n>1?.75:1);
 S.bs.push({mini,k:d.k,s:sc,x:W+200+i*80,y:cy,w,h,cy,amp:n==1?Math.max(0,H/2-h/2-24):Math.min(45,Math.max(0,H/(n+1)/2-h/2)),ph0:i*2.1,
  sx:W-w/2-30-(n>1?(i%2)*w*.9:0),t:0,cd:2+i*.4,cd2:3+i*.5,n:0,
  wps:POS.slice(0,d.n).map(p=>({dx:p[0]*w,dy:p[1]*h,hp,max:hp}))});S.warn=2.5}
// boss behaviour: fly in, drift up and down, fire fans and aimed bursts.
// The more weak points you have destroyed, the faster it fires.
function updBoss(B,dt){const P=S.p;B.t+=dt;if(B.x>B.sx){B.x-=90*dt;return}
 B.y=B.cy+Math.sin(B.t*.7+B.ph0)*B.amp;
 const al=B.wps.filter(q=>q.hp>0).length,ph=B.wps.length-al,ox=B.x-B.w*.35;B.cd-=dt;B.cd2-=dt;
 if(B.cd<=0){B.cd=Math.max(.7,1.7-ph*.25);const n=3+ph+(B.mini?0:1);for(let i=0;i<n;i++)eb(ox,B.y,Math.PI+(i-(n-1)/2)*.2,230)}
 if(B.cd2<=0){B.cd2=Math.max(1.5,3.2-ph*.4);B.n++;
  if(!B.mini&&al==1&&B.n%2==0){for(let i=0;i<16;i++)eb(B.x,B.y,i/16*6.283,160)}
  else{const a=Math.atan2(P.y-B.y,P.x-ox);for(let i=0;i<3;i++)eb(ox,B.y,a,200+i*60)}}
 if(Math.abs(P.x-B.x)<B.w*.45&&Math.abs(P.y-B.y)<B.h*.45)hurt(30)}
// boss is dead: big explosions, score, and after a short pause the mission ends
function killBoss(B){S.score+=B.mini?800:3000;for(let i=0;i<7;i++)boomAt(B.x+rnd(-B.w/3,B.w/3),B.y+rnd(-B.h/3,B.h/3),30);S.shake=.9;
 S.bs=S.bs.filter(b=>b!==B);
 if(S.endless)S.pu.push({x:B.x,y:B.y-20,k:'health',t:0},{x:B.x,y:B.y+20,k:['missile','beam','burst','shield'][Math.floor(Math.random()*4)],t:0});
 if(!S.bs.length){S.eb=[];if(!B.mini&&!S.endless)S.cl=2.8}}
// damage one weak point. When the last one goes the boss dies
function wpHit(B,q,d){if(q.hp<=0)return;q.hp-=d;if(q.hp<=0){q.hp=0;boomAt(B.x+q.dx,B.y+q.dy,26);S.score+=300;S.shake=.4;if(B.wps.every(w=>w.hp<=0))killBoss(B)}}
// player bullet against the boss. Weak points are checked first, then the hull just soaks the shot up.
// (The hull box has to be narrower than the weak point spots or bullets never reach them.)
function bossHit(b){for(const B of S.bs){if(B.x>W-40)continue;
 for(const q of B.wps)if(q.hp>0&&dist(b.x,b.y,B.x+q.dx,B.y+q.dy)<32){b.dead=1;fx(b.x,b.y,3,'#ff6040');S.score+=1;wpHit(B,q,b.d);return}
 if(Math.abs(b.x-B.x)<B.w*.3&&Math.abs(b.y-B.y)<B.h*.45){b.dead=1;fx(b.x,b.y,2,'#aaccff');return}}}
// nA = number of ships in the formation (you + linked wingmen), super weapons scale with it
// shR = mirror shield radius
const nA=()=>1+(S.att?cfg.al:0),shR=()=>44+10*nA();
// endless mode: waves never stop and get busier. Every 40-50 seconds a boss round starts
function endless(dt){if(S.bs.length||S.cl)return;S.t+=dt;S.nw-=dt;
 if(S.t>=S.nb){S.rd++;S.ns=S.t;S.nb=S.t+rnd(40,50);bossRound()}
 else if(S.nw<=0){pat();S.nw=Math.max(.7,2.4-S.rd*.15)*rnd(.8,1.2)*DR()}}
// picks random bosses for the round. Round 1-2 is a mini-boss, from round 3 there is a chance of two at once, from round 6 even three
function bossRound(){const r=S.rd,pick=a=>a[Math.floor(Math.random()*a.length)],e=S.es;
 e.set=pick([['e_r1','e_r2'],['bug_r','i_y'],['bug_g','bug_b'],['i_g','e_b1'],['bug_p','i_p'],['e_y1','bug_b2']]);
 e.tu=pick(['pod1','pod2','pod3']);e.mn=pick(['mine1','mine2']);e.hv=pick(['cr1','cr2']);S.bgi=Math.floor(rnd(0,5));
 let n=1;const x=Math.random();if(r>=3&&x<.4)n=2;if(r>=6&&x<.2)n=3;
 for(let i=0;i<n;i++){const mini=r<2||(n==1&&Math.random()<.2),
  b=mini?pick([['m1',1.1],['m2',1.1],['m3',1.1]]):pick([['b1',1.5],['b2',1.4],['b3',1.5],['b4',1.2],['b5',1.5],['b6',1.4]]);
  mkBoss(mini,{k:b[0],s:b[1],n:mini?1:Math.min(n>1?3:4,2+Math.floor(rnd(0,1+r/3)))},i,n)}}
// everything the wingmen and missiles can aim at
function tg(){const t=S.en.map(e=>[e.x,e.y]);S.bs.forEach(B=>B.wps.forEach(q=>q.hp>0&&t.push([B.x+q.dx,B.y+q.dy])));return t}
// player takes damage. Shield and the short invincibility after a hit block it
function hurt(d){const P=S.p;if(P.inv>0||S.sh>0||P.dead>0)return;P.hp-=d*(cfg.diff==3?1.7:1);P.inv=.7;S.shake=.35;fx(P.x,P.y,10,'#66ffff');
 if(P.hp<=0){boomAt(P.x,P.y,30);S.lives--;P.dead=1.3;S.sw=null;S.att=false}}
// fire the super weapon you are holding. Power scales with how many ships are linked
function special(){if(!S.sw||S.p.dead>0)return;const n=nA(),P=S.p,k=S.sw;S.sw=null;
 if(k=='missile')for(let i=0;i<4*n;i++){const a=-.9+i/(4*n-1||1)*1.8;S.pb.push({x:P.x+20,y:P.y,vx:Math.cos(a)*380,vy:Math.sin(a)*380,d:5,h:1,l:4,m:1})}
 if(k=='beam')S.bm=1.8;
 if(k=='burst')S.bu={x:P.x,y:P.y,r:0,R:150+60*n,hit:new Set()};
 if(k=='shield')S.sh=4+1.5*n}
// mission finished: lives bonus, save best score, show the results screen
function clearScene(){S.score+=S.lives*1000;cfg.best=Math.max(cfg.best,S.score);save();scene='clear'}
// main update, runs every frame while playing
function upd(dt){const P=S.p,M=MS[S.m],dm=[.8,1,1.25,1.6][cfg.diff];
 if(S.cl>0){S.cl-=dt;if(S.cl<=0)return clearScene()}
 if(S.warn>0)S.warn-=dt;
 // movement input from keys or the touch joystick
 let dx=0,dy=0;if(keys.ArrowLeft||keys.a)dx--;if(keys.ArrowRight||keys.d)dx++;if(keys.ArrowUp||keys.w)dy--;if(keys.ArrowDown||keys.s)dy++;
 if(joy){dx=joy.dx;dy=joy.dy}
 if(P.dead>0){P.dead-=dt;if(P.dead<=0){if(S.lives<=0){cfg.best=Math.max(cfg.best,S.score);if(S.endless)cfg.ew=Math.max(cfg.ew||0,S.rd);save();scene='over';return}P.hp=100;P.inv=2.5;P.x=110;P.y=H/2}}
 else{P.x=cl(P.x+dx*300*dt,25,W-25);P.y=cl(P.y+dy*300*dt,25,H-25);P.cd-=dt;
  if((keys[' ']||hold||cfg.auto)&&P.cd<=0){P.cd=.14;for(const o of[-9,9])S.pb.push({x:P.x+30,y:P.y+o,vx:720,vy:0,d:1,l:1.5})}}
 P.inv-=dt;
 // the mission clock stops while a boss is on screen. Boss triggers and wave spawns happen here
 if(S.endless)endless(dt);
 else if(!S.bs.length&&!S.cl){S.t+=dt;
  if(M.mini&&!S.md&&S.t>=M.mini){S.md=1;mkBoss(1)}
  else if(M.fb&&!S.fd&&S.t>=M.bt){S.fd=1;mkBoss(0)}
  else if(!M.fb&&S.t>=M.len&&!S.en.length&&!S.q.length&&!S.fin){S.fin=1;S.cl=1.5}
  S.nw-=dt;if(S.nw<=0&&S.t<M.len-3&&!(M.fb&&S.t>M.bt-4)){pat();S.nw=M.rate*rnd(.8,1.2)*DR()}}
 S.q=S.q.filter(q=>{if(S.t>=q.at){spawn(q);return false}return true});
 S.bs.slice().forEach(B=>updBoss(B,dt));
 S.en.forEach(e=>{updE(e,dt);
  if(P.dead<=0&&dist(e.x,e.y,P.x,P.y)<e.r+16){if(S.sh>0)e.hp-=3*dt*60/10;else if(P.inv<=0){hurt(e.m=='rock'?15:25);e.hp-=e.m=='rock'?3:99}}});
 // wingmen follow you, or dock and aim at the nearest target when linked
 const T=tg();S.w.forEach((w,i)=>{if(i>=cfg.al)return;
  const o=(S.att?[[-6,-36],[-6,36],[-44,0]]:[[-70,-62],[-70,62],[-125,0]])[i],k=Math.min(1,(S.att?16:4)*dt);w.x+=(P.x+o[0]-w.x)*k;w.y+=(P.y+o[1]-w.y)*k;
  let a=0,b=1e9;if(S.att)T.forEach(t=>{const d=dist(t[0],t[1],w.x,w.y);if(d<b){b=d;a=Math.atan2(t[1]-w.y,t[0]-w.x)}});
  w.a+=(a-w.a)*Math.min(1,10*dt);w.cd-=dt;
  if(w.cd<=0&&P.dead<=0){w.cd=S.att?.2:.3;S.pb.push({x:w.x+20*Math.cos(w.a),y:w.y+20*Math.sin(w.a),vx:Math.cos(w.a)*650,vy:Math.sin(w.a)*650,d:.8,l:1.5})}});
 // player bullets: missiles steer toward a target, then hit checks
 S.pb.forEach(b=>{b.x+=b.vx*dt;b.y+=b.vy*dt;b.l-=dt;
  if(b.h){let bd=1e9,tt=null;T.forEach(t=>{const d=dist(t[0],t[1],b.x,b.y);if(d<bd){bd=d;tt=t}});
   if(tt){const a=Math.atan2(tt[1]-b.y,tt[0]-b.x),c=Math.atan2(b.vy,b.vx),da=Math.atan2(Math.sin(a-c),Math.cos(a-c)),n=c+cl(da,-6*dt,6*dt),sp=Math.hypot(b.vx,b.vy);b.vx=Math.cos(n)*sp;b.vy=Math.sin(n)*sp}}
  for(const e of S.en)if(!b.dead&&dist(b.x,b.y,e.x,e.y)<e.r+6){b.dead=1;e.hp-=b.d;fx(b.x,b.y,2,'#ffd060');break}
  if(!b.dead&&S.bs.length)bossHit(b)});
 S.pb=S.pb.filter(b=>!b.dead&&b.l>0&&b.x<W+30&&b.x>-30&&b.y>-30&&b.y<H+30);
 // lance beam
 if(S.bm>0){S.bm-=dt;const w=10+8*nA();S.en.forEach(e=>{if(e.x>P.x&&Math.abs(e.y-P.y)<w+e.r)e.hp-=40*dt});
  S.bs.slice().forEach(B=>B.wps.slice().forEach(q=>{if(B.x+q.dx>P.x&&Math.abs(B.y+q.dy-P.y)<w+16)wpHit(B,q,30*dt)}))}
 // nova burst ring
 if(S.bu){const u=S.bu;u.r+=700*dt;S.en.forEach(e=>{if(!u.hit.has(e)&&dist(e.x,e.y,u.x,u.y)<u.r){u.hit.add(e);e.hp-=8}});
  S.eb=S.eb.filter(b=>dist(b.x,b.y,u.x,u.y)>u.r);
  S.bs.slice().forEach(B=>B.wps.slice().forEach(q=>{if(!u.hit.has(q)&&dist(B.x+q.dx,B.y+q.dy,u.x,u.y)<u.r){u.hit.add(q);wpHit(B,q,25)}}));
  if(u.r>u.R)S.bu=null}
 if(S.sh>0)S.sh-=dt;
 // enemy bullets. The mirror shield turns them around
 S.eb.forEach(b=>{b.x+=b.vx*dt*dm;b.y+=b.vy*dt*dm;
  if(S.sh>0&&dist(b.x,b.y,P.x,P.y)<shR()){b.dead=1;S.pb.push({x:b.x,y:b.y,vx:-b.vx*1.3,vy:-b.vy*1.3,d:3,l:2});fx(b.x,b.y,3,'#66aaff')}
  else if(P.dead<=0&&dist(b.x,b.y,P.x,P.y)<14){b.dead=1;hurt(10)}});
 S.eb=S.eb.filter(b=>!b.dead&&b.x>-20&&b.x<W+20&&b.y>-20&&b.y<H+20);
 // remove dead enemies, add score, sometimes drop a pickup
 S.en=S.en.filter(e=>{if(e.hp<=0){boomAt(e.x,e.y,e.m=='hvy'?30:16);S.score+=e.sc;
  if(Math.random()<(e.m=='hvy'?.6:.12))S.pu.push({x:e.x,y:e.y,k:['missile','beam','burst','shield','health'][Math.floor(Math.random()*5)],t:0});return false}
  return e.x>-70&&e.y>-90&&e.y<H+90});
 S.pu.forEach(u=>{u.x-=50*dt;u.t+=dt;if(P.dead<=0&&dist(u.x,u.y,P.x,P.y)<34){u.dead=1;if(u.k=='health')P.hp=Math.min(100,P.hp+35);else S.sw=u.k}});
 S.pu=S.pu.filter(u=>!u.dead&&u.x>-30);
 S.fx.forEach(f=>{f.l-=dt;if(f.t=='p'){f.x+=f.vx*dt;f.y+=f.vy*dt}});S.fx=S.fx.filter(f=>f.l>0);
 stars.forEach(s=>{s.x-=s.z*60*dt;if(s.x<0){s.x=W;s.y=Math.random()*H}})}
// draw a menu button and remember where it is so taps can find it
function btn(x,y,w,h,l,fn,fs=22){btns.push({x,y,w,h,fn});g.fillStyle='#16224acc';g.strokeStyle='#6cf';g.lineWidth=2;g.beginPath();g.roundRect(x,y,w,h,10);g.fill();g.stroke();g.fillStyle='#fff';g.font='bold '+fs+'px system-ui,sans-serif';g.textAlign='center';g.fillText(l,x+w/2,y+h/2+fs*.36)}
// text helper
function T(t,x,y,fs,c='#fff',al='center'){g.fillStyle=c;g.font=fs+'px system-ui,sans-serif';g.textAlign=al;g.fillText(t,x,y)}
// scrolling background. Every second copy is mirrored so the seam doesn't show
function bgDraw(){const bi=S&&scene!='menu'&&scene!='missions'&&scene!='help'&&scene!='set'?(S.bgi==null?MS[S.m].bg:S.bgi):0,im=BG[bi];
 g.fillStyle='#05060f';g.fillRect(0,0,W,H);if(!im.complete||!im.width)return;
 const bw=im.width*H/im.height,o=(mt*(scene=='play'?22:8))%(bw*2);
 for(let i=-1;i<4;i++){g.save();g.translate(i*bw-o+(i%2?bw:0),0);g.scale(i%2?-1:1,1);g.drawImage(im,0,0,bw,H);g.restore()}
 g.fillStyle='#00000055';g.fillRect(0,0,W,H);
 stars.forEach(s=>{g.fillStyle=`rgba(255,255,255,${.25+s.z*.25})`;g.fillRect(s.x,s.y,s.z,s.z)})}
// everything in the play field plus the HUD and touch buttons
function drawGame(){const P=S.p;
 S.pu.forEach(u=>{glow(u.x,u.y,26,'#88ccff',.6);spr('pu_'+u.k,u.x,u.y+Math.sin(u.t*4)*4,1)});
 S.en.forEach(e=>spr(e.s,e.x,e.y,SC[e.m],e.m=='rock'?e.t*.8:0));
 S.bs.forEach(B=>{spr(B.k,B.x,B.y,B.s);B.wps.forEach(q=>{if(q.hp>0){const p=.6+.4*Math.sin(mt*8);glow(B.x+q.dx,B.y+q.dy,26,'#ff2020',p);g.fillStyle='#300';g.fillRect(B.x+q.dx-18,B.y+q.dy-28,36,4);g.fillStyle='#f44';g.fillRect(B.x+q.dx-18,B.y+q.dy-28,36*q.hp/q.max,4)}})})
 if(S.bm>0){const w=10+8*nA(),m=MAP.beam;g.save();g.globalCompositeOperation='lighter';g.globalAlpha=.9;g.drawImage(A,m[0],m[1],m[2],m[3],P.x+20,P.y-w,W-P.x,w*2);g.restore()}
 g.save();g.globalCompositeOperation='lighter';
 S.pb.forEach(b=>{if(b.m)glow(b.x,b.y,18,'#ff8040',.9);spr('bolt',b.x,b.y,b.m?1.6:1,Math.atan2(b.vy,b.vx))});
 S.eb.forEach(b=>spr('orb',b.x,b.y,.8));g.restore();
 S.w.forEach((w,i)=>{if(i<cfg.al){if(S.att)glow(w.x,w.y,22,'#66aaff',.35);spr('p'+(i+1),w.x,w.y,.62,S.att?w.a:0)}});
 if(P.dead<=0&&(P.inv<=0||Math.floor(mt*20)%2)){glow(P.x-30,P.y,16+Math.random()*6,'#ffaa40',.8);spr('p0',P.x,P.y,.8)}
 if(S.sh>0){g.save();g.globalCompositeOperation='lighter';g.strokeStyle='#5af';g.lineWidth=3;g.globalAlpha=.6+.3*Math.sin(mt*12);g.beginPath();g.arc(P.x,P.y,shR(),0,7);g.stroke();g.restore();glow(P.x,P.y,shR(),'#3377ff',.3)}
 if(S.bu){g.save();g.globalCompositeOperation='lighter';g.strokeStyle='#d6f';g.lineWidth=6;g.globalAlpha=1-S.bu.r/S.bu.R;g.beginPath();g.arc(S.bu.x,S.bu.y,S.bu.r,0,7);g.stroke();g.restore()}
 g.save();g.globalCompositeOperation='lighter';S.fx.forEach(f=>{const a=Math.max(0,f.l/f.m);if(f.t=='p'){g.globalAlpha=a;g.fillStyle=f.c;g.beginPath();g.arc(f.x,f.y,1+a*3,0,7);g.fill()}else spr(f.k,f.x,f.y,f.s*(1.6-a*.6),0,a)});g.restore();
 const M=MS[S.m],tgt=M.fb?M.bt:M.len;  // endless uses S.nb / S.ns instead
 T('SCORE '+S.score,16,32,22,'#fff','left');
 for(let i=0;i<S.lives;i++)spr('p0',24+i*30,62,.4);
 g.fillStyle='#123';g.fillRect(16,82,160,10);g.fillStyle=P.hp>35?'#4f8':'#f55';g.fillRect(16,82,Math.max(0,P.hp)*1.6,10);
 T(S.endless?'ENDLESS - ROUND '+(S.rd+1):'MISSION '+(S.m+1)+' - '+M.n,W-16,26,16,'#9cf','right');
 g.fillStyle='#123a';g.fillRect(W/2-150,50,300,8);g.fillStyle='#6cf';g.fillRect(W/2-150,50,300*cl(S.endless?(S.t-S.ns)/(S.nb-S.ns):S.t/tgt,0,1),8);
 if(M.mini){g.fillStyle='#fa4';g.fillRect(W/2-150+300*M.mini/tgt-1,46,3,16)}
 if(M.fb){g.fillStyle='#f44';g.fillRect(W/2+148,46,3,16)}
 T(S.bs.length?(S.bs.length>1?'BOSSES x'+S.bs.length:S.bs[0].mini?'MINI-BOSS':'BOSS'):S.endless?'NEXT BOSS IN '+Math.max(0,Math.ceil(S.nb-S.t))+'s':M.fb?'BOSS IN '+Math.max(0,Math.ceil(tgt-S.t))+'s':'CLEAR IN '+Math.max(0,Math.ceil(M.len-S.t))+'s',W/2,78,14,'#cde');
 if(S.sw){spr('pu_'+S.sw,26,H-46,1);T(SWN[S.sw]+' x'+nA(),52,H-40,15,'#fd8','left')}
 T('LINK '+(S.att?'ON  x'+nA():'OFF'),16,H-12,14,S.att?'#8f8':'#89a','left');
 if(S.warn>0&&Math.floor(mt*4)%2)T('WARNING',W/2,H/2,46,'#f55');
 btn(W/2-24,88,48,32,'II',()=>{scene='pause';joy=null;hold=0},20);
 tb=[];if('ontouchstart' in window||navigator.maxTouchPoints>0){tb=[{id:'fire',x:W-90,y:H-85,r:52,l:'FIRE',c:'#ff5555'},{id:'sp',x:W-215,y:H-65,r:38,l:'SPEC',c:'#ffdd44'},{id:'lk',x:W-90,y:H-195,r:38,l:'LINK',c:'#66ccff'}];
  // touch buttons: dark disc, coloured ring, and an icon cut from the sprite sheet
  tb.forEach(t=>{const on=t.id=='fire'?hold:t.id=='lk'?S.att:!!S.sw;
   g.fillStyle=(t.id=='fire'&&hold)?'#552233cc':'#0a1230aa';g.beginPath();g.arc(t.x,t.y,t.r,0,7);g.fill();
   g.strokeStyle=on?'#ffffff':t.c;g.lineWidth=3;g.stroke();
   if(on)glow(t.x,t.y,t.r+8,'#66aaff',.25);
   if(t.id=='fire')spr('bolt',t.x,t.y-8,2.2,-Math.PI/2);
   else if(t.id=='sp')spr('pu_'+(S.sw||'burst'),t.x,t.y-7,1.3,0,S.sw?1:.35);
   else spr('p1',t.x,t.y-7,.75,-Math.PI/2);
   T(t.l,t.x,t.y+t.r-12,13)})}
 if(joy){g.strokeStyle='#fff6';g.lineWidth=3;g.beginPath();g.arc(joy.ox,joy.oy,50,0,7);g.stroke();g.fillStyle='#fff4';g.beginPath();g.arc(joy.ox+joy.dx*40,joy.oy+joy.dy*40,22,0,7);g.fill()}}
// the screens drawn on top of the game: intro card, pause, mission clear, game over
function overlay(){
 if(scene=='intro'){const M=MS[S.m];g.fillStyle='#0008';g.fillRect(0,0,W,H);T(S.endless?'ENDLESS':'MISSION '+(S.m+1),W/2,200,54,'#6cf');T(S.endless?'HOW LONG CAN YOU SURVIVE?':M.n,W/2,260,34);
  T(M.txt.slice(0,Math.floor((3.2-S.intro)*34)),W/2,H-60,18,'#cde');T('tap to skip',W/2,H-24,13,'#789')}
 if(scene=='pause'){g.fillStyle='#000b';g.fillRect(0,0,W,H);T('PAUSED',W/2,170,52);btn(W/2-130,230,260,56,'RESUME',()=>{scene='play'});btn(W/2-130,300,260,56,'QUIT TO MENU',()=>{scene='menu'})}
 if(scene=='clear'){g.fillStyle='#000b';g.fillRect(0,0,W,H);T('MISSION COMPLETE',W/2,150,50,'#6f8');T('Score '+S.score+'   Best '+cfg.best,W/2,200,24);T('Lives bonus included',W/2,230,15,'#89a');
  if(S.m<5)btn(W/2-140,260,280,56,'NEXT MISSION',()=>start(S.m+1,{score:S.score,lives:Math.min(5,S.lives+1)}));else T('CAMPAIGN COMPLETE - prototype ends here',W/2,290,22,'#fd8');
  btn(W/2-140,330,280,56,'MENU',()=>{scene='menu'})}
 if(scene=='over'){g.fillStyle='#000b';g.fillRect(0,0,W,H);T('GAME OVER',W/2,160,54,'#f66');T('Score '+S.score+'   Best '+cfg.best,W/2,205,24);if(S.endless)T('Reached round '+S.rd+'   (best '+(cfg.ew||0)+')',W/2,232,16,'#9cf');
  btn(W/2-140,250,280,56,'RETRY MISSION',()=>start(S.m));btn(W/2-140,320,280,56,'MENU',()=>{scene='menu'})}}
// title screen, mission select, help and settings
function drawMenu(){const cx=W/2,y=Math.sin(mt*1.5)*8,m=scene=='menu';
 const gr=g.createLinearGradient(cx-260,0,cx+260,0);gr.addColorStop(0,'#6cf');gr.addColorStop(1,'#b8f');
 g.save();g.shadowColor='#6cf';g.shadowBlur=24;g.fillStyle=gr;g.font='bold 88px system-ui,sans-serif';g.textAlign='center';g.fillText('VOIDLANCE',cx,m?130:100);g.restore();
 g.fillStyle='#fa4';g.beginPath();g.roundRect(cx-100,m?146:116,200,26,13);g.fill();T('PROTOTYPE BUILD v0.4',cx,m?164:134,14,'#210');
 if(m){spr('p0',150,310+y,2);spr('p1',100,380-y,1.3);spr('p2',100,240-y,1.3);spr('b1',W-140,300-y,1.5,0,.8);spr('e_r1',W-330,160+y,1.2);spr('bug_g',W-300,430-y,1.2);
  btn(cx-130,184,260,46,'CAMPAIGN',()=>start(0));btn(cx-130,238,260,46,'ENDLESS',()=>start(6));btn(cx-130,292,260,46,'MISSION SELECT',()=>{scene='missions'});btn(cx-130,346,260,46,'HOW TO PLAY',()=>{scene='help'});btn(cx-130,400,260,46,'SETTINGS',()=>{scene='set'});
  T('BEST SCORE  '+cfg.best+(cfg.ew?'     ENDLESS ROUND '+cfg.ew:''),cx,478,17,'#9ab');T('Early prototype - sprites from supplied sheet, more content in development',cx,H-16,13,'#789')}
 else if(scene=='missions'){MS.slice(0,6).forEach((M,i)=>btn(cx-330+(i%3)*224,200+Math.floor(i/3)*100,212,84,'M'+(i+1)+'  '+M.n,()=>start(i),16));btn(cx-110,430,220,52,'BACK',()=>{scene='menu'})}
 else if(scene=='help'){['MOVE: left joystick  /  WASD or arrows','FIRE: right side  /  Space','SPECIAL: SPEC button  /  X  (needs a pickup)','LINK ships: LINK button  /  C  (turrets aim themselves, supers scale up)','Red glowing weak points are the only boss targets','Pause: II button  /  Esc or P     Debug: N = boss, M = mini-boss','ENDLESS: bosses come in rounds, sometimes several at once'].forEach((t,i)=>T(t,cx,200+i*34,19,'#dfe8ff'));btn(cx-110,430,220,52,'BACK',()=>{scene='menu'})}
 else{btn(cx-170,200,340,52,'DIFFICULTY: '+DN[cfg.diff],()=>{cfg.diff=(cfg.diff+1)%4;save()});btn(cx-170,262,340,52,'AUTO-FIRE: '+(cfg.auto?'ON':'OFF'),()=>{cfg.auto=!cfg.auto;save()});
  btn(cx-170,324,340,52,'AI ALLIES: '+cfg.al,()=>{cfg.al=(cfg.al+1)%4;save()});btn(cx-170,386,340,44,'RESET BEST SCORE',()=>{cfg.best=0;save()},18);btn(cx-110,444,220,48,'BACK',()=>{scene='menu'})}}
// one frame. Menus draw their own stuff, the rest goes through drawGame()
function draw(){const sc=Math.min(cv.width/W,cv.height/H),ox=(cv.width-W*sc)/2,oy=(cv.height-H*sc)/2;
 g.setTransform(1,0,0,1,0,0);g.fillStyle='#05060f';g.fillRect(0,0,cv.width,cv.height);g.setTransform(sc,0,0,sc,ox,oy);
 if(S&&S.shake>0){g.translate(rnd(-1,1)*S.shake*18,rnd(-1,1)*S.shake*18);S.shake-=.02}
 g.beginPath();g.rect(0,0,W,H);g.clip();btns=[];bgDraw();
 if(!S||scene=='menu'||scene=='missions'||scene=='help'||scene=='set'){drawMenu();return}
 drawGame();overlay()}
// convert a pointer event into game coordinates (960x540)
function V(e){const sc=Math.min(cv.width/W,cv.height/H)/(devicePixelRatio||1),r=cv.getBoundingClientRect();return{x:(e.clientX-r.left-(r.width-W*sc)/2)/sc,y:(e.clientY-r.top-(r.height-H*sc)/2)/sc}}
// touch / mouse. Buttons first, then the on-screen controls, then the free joystick on the left half
cv.addEventListener('pointerdown',e=>{e.preventDefault();const v=V(e),b=btns.find(b=>v.x>=b.x&&v.x<=b.x+b.w&&v.y>=b.y&&v.y<=b.y+b.h);if(b){b.fn();return}
 if(scene=='intro'){S.intro=0;return}if(scene!='play')return;
 const t=tb.find(t=>dist(v.x,v.y,t.x,t.y)<t.r+10);
 if(t){if(t.id=='fire'){hold=1;ptr[e.pointerId]='fire'}else if(t.id=='sp')special();else S.att=!S.att;return}
 if(v.x<W*.5&&!joy){joy={id:e.pointerId,ox:v.x,oy:v.y,dx:0,dy:0};ptr[e.pointerId]='joy'}else if(v.x>=W*.5){hold=1;ptr[e.pointerId]='fire'}});
cv.addEventListener('pointermove',e=>{if(joy&&joy.id==e.pointerId){const v=V(e);let dx=(v.x-joy.ox)/50,dy=(v.y-joy.oy)/50,m=Math.hypot(dx,dy);if(m>1){dx/=m;dy/=m}joy.dx=dx;joy.dy=dy}});
function up(e){if(ptr[e.pointerId]=='joy')joy=null;if(ptr[e.pointerId]=='fire')hold=0;delete ptr[e.pointerId]}
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
// keyboard. N and M are test keys that jump to the boss / mini-boss
addEventListener('keydown',e=>{const k=e.key.length==1?e.key.toLowerCase():e.key;keys[k]=1;if(k==' ')e.preventDefault();
 if(scene=='menu'&&k=='Enter')start(0);
 if(scene=='play'){const M=MS[S.m];if(k=='x'||k=='Shift')special();if(k=='c')S.att=!S.att;if(k=='n')S.t=Math.max(S.t,S.endless?S.nb:(M.bt||M.len));if(k=='m'&&M.mini)S.t=Math.max(S.t,M.mini)}
 if((k=='Escape'||k=='p')&&(scene=='play'||scene=='pause'))scene=scene=='play'?'pause':'play'});
addEventListener('keyup',e=>{keys[e.key.length==1?e.key.toLowerCase():e.key]=0});
// main loop
let last=performance.now();
(function loop(n){const dt=Math.min(.05,(n-last)/1000);last=n;mt+=dt;
 if(scene=='intro'){S.intro-=dt;if(S.intro<=0)scene='play'}
 if(scene=='play')upd(dt);else if(!S||scene=='menu'||scene=='missions'||scene=='help'||scene=='set')stars.forEach(s=>{s.x-=s.z*40*dt;if(s.x<0){s.x=W;s.y=Math.random()*H}});
 draw();requestAnimationFrame(loop)})(last);
