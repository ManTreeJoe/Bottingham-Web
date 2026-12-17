// Keep existing Home Screen shortcuts pointing to the playable sample village.
if(location.pathname==='/'&&location.hash==='#village')location.replace('/demo/#village')
const motionPref=matchMedia('(prefers-reduced-motion: reduce)')
;
// Each step keeps one boot fixed in world space. The free boot passes it
// on an arc, settling into the next contact at the end of the step.
function gait(progress,length){
 const f=progress%1,side=Math.floor(progress)%2?-1:1
 const lift=Math.sin(Math.PI*f)
 const planted=(.5-f)*length
 const passing=(f-.5-Math.sin(2*Math.PI*f)/Math.PI)*length
 return {feet:[1,-1].map(sign=>sign===side?[planted,0]:[passing,lift]),bob:lift*lift,swing:side*Math.cos(Math.PI*f)}
}
// A shared 1.55s collision pose. The seated bot lands on its hips, then
// bounces twice. Its partner rolls back until the shoulder meets the ground.
function landing(t,side,seated){
 const arc=(start,duration,height)=>{
  const u=(t-start)/duration
  return u<0||u>1?0:4*height*u*(1-u)
 }
 const recover=Math.min(1,Math.max(0,(t-1)/.55))
 const weight=1-recover*recover*(3-2*recover)
 const amount=Math.min(1,t/(seated ? .32:.4))*weight
 const sit=seated?amount:0
 const angle=side*(seated ? .16*amount+.16*arc(.32,.3,1):1.52*amount)
 const lift=seated?arc(0,.32,10)+arc(.32,.28,8)+arc(.6,.16,2.4):
  arc(0,.4,14)+arc(.4,.18,3)+13*Math.sin(Math.abs(angle))
 return {angle,sit,side,lift,dx:side*(seated?9:12)*amount,phase:t,stars:!seated&&t>.38&&t<1.18}
}
// Cursor speed is in screen pixels per second, independent of village zoom.
// A damped pendulum pivots at the collar. Integrate in small steps so a
// missed frame or a sudden reversal can't send the boots over the head.
function swingGrip(g,vx,vy,dt){
 dt=Math.min(.1,Math.max(0,dt))
 const speed=Math.hypot(vx,vy),force=Math.tanh(speed/950)
 const target=.77*force*vx/Math.max(1,speed)
 g.energy=force+((g.energy||0)-force)*Math.exp(-dt*(force>(g.energy||0)?32:5))
 g.phase=((g.phase||0)+dt*(6+23*g.energy))%(2*Math.PI)
 let angle=g.angle||0,omega=g.omega||0
 const frequency=13+13*g.energy
 for(let remaining=dt;remaining>0;remaining-=1/120){
  const h=Math.min(remaining,1/120)
  omega+=h*((target-angle)*frequency**2-omega*(9+6*g.energy))
  angle+=omega*h
  if(Math.abs(angle)>1.05){angle=Math.sign(angle)*1.05;omega*=-.18}
 }
 g.angle=angle;g.omega=omega
 const kick=Math.sin(g.phase)*g.energy
 return {angle:angle+.19*kick,kick,energy:g.energy}
}
// Each knot is a boot position and the apparent height of a traveler in
// the 2172 x 724 painting. Both registered skies use these same paths.
const bannerPaths=[
 [[123,502,34],[119,524,38],[112,543,42],[134,558,46],[165,571,49],[195,588,54],[234,599,59],[282,614,65],[332,632,71],[367,645,75]],
 [[1608,565,28],[1665,552,31],[1728,539,34],[1771,536,36],[1820,541,39],[1878,551,43],[1936,559,49],[1982,574,53],[2028,591,59],[2076,612,67],[2131,632,76]]
].map(paintedTrail)
// From the fence on the far hillside, past the shrubs to the bridge parapet.
const hillside=paintedTrail([[1478,629,15],[1505,619,17],[1532,607,20],[1550,591,22],[1574,578,25],[1608,565,28]])
function paintedTrail(knots){
 let length=0
 const points=knots.map(([x,y,h],i)=>{
  if(i)length+=Math.hypot(x-knots[i-1][0],y-knots[i-1][1])
  return {x,y,h,s:length}
 })
 return {points,length}
}
function bannerPoint(path,s){
 const i=Math.max(1,path.points.findIndex(p=>p.s>=s))
 const a=path.points[i-1],b=path.points[i],d=b.s-a.s,u=(s-a.s)/d
 return {x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u,h:a.h+(b.h-a.h)*u,dx:(b.x-a.x)/d,dy:(b.y-a.y)/d}
}
// Keep the full pointer target. Shrink only the art around the boots.
let procession=[],bannerTime
function bannerWalker(el,i,mini=false){
 const size=mini?.65:1
 const part=selector=>el.querySelector(selector)
 const body=part('.body'),head=part('.head'),feet=[part('.boot0'),part('.boot1')]
 const arms=[part('.arm0'),part('.arm1')],turn=part('.turn')
 const eyes=part('.lenses'),path=bannerPaths[i%2]
 const shift=(node,x,y)=>node.setAttribute('transform','translate('+x+' '+y+')')
 const actor={el,path,s:path.length*[.25,.65,.77,.36,.04,.95][i],dir:[1,-1,-1,1,1,-1][i],
  rest:0,hello:0,cool:0,stride:0,offset:0,speed:.62+i%3*.054}
 actor.paint=(p,left,scale,dark,walk)=>{
  const {offset,hello,stride,toss}=actor
  const dir=toss?1:actor.dir
  const h=p.h*scale,unit=h/17
  const heading=toss?(walk?p.dx:toss.vx):dir*(p.dx<-.2?-1:1)
  const facing=hello?actor.face:heading<0?-1:1
  const x=p.x-p.dy*offset,y=p.y+p.dx*offset
  actor.point={x,y,h:p.h}
  el.style.transform='translate3d('+(left+x*scale-8*unit)+'px,'+(y*scale-18*unit)+'px,0) scale('+unit+')'
  el.style.zIndex=String(toss?1000:Math.round(y))
  const kick=toss?.grip?.kick||0,angle=toss?.grip?.angle||0
  const squash=(toss?.squash||0)*.22
  const shadow=part('ellipse')
  if(shadow){
   const height=(toss?.altitude||0)*17/(p.h*size)
   shadow.setAttribute('cy',17+height)
   shadow.setAttribute('opacity',Math.max(0,1-height/55))
  }
  turn.style.transform='scaleX('+facing+') translateY('+(8*(1-size))+'px) scale('+size+')'
  const blink=((bannerTime||0)/1000+1+i*1.37)%(3.7+i*.27)<.14
  eyes.setAttribute('transform',blink?'translate(0 4.8) scale(1 .2)':'scale(1)')
  if(toss)turn.style.transform+=' rotate('+angle*facing+'rad) scale('+(1+squash)+','+(1-squash)+')'
  el.classList.toggle('away',toss?!!walk&&p.dy<-.25:dir<0&&!hello&&!actor.rest&&p.dy>.19)
  const sprint=!!toss?.sprint
  const tired=Math.min(1,actor.rest*2)
  const pant=tired*(.7+.3*Math.cos(8*actor.rest+actor.rest**2))
  el.classList.toggle('winded',!!tired)
  const pose=gait(stride/size,sprint?7:3.6)
  pose.feet.forEach(([reach,lift],j)=>{
   const sign=j?-1:1
   shift(feet[j],walk*(reach*p.dx*dir*facing-sign)+sign*kick*1.8,walk*(reach*p.dy*dir-(sprint?3:1.6)*lift)-Math.max(0,sign*kick*3))
   shift(arms[j],-sign*pose.swing*(sprint?3:1.5)*walk+sign*kick-sign*tired,(sprint?-1.8:-.45)*Math.abs(pose.swing)*walk-sign*kick*3+pant)
  })
  const greet=hello?Math.sin(Math.PI*hello/1.6):0
  if(hello&&actor.wave)arms[0].setAttribute('transform','rotate('+(-123-18*Math.sin(hello*13))*greet+' 12 10)')
  const bow=actor.wave?0:greet
  shift(body,sprint?1:tired,(sprint?-1.7:-.7)*pose.bob*walk+bow*.8+pant)
  shift(head,.5+bow*.85+(sprint?1:pant),bow*.8+pant*1.7)
  const warm=Math.max(0,...[[115,478],[209,475],[1676,501],[1838,476],[1997,455]].map(([u,v])=>1-Math.hypot(x-u,y-v)/145))
  el.style.filter='brightness('+(1-dark*(.46-warm*.6))+') sepia('+(warm*dark*.55)+') drop-shadow(0 1px 1px #24160e66)'
 }
 grabTraveler(actor)
 return actor
}
// Toss coordinates stay in painting units, including when the image is cropped.
function grabTraveler(a){
 const el=a.el
 let press=null,dragged=false
 el.onpointerdown=e=>{
  if(press||e.button!==0||!a.point)return
  dragged=false
  press={id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp,point:a.point}
  el.setPointerCapture(e.pointerId)
 }
 el.onpointermove=e=>{
  if(!press||press.id!==e.pointerId)return
  if(!dragged&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<4)return
  const bounds=document.querySelector('#valley canvas').getBoundingClientRect()
  if(!bounds.width)return
  const scale=bounds.width/2172
  if(!dragged){
   dragged=true
   a.hello=a.offset=a.rest=0
   a.crossing=null
   el.style.opacity='1'
   const {x,y,h}=press.point
   a.toss={mode:'held',x,y,h,vx:0,vy:0,dx:x-(press.x-bounds.left)/scale,dy:y-(press.y-bounds.top)/scale}
   el.classList.add('held')
  }
  const g=a.toss
  const dt=Math.max(.008,(e.timeStamp-press.t)/1000)
  const blend=1-Math.exp(-dt*38)
  g.vx+=blend*((e.clientX-press.x)/(scale*dt)-g.vx)
  g.vy+=blend*((e.clientY-press.y)/(scale*dt)-g.vy)
  g.x=(e.clientX-bounds.left)/scale+g.dx
  g.y=(e.clientY-bounds.top)/scale+g.dy
  g.fresh=true
  if(g.vy < -580)g.flickAt=e.timeStamp
  g.sky=press.point.y-g.y>130
  el.classList.toggle('aimed',g.sky)
  press.x=e.clientX;press.y=e.clientY;press.t=e.timeStamp
  if(motionPref.matches)daylight.placeWalkers()
 }
 el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{
  if(!press||press.id!==e.pointerId)return
  const active=dragged&&a.toss
  const flick=e.type==='pointerup'&&e.timeStamp-press.t<95
  const upward=active&&e.type==='pointerup'&&(active.sky||e.timeStamp-active.flickAt<180)
  press=null
  if(!active)return
  el.classList.remove('held','aimed')
  const g=a.toss
  const gain=flick?Math.min(1,1950/Math.max(1,Math.hypot(g.vx,g.vy))):0
  g.vx*=gain;g.vy=g.vy*gain-155
  g.mode='air';g.hits=0;g.grip=null
  if(upward&&!motionPref.matches){
   Object.assign(g,{mode:'launch',time:0,startX:g.x,startY:g.y,size:g.h})
   el.style.pointerEvents='none'
  }
  if(motionPref.matches)daylight.placeWalkers()
 }
 el.onclick=e=>{
  if(dragged&&e.detail!==0){e.preventDefault();return}
  a.inspect?.()
 }
}
function nearestTrail(x,y,paths){
 let best
 for(const {path,lo,hi} of paths){
  for(let i=1;i<path.points.length;i++){
   const b=path.points[i],a=path.points[i-1]
   if(a.s>=hi||b.s<=lo)continue
   const projection=((x-a.x)*(b.x-a.x)+(y-a.y)*(b.y-a.y))/(b.s-a.s)
   const s=Math.max(a.s,Math.min(b.s,a.s+projection))
   const p=bannerPoint(path,s),d=Math.hypot(x-p.x,y-p.y)
   if(!best||d<best.d)best={path,s,p,d}
  }
 }
 return best
}
// A sharp upward throw disappears into the valley, then returns at a run.
function launchTraveler(a,paths,dt,left,scale,width,dark,reduced){
 const g=a.toss,el=a.el
 g.time+=dt
 const returnAt=2.7
 if(!reduced&&g.time<returnAt){
  const t=Math.min(1,g.time/.88),u=1-(1-t)**2
  const horizon=(width*(g.startX*scale+left<width/2?.31:.69)-left)/scale
  const x=g.startX+(horizon-g.startX)*u+g.vx*.16*t*(1-t)
  const y=g.startY+(385-g.startY)*u-160*Math.sin(t*Math.PI)
  g.altitude=600
  g.grip={angle:t*4*Math.PI*Math.sign(g.vx||1),kick:Math.sin(t*19)}
  a.paint({x,y,h:Math.max(.1,g.size*(1-t)**1.5),dx:0,dy:0},left,scale,dark,0)
  if(t===1){
   const pulse=Math.sin(Math.PI*Math.min(1,(g.time-.88)/.47))
   el.classList.add('glint')
   if(g.time>=1.35)el.style.opacity='0'
   el.style.transform='translate('+(left+x*scale-9)+'px,'+(y*scale-9)+'px) rotate('+pulse*42+'deg) scale('+pulse*1.55+')'
   el.style.filter='drop-shadow(0 0 4px #ffb500) drop-shadow(0 0 2px #fff)'
  }
  return
 }
 el.classList.remove('glint')
 el.style.pointerEvents=''
 // On narrow crops the bridge is offscreen. Emerge at the far end
 // of the visible lane instead of running across the empty valley.
 const {path,hi,lo}=paths.at(-1)
 const bridge=path===bannerPaths[1]&&lo===0&&left+1470*scale>=0
 const approach=bridge?hillside.length:0
 const run=approach+Math.min(hi-lo-12,(hi-lo)*.76)
 const duration=bridge?2.15:1.4
 const progress=reduced?1:Math.min(1,(g.time-returnAt)/duration)
 // Cover more ground per step as the returning character grows nearer.
 const traveled=run*progress*(.55+.45*progress)
 a.path=path;a.dir=1
 a.s=lo+Math.max(0,traveled-approach)
 const p=traveled<approach?bannerPoint(hillside,traveled):bannerPoint(path,a.s)
 if(progress<1){
  g.grip=null;g.altitude=0;g.sprint=true
  el.style.opacity=String(Math.min(1,progress*12))
  a.stride+=dt*run*(.55+.9*progress)*17/(duration*7*p.h)
  a.paint(p,left,scale,dark,1)
 }else{
  el.style.opacity='1'
  a.toss=null
  a.rest=reduced?0:2.8
  a.cool=a.rest+1
  a.paint(p,left,scale,dark,0)
 }
}
function stepTraveler(a,paths,dt,left,scale,width,dark,reduced){
 const g=a.toss,margin=g.h*.46
 if(g.mode==='launch')return launchTraveler(a,paths,dt,left,scale,width,dark,reduced)
 const low=-left/scale+margin,high=(width-left)/scale-margin
 g.x=Math.max(low,Math.min(high,g.x))
 g.y=Math.max(g.h+5,Math.min(652,g.y))
 const floor=x=>Math.min(652,549+.36*Math.abs(x<1050?x-110:x-1760))
 let walking=false,dx=0,dy=0
 if(g.mode==='held'){
  if(!g.fresh){const decay=Math.exp(-dt*32);g.vx*=decay;g.vy*=decay}
  g.fresh=false
  g.grip=reduced?null:swingGrip(g,g.vx*scale,g.vy*scale,dt)
 }else if(g.mode==='air'&&!reduced){
  // Integrate short steps so a fast flick can't pass through a boundary.
  for(let remaining=dt;remaining>0;remaining-=1/120){
   const h=Math.min(remaining,1/120)
   g.vy+=3050*h;g.vx*=Math.exp(-h*1.15)
   g.x+=g.vx*h;g.y+=g.vy*h
   if(g.x<low||g.x>high){
    g.x=Math.max(low,Math.min(high,g.x));g.vx*=-.52
   }
   if(g.y<g.h+5){g.y=g.h+5;g.vy=Math.abs(g.vy)*.4}
   if(g.y>=floor(g.x)&&g.vy>=0){
    g.y=floor(g.x)
    g.hits++;g.vx*=.65;g.vy=-Math.max(235,Math.min(790,g.vy*.48))
    g.squash=1
    if(g.hits===3){g.mode='return';break}
   }
  }
  g.grip=swingGrip(g,0,0,dt)
 }else{
  const target=nearestTrail(g.x,g.y,paths)
  const distance=Math.min(target.d,dt*Math.max(128,g.h*3.4))
  if(reduced||target.d<=distance+.5){
   a.path=target.path;a.s=target.s;a.toss=null;a.cool=1.2
   a.dir=target.s>target.path.length*.5?-1:1
   a.paint(target.p,left,scale,dark,0)
   return
  }
  g.grip=null;walking=true
  dx=(target.p.x-g.x)/target.d;dy=(target.p.y-g.y)/target.d
  g.x+=dx*distance;g.y+=dy*distance
  g.h+=(target.p.h-g.h)*distance/target.d
  a.stride+=distance*17/(g.h*3.6)
 }
 g.squash=Math.max(0,(g.squash||0)-dt*6)
 g.altitude=walking?0:Math.max(0,floor(g.x)-g.y)
 a.paint({x:g.x,y:g.y,h:g.h,dx,dy},left,scale,dark,walking?1:0)
}
// The near ends run below the foreground and past the bridge. At the far
// ends, a cottage doorway and the trees conceal the change of trail.
function crossBanner(a,range,paths,dt,left,scale,dark){
 const pass=a.crossing
 const near=pass.near
 const p=bannerPoint(a.path,near?range.hi:range.lo)
 const length=near?(a.path===bannerPaths[0]?210:120):30
 const speed=p.h*a.speed*(near?1.7:1)
 const travel=Math.min(dt*speed,pass.entering?pass.d:length-pass.d)
 pass.d+=pass.entering?-travel:travel
 a.stride+=travel*17/(p.h*3.6)
 const f=pass.d/length
 if(near){
  if(a.path===bannerPaths[0]){p.dx=.58;p.dy=.815}
  p.x+=p.dx*pass.d;p.y+=p.dy*pass.d;p.h*=1+.17*f
 }else{
  if(a.path===bannerPaths[0]){p.dx=0;p.dy=1}
  p.x-=p.dx*pass.d;p.y-=p.dy*pass.d;p.h*=1-.18*f
 }
 a.el.style.opacity=String(Math.min(1,(1-f)*(near?4:1.5)))
 a.paint(p,left,scale,dark,1)
 if(pass.entering&&pass.d<=0){
  a.crossing=null;a.cool=1
 }else if(!pass.entering&&pass.d>=length){
  const next=paths.find(r=>r.path!==a.path)||range
  const enterNear=next===range?!near:near
  a.path=next.path;a.dir=enterNear?-1:1;a.s=enterNear?next.hi:next.lo
  a.crossing={entering:true,near:enterNear,d:enterNear?(a.path===bannerPaths[0]?210:120):30}
 }
}
function advanceBanner(ms,left,scale,width,dark,reduced){
 const dt=reduced||bannerTime==null?0:Math.max(0,Math.min(.08,(ms-bannerTime)/1000))
 bannerTime=ms
 const visible=[],paths=[]
 for(const path of bannerPaths){
  const knots=path.points
  const inside=knots.filter(p=>left+(p.x-p.h*.42)*scale>=0&&left+(p.x+p.h*.42)*scale<=width)
  if(inside.length>=3)paths.push({path,lo:inside[0].s,hi:inside.at(-1).s})
 }
 for(const a of procession){
  const range=paths.find(r=>r.path===a.path)
  a.el.hidden=!paths.length||(!range&&!a.toss)
  if(a.el.hidden)continue
  if(a.toss){stepTraveler(a,paths,dt,left,scale,width,dark,reduced);continue}
  a.lo=range.lo;a.hi=range.hi
  if(a.crossing&&!reduced){
   crossBanner(a,range,paths,dt,left,scale,dark)
   continue
  }
  if(a.crossing){a.crossing=null;a.el.style.opacity='1'}
  a.s=Math.min(a.hi,Math.max(a.lo,a.s))
  a.hello=Math.max(0,a.hello-dt);a.cool=Math.max(0,a.cool-dt)
  a.rest=reduced?0:Math.max(0,a.rest-dt);a.near=0;a.pace=1
  visible.push(a)
 }
 // Stop face-to-face once, exchange a wave and bow, then pass shoulder to shoulder.
 for(const a of visible)for(const b of visible){
  if(a.path!==b.path||a.s>=b.s)continue
  const h=bannerPoint(a.path,a.s).h,d=b.s-a.s
  if(a.dir===b.dir){
   const behind=a.dir>0?a:b
   behind.pace=Math.min(behind.pace,Math.max(0,(d/h-.82)*1.5))
  }else if(d<h*1.7){
   const near=Math.min(1,Math.max(0,1.7-d/h))
   a.near=Math.max(a.near,near);b.near=Math.max(b.near,near)
   if(!reduced&&a.dir>0&&!a.cool&&!b.cool&&d<h*.93&&d>h*.6){
    a.hello=b.hello=1.6;a.cool=b.cool=7
    a.wave=true;b.wave=false;a.face=1;b.face=-1
   }
  }
 }
 for(const a of visible){
  const p=bannerPoint(a.path,a.s)
  const walking=!reduced&&a.pace>.04&&!a.hello&&!a.rest&&!a.el.matches(':hover,:focus-visible')
  a.offset+=(a.dir*p.h*.13*a.near-a.offset)*(1-Math.exp(-dt*8))
  if(walking){
   const distance=p.h*a.speed*dt*a.pace
   a.s+=distance*a.dir;a.stride+=distance*17/(p.h*3.6)
   if(a.s>=a.hi||a.s<=a.lo){
    a.s=Math.max(a.lo,Math.min(a.hi,a.s))
    a.offset=0;a.crossing={near:a.dir>0,entering:false,d:0}
   }
  }
  a.paint(bannerPoint(a.path,a.s),left,scale,dark,walking?1:0)
 }
}
// The first four digits preserve the original trade, headwear, livery and visibility.
const trades=['Courier','Scribe','Smith','Villager','Apothecary','Warden','Merchant','Scholar','Carpenter','Gardener']
const hats=['Brass antenna','Feathered cap','Scholar’s hood','Steel helm','Crown','Wizard hat','Jester bells','Flower wreath','Baker’s toque','Winged helm']
const dyes=['Forest','Sapphire','Crimson','Amethyst','Honey','Teal','Rose','Linen','Midnight','Sage']
const colors=['#327155','#426ba0','#b84d36','#805082','#ce862b','#247a80','#bb5573','#dfc99d','#353655','#869457']

;
// Matching tunic overlays for the small portrait and the animated figure.
// The first four are also the saved off-duty trade styles.
const workClothes={
 delivery:['b.....c','bb...c.','.bb.c..','..bg...','..bb...','.b...b.'],
 writing:['wc...cw','.wc.cw.','..wcw..','...c...','..wcw..','.wc.cw.'],
 building:['b.....b','b.....b','bgbbbgb','.bbbbb.','.bbbbb.','.bbbbb.'],
 villager:['.ccccc.','..ccc..','...g...','.......','.......','.......'],
 analysis:['g.....g','gg...gg','..g.g..','...g...','.ggggg.','...c...'],
 monitoring:['mmm.mmm','mm.g.mm','.m...m.','..m.m..','...m...','..mmm..'],
 research:['bb...bb','.b...b.','.mmmmm.','.mcccm.','.mmmmm.','.mmmmm.'],
 maintenance:['w.....w','w.....w','.wwwww.','.wgggw.','.wwwww.','wwwwwww'],
 testing:['pp...pp','.pp.pp.','..pgp..','..pcp..','.ppcpp.','pppcppp'],
 design:['b.....b','b.....b','.bbbbb.','.bgggb.','.bbbbb.','.gcgcg.']
}
// The first four digits remain trade, hat, tunic and visibility. New looks
// append shell, eye light, collar and cloak. Old saves use the first finish.
const tradeStyles=['delivery','writing','building','villager','testing','monitoring','analysis','research','design','maintenance']
const alloys=[
 ['#c68439','#9e5626','#fff0bc'],['#a0b1c4','#526078','#eefaff'],
 ['#c87055','#803c32','#ffd1a2'],['#475268','#263144','#97aac1'],
 ['#60998c','#2c5756','#c2f1c9'],['#dca645','#89521c','#fff4ac']
]
const lenses=['#fff6ba','#8af3ff','#97ffb4','#ffc485','#f5acff','#ff9094']
const mantles=['','#ae3d36','#2d518a','#376746','#733b79']
// Pixel patterns are shared by the SVG walkers and canvas sprites.
const finery=[
 ['.......g......','.......b......','....ggggggg...'],
 ['..w.......tt..','...wtttttt....','..tttttttttt..'],
 ['.......tt.....','....ttttttt...','...ttttttttt..'],
 ['.....bbb......','....mmmmmmm...','..mmwwmmmmmm..'],
 ['...g...g...g..','...ggggggggg..','...ggllggggg..'],
 ['.....tttt.....','....ttt.......','....ttgtt.....','...ttttttt....','..bbbgbbbbb...','.tttttttttttt.'],
 ['..rr...tt..r..','.r.rr.ttt.rrr.','.g..rrtttrr.g.','...rrrtttrr...','..gggggggggg..'],
 ['...w...r..w...','..wyw.ryrwyw..','.ffffwffrfff..','..ff.fff..ff..'],
 ['....www.ww....','..wwwwwwwww...','.wwwwwwwwwwww.','..mmwwwwwwmm..','...wwwwwwww...','...wmmwwmmw...'],
 ['w.....g......w','ww..mmgmmm..ww','mwwwmmgmmmwwwm','.mwmwwgmmwmwm.','..mggggggggm..']
]
const collars=[[],['.rrrrrrrrrr.','..rrrrrrrr..','..rr........','..ry........'],
 ['..g......g..','...g....g...','....gyyg....','.....gg.....'],
 ['.mwwwwwwwwm.','wwmwwmmwwmww','.w..w..w..w.'],
 ['bb........bb','.bb......bb.','..bb....bb..','...bbyybb...','....bggb....']]
const detailInk={l:'#ffefac',w:'#fff3ce',r:'#c44037',f:'#508444',y:'#ffdf60',m:'#92a5b7',g:'#edaa3f',b:'#6d402c'}
function uniform(role,job){
 return workClothes[job]||workClothes[tradeStyles[role]]
}
const botPixels=['','','','..kaaaaaaaaak.','..kasssssssak.','.dassllsllssad','.dassllsllssad','..kasssssssak.','...kdddddddk..','..ttgggggggtt.','.mmtgtttttgmm.','.bktgtttttgkb.','.gkttbbgbttkg.','..kttttttttk..','...kbbkkbbk...','...kbbkkbbk...','..kkkkk.kkkkk.']
function botPalette(dye,alloy,lens){
 const [shell,rim]=alloys[alloy]
 return {k:'#291f1d',b:'#92512e',g:'#e5a448',l:lenses[lens],m:'#a3b5ba',t:colors[dye],w:'#fff8d6',s:'#223237',a:alloy?shell:'#e5a448',d:alloy?rim:'#92512e'}
}
const threads={b:'#673721',c:'#de934c',g:'#ffca64',m:'#8fa6b4',w:'#fff2c1',p:'#593665'}
// Everything below the name tags shares a single lighting pass in map coordinates.
const trailLamps=[[23,364],[459,456],[669,376],[724,376]]
const lights=[
 [99,148,103,1.15],[148,149,40,.59],[227,151,39,.7],
 [344,50,65,.55],[390,46,65,.52],[477,150,48,.66],
 [553,148,55,.64],[600,147,66,.88],[672,163,63,.86],
 [90,323,75,1],[197,322,73,.95],[509,326,59,.77],
 [601,327,52,.8],[623,327,50,.74],[348,268,94,.86],
 [259,157,50,.94],[318,157,50,.94],[379,357,52,1],[109,163,54,.86],
 ...[55,122,195,258,334,397].map(x=>[x,561,52,.8]),
 [516,561,63,1],[572,561,63,1],[624,559,55,.96],[552,511,70,.84],[631,515,60,.84],
 [799,346,49,1],[865,341,47,1],[776,358,32,.78],[837,306,38,.77],[831,205,36,.9],[846,220,46,1],
 [-81,347,42,1],[-36,348,41,1],[-115,389,45,.93],[-59,304,39,.8],[-129,308,35,.86],[-10,333,28,.55],
 ...trailLamps.map(([x,y])=>[x,y,54,.62])
]
const spark=(t,i)=>.89+.065*Math.sin(7*t+i)+.045*Math.cos(13*t+i)
function villageArt(canvas,texture,street,mill,herbalist,woods){
 const c=canvas.getContext('2d')
 function wash(g,x,y,r,rgb,alpha){
  const grad=g.createRadialGradient(x,y,0,x,y,r)
  for(const [at,power] of [[0,1],[.29,.7],[.6,.26],[1,0]])grad.addColorStop(at,'rgba('+rgb+','+(power*alpha)+')')
  g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2)
 }
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h)}
 function line(x,y,u,v,width,color){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=width;c.strokeStyle=color;c.stroke()
 }
 function oval(x,y,w,h,color){
  c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fillStyle=color;c.fill()
 }
 const dark='#342222',oak='#854326',gold='#f4ba54',metal='#78858d',cream='#fff0bc'
 function wood(x,y,w,h){
  rect(x,y,w,h,dark);rect(x+1,y+1,w-2,h-2,oak);rect(x+2,y+1,w-4,1,'#e29c54')
  if(w>12)rect(x+5,y+3,w/2,1,'#af6635')
 }
 // Wardrobe and desktop sprites don't need the terrain or night buffers.
 if(!texture)return {drawBot,deliverScroll}
 canvas.width=2880;canvas.height=1320
 c.scale(2,2);c.translate(360,0)
 const night=document.createElement('canvas')
 night.width=1440;night.height=660
 const shade=night.getContext('2d')
 shade.translate(360,0)
 // Cool skylight plus spatial falloff. Warm sources recover the painted highlights.
 shade.fillStyle='#495992';shade.fillRect(-360,0,1440,660)
 shade.globalCompositeOperation='lighter'
 lights.forEach(([x,y,r,a],i)=>wash(shade,x,y,r*1.23,i===14?'80,137,157':'241,142,36',a*.94))
 // Volumetric wisps share one breeze. Each stack has its own release phase.
 const stacks=[
  [124,49,1],[622,60,.6],[537,252,.76], // smithy, library and post office
  [50,486,.79],[120,489,.61],[192,486,.81],[331,491,.77],
  [512,441,.88],[644,441,.94], // inn
  [863,272,.73],[-142,263,.8]
 ]
 function chimneys(t){
  stacks.forEach(([x,y,size],i)=>{
   c.save()
   c.translate(x,y);c.scale(size,size)
   const drift=14+5*Math.sin(t*.34)
   for(let j=0;j<14;j++){
    const u=(t*(.175+.012*(i%4))+j/14+i*.34)%1
    const phase=10*u-t*1.6+i*2.4
    const px=drift*u+Math.sin(phase)*(1+6*u),py=-u*55
    const r=3+u*8
    c.globalAlpha=.42*(1-u)*(1+u*.6)
    oval(px,py,r,r*.71,'#d3af8c')
    oval(px+r*.24,py-r*.35,r*.74,r*.5,'#fff0cf')
    oval(px-r*.4,py+r*.19,r*.55,r*.38,'#edccb1')
   }
   c.restore()
  })
 }
 function watermill(t){
  // Two elliptical rims joined by timber paddles. Draw the far half first.
  const angle=-t*.62
  c.save();c.translate(748,357)
  const point=(a,depth)=>[Math.cos(a)*13-depth*17,Math.sin(a)*23-depth*3]
  function rim(depth){
   const x=-17*depth,y=-3*depth
   for(let j=0;j<10;j++){
    const a=angle+j*Math.PI/5,[u,v]=point(a,depth),[p,q]=point(a+Math.PI/5,depth)
    line(x,y,u,v,2.6,'#42230f')
    line(x,y-.35,u,v-.35,1.45,'#96511a')
    line(x,y-.8,u,v-.8,.45,'#e8a440')
    line(u,v,p,q,4,'#391f11')
    line(u,v,p,q,2.4,'#aa6227')
    line(u,v-.85,p,q-.85,.6,'#f3bf65')
    oval(u,v,1,1,'#291d11');oval(u-.15,v-.25,.6,.6,'#fbc363')
   }
   oval(x,y,4,5,'#60300d');oval(x+1,y-1,2.5,3.5,'#c97d27')
   oval(x+1,y-1,1.4,2,'#3c2618')
  }
  rim(1)
  for(let j=0;j<10;j++){
   const a=angle+j*Math.PI/5
   if(Math.cos(a)>.18)continue
   const [u,v]=point(a,0),[p,q]=point(a,1)
   line(u,v,p,q,5,'#341b0e')
   line(u,v,p,q,3.5,'#925019')
   line(u,v-1,p,q-1,1,'#f9b653')
   line(u-1,v+.5,p+2,q+.5,.55,'#603818')
   for(let k=0;k<2;k++)rect(u-4-k*10,v-k*2,1,1,'#e4d4ac')
  }
  rim(0)
  // The headrace feeds the buckets, which shed separate streams as they turn.
  for(let j=0;j<9;j++){
   const x=-19+j*.94
   c.globalAlpha=.55+.22*Math.sin(j+t*6)
   line(x,-32,x-4,-25,1.7,'#a3e7da')
   const f=(t*2.5+j*.31)%1
   line(x-4*f,-32+7*f,x-4*f-1,-30+7*f,.8,'#fffde1')
  }
  for(let j=0;j<46;j++){
   const u=(t*1.42+j*.277)%1
   const x=-22-(j%11)-u*(5+4*Math.sin(j*7))
   const y=-23+u*14+u*u*35
   c.globalAlpha=.48+.23*Math.sin(j*3+t*6)
   line(x,y,x-.6,y+1+u*4,j%3?.9:1.5,j%2?'#98e5e0':'#fff9d5')
  }
  // Small arcs of runoff from each bucket as it empties.
  for(let k=0;k<10;k++){
   const a=angle+k*Math.PI/5
   if(Math.cos(a)>-.42)continue
   const [x,y]=point(a,.73)
   for(let j=0;j<6;j++){
    const u=(t*2.3+j/6+k*.33)%1
    const v=y+u*u*16
    if(v>25)continue
    c.globalAlpha=.84*(1-u)
    line(x-u*5,v,x-u*5-.7,v+1.8,.9,'#d2f4e9')
   }
  }
  for(let j=0;j<21;j++){
   const u=(t*1.7+j*.71)%1
   const x=-34+10*Math.sin(j*5)+u*6*Math.cos(j)
   c.globalAlpha=.85*(1-u)
   oval(x,25-20*u*(1-u),1.1,.9,'#eefff8')
   oval(x,26+3*u,1+u*3,.7,'#b4f5e5')
  }
  c.restore()
 }
 // Channel center sampled every 16 world units down the painted river.
 const river=[697,690,693,696,700,688,690,697,702,700,693,690,694,695,698,700,700,700,693,689,689,699,703,697,691,686,689,694,698,694,687,684,680]
 function stations(t){
  for(let j=0;j<8;j++){
   const u=(t*.56+j/8)%1
   oval(-115+Math.sin(2*j+t)*5,376-u*19,1.8*(1-u),2*(1-u),'#abff94')
  }
  // Sparks and motes are anchored to the painted anvil, fire and cauldron.
  for(let i=0;i<5;i++){
   const u=(t*.56+i*.2)%1
   oval(379+6*Math.cos(i+u*3),343-u*18,1.7*(1-u),1.7*(1-u),'#baffcb')
   rect(92+i*3,152-u*(6+5*Math.sin(i)),2,3,u>.5?'#ff8c1c':'#fff193')
  }
  for(let i=0;i<26;i++){
   const u=(t*.048+i/26)%1,y=148+u*512
   if(y<383||y>415){
    const row=(y-148)/16,k=Math.floor(row)
    const x=river[k]+(river[k+1]-river[k])*(row-k)
    rect(x+Math.sin(i*17+y*.065)*4,y,2+i%3,1,'#fffcce98')
   }
   rect(348+22*Math.sin(i*17),284+6*Math.sin(i+t),3,1,'#e1fffdaf')
  }
  chimneys(t)
  watermill(t)
 }
 // Anchor both the painted figure and its night lighting at the feet.
 const villageSize=b=>b.mini?.65:1
 function atFeet(b,paint){
  if(!b.mini)return paint()
  c.save()
  c.translate(b.x,b.y)
  c.scale(villageSize(b),villageSize(b))
  c.translate(-b.x,-b.y)
  paint()
  c.restore()
 }
 function drawBot(b,t,dusk,size=1){
  if(b.skyTime!=null){
   const time=b.skyTime
   c.save();c.translate(b.x,b.y-20)
   if(time<.88){
    const u=time/.88
    c.rotate(u*4*Math.PI);c.scale(1-u,1-u)
    drawBot({...b,x:0,y:20,path:[],skyTime:null,kind:'idle',state:'carried',grip:null,bounce:null,busy:false},t,dusk)
   }else if(time<1.35){
    const pulse=Math.sin(Math.PI*(time-.88)/.47)
    c.rotate(pulse*.7);c.scale(pulse,pulse)
    c.shadowBlur=12;c.shadowColor='#ffbb24'
    rect(-17,-1,34,2,'#ffdd62');rect(-1,-17,2,34,'#ffdd62');rect(-4,-4,8,8,'#fffde2')
   }
   c.restore();return
  }
  const {kind,bounce:fall}=b
  const face=fall?-fall.side:(b.face||1),sit=fall?.sit||0
  const x=b.x+(fall?.dx||0),y=b.y+(fall?.dy||0)
  const walking=b.path.length>0||b.state==="courier"
  const posed=b.busy&&!walking,job=posed||(!walking&&kind==='research'&&!b.busy)?kind:'idle'
  const [role,hat,dye,,alloy=0,lens=0,collar=0,cape=0]=[...b.look].map(Number)
  const palette=botPalette(dye,alloy,lens),eye=palette.l
  // Use the Archives pixel grid, with limbs detached for tool and gait poses.
  const px=i=>Math.round((i-7)*2.5),py=j=>Math.round((j-17)*2.5)
  function layer(rows,x,y,ink,include){
   rows.forEach((row,j)=>{for(let i=0;i<row.length;i++){
    const key=row[i]
    if(key!=='.'&&(!include||include(i,j))){
     const u=x+i,v=y+j
     rect(px(u),py(v),px(u+1)-px(u),py(v+1)-py(v),ink[key])
    }
   }})
  }
  const grip=b.grip,kick=grip?.kick||0
  const pose=walking&&!b.held&&!grip&&!fall?gait((b.distance||0)/(14*size),14):null
  // Only animate the status while the bot is free to gesture. Keep task
  // progress and the world position independent of the response.
  const state=fall||grip||b.held?'':b.state
  const reaction=walking?'':state
  if(b.lastReaction!==state||b.reactionStart==null){b.lastReaction=state;b.reactionStart=t}
  const age=Math.max(0,t-(b.reactionStart??t))
  const beat=(age+b.seed*.4)%5
  const blocked=reaction==='blocked',failed=reaction==='failed'
  const free=!walking&&!posed&&!grip&&!fall&&!b.held&&['idle','done','stale'].includes(state)
  const mood=free?b.mood:0
  const shrug=blocked&&beat>2?Math.max(0,Math.sin((beat-2)*3)):0
  const wave=reaction==='approval'||mood===1&&beat<1?Math.max(0,Math.sin(beat*3)):0
  const cheer=reaction==='done'&&!b.carryingScroll&&b.handoff==null&&age<(b.returnTo?2.4:24)
  const leap=cheer?Math.max(0,Math.sin(beat*7))*(beat<1.4?9:0):0
  const coat=colors[dye],step=pose?pose.swing*3:kick*6
  const phase=(t*.78+b.seed)%5,cycle=phase%1
  const hit=job==='building'&&phase>=1&&phase<4?Math.max(0,1-Math.abs(cycle-.63)*9):0
  const bend=job==='building'?hit*4:posed?1.2*Math.sin(t*4):0
  let strength=.15,dx=-9
  for(const [lx,ly,r,a] of lights){
   const amount=a*Math.max(0,1-Math.hypot(lx-x,ly-y+14)/r)
   if(amount>strength){strength=amount;dx=(x-lx)*.32}
  }
  oval(x+dx*dusk-5*(1-dusk),y,14+Math.abs(dx)*.35,4,'#2816145e')
  oval(x,y,12,3,'#160e176d')
  if(fall?.stars){
   for(let j=0;j<3;j++){
    const phase=fall.phase*8+j*2.094
    const u=x+Math.sign(fall.angle)*29+10*Math.cos(phase),v=y-30+4*Math.sin(phase)
    rect(u-3,v,7,1,gold);rect(u,v-3,1,7,cream);rect(u-1,v-1,3,3,'#ffeb72')
   }
  }
  c.save();c.translate(Math.round(x),Math.round(y)-(fall?.lift||0))
  if(b.held||grip){
   c.translate(0,-30-(b.held?6:grip.lift||0))
   c.rotate(grip?.angle||0)
   c.translate(0,30)
  }
  if(b.pant>0){
   c.rotate(face*(.18+.09*Math.sin(b.pant*12)))
   rect(-14*face,-42+(t*23)%15,3,5,'#8ce4ff')
  }else if(b.sprinting)c.rotate(face*.16)
  if(fall)c.rotate(fall.angle)
  c.scale(face,1)
  if(cape){
   for(let j=0;j<9;j++){
    const u=-10-j*(walking?1.38:.95)+Math.sin(t*4+j*.45)*j*.27
    rect(u-1,-23+j*2,12,3,dark)
    rect(u,-23+j*2,10,2,mantles[cape])
    rect(u+1,-23+j*2,1.5,2,j===8?gold:'#ffffff39')
    if(j===8)rect(u,-23+j*2,10,1,gold)
   }
  }
  for(const side of [-1,1]){
   const [reach,lift]=pose?pose.feet[side>0?0:1]:[0,0]
   const stride=side*(5-(b.forward||0)*(walking?2:0))+reach*(b.forward||0)
   const u=stride*(1-sit)+(15+side*5)*sit+side*kick*5
   const v=reach*(b.down||0)-lift*5-leap-(4+side*2)*sit-Math.max(0,side*kick)*7
   c.save();c.translate(Math.round(u-side*6),Math.round(v))
   layer(botPixels,0,0,palette,(i,j)=>j>=14&&(side>0?i>=7:i<7))
   c.restore()
  }
  const droop=mood===2?3+Math.sin(t*2):failed?4+Math.sin(beat*3):reaction==='offline'?4:0
  const shake=mood===3?Math.sin(t*2)*2:blocked&&beat<.64?Math.sin(beat*25)*2:failed&&beat<.45?Math.sin(beat*38)*2:0
  const bounce=Math.round(droop-shrug*3-leap+bend+(pose?-pose.bob*2:Math.sin(t*2+b.seed)*.52))
  c.translate(Math.round(shake),bounce+7*sit)
  const swing=pose?-pose.swing:kick*1.4
  const arm=(u,v)=>{
   const side=u<0?-1:1
   if(Math.hypot(u-side*13,v+13)>6)line(side*10,-17,u,v,4,coat)
   c.save();c.translate(Math.round(u-side*13),Math.round(v+12))
   layer(botPixels,0,0,palette,(i,j)=>j>=10&&j<13&&(side<0?i<3:i>10))
   c.restore()
  }
  arm(-13-Math.round(swing*3+shrug*6+wave*5),-12+step-shrug*14-wave*(21+5*Math.sin(beat*16))-(cheer?14+leap:0))
  layer(botPixels,0,0,palette,(i,j)=>j>=9&&j<14&&(j===9||j===13||i>=3&&i<=10))
  layer(uniform(role,!walking&&['thinking','blocked','approval'].includes(b.state)?kind:job),4,9,threads)
  const ink={...detailInk,t:coat}
  layer(collars[collar],1,9,ink)
  if(b.honor>=2){
   rect(-9,-19,5,5,'#483229');rect(-8,-18,3,3,b.honor===3?'#ffd048':'#bed5e5');rect(-8,-18,1,1,'#fffada')
  }
  layer(botPixels,0,0,palette,(i,j)=>j<9&&botPixels[j][i]!=='l')
  const blink=(t+1+b.seed*4.42)%(3.7+(b.seed%1)*.87)<.14
  const asleep=b.sleep||reaction==='offline'||(mood===2&&beat>2)
  const height=asleep?0:failed||fall||blink?1:5
  for(const i of [-5,2]){
   if(asleep){
    rect(i,-28,5,1,'#98a5a4')
    rect(i+1,-27,3,1,'#98a5a4')
   }else rect(i,-30,5,height,eye)
  }
  b.eyes=[Math.round(x+shake),Math.round(y)+bounce-30,face,height,eye]
  layer(finery[hat],0,3-finery[hat].length,ink)
  if(b.extra&&posed){
   // Additional workers bring a small portable bench to the same shop.
   if(job==='building'){wood(16,-13,19,13);rect(14,-17,22,6,dark);rect(20,-18,11,3,'#ff8923')}
   if(job==='design'||job==='writing'){wood(12,-13,24,11);if(job==='writing')rect(14,-14,18,5,cream)}
   if(job==='testing'){oval(22,-6,10,7,dark);oval(22,-10,10,3,'#7cf4bf')}
  }
  if(b.queue&&!walking){
   for(let j=0;j<Math.min(b.queue,6);j++){
    rect(-26,-5-j*5,15,5,dark);rect(-25,-4-j*5,13,3,cream);rect(-20,-4-j*5,3,3,'#b33d21')
   }
  }
  if(b.carryingScroll&&!fall&&!grip&&!b.held){
   arm(13,-14+step*.4)
   sealedScroll(14,-16+step*.4)
  }else if(blocked){
   // Look around, tap the temple, then shrug with both palms out.
   if(beat<2)arm(13+Math.sin(beat*13)*2,-31+Math.sin(beat*12)*3)
   else arm(12+shrug*6,-12-shrug*14)
   for(let j=0;j<3;j++){
    const f=(beat+j*.2)%1
    if(f<.7)rect(15+f*10,-32-j*3-f*13,3-f*2,3-f*2,'#f8d6a4')
   }
  }else if(failed){
   arm(5,-27+2*Math.sin(beat*4))
   for(let j=0;j<4;j++){
    const f=(beat*.78+j*.25)%1
    oval(12+f*10+Math.sin(f*9)*3,-35-f*23,1+f*3,2+f*2,j%2?'#746064bb':'#a79c88b0')
   }
  }else if(reaction==='queued'||reaction==='stale'){
   arm(14,-17)
   c.save();c.translate(17,-20);c.rotate(Math.PI*Math.min(1,Math.max(0,(beat%2.5-2)*2)))
   for(const sign of [-1,1]){
    rect(-6,sign*8-1,12,3,oak)
    for(let j=0;j<7;j++)rect(-1-j*.6,sign*j,2+j*1.2,1,'#bce0d6')
   }
   const sand=Math.min(1,beat%2.5/2)
   rect(-3,-6,6,5*(1-sand),gold);rect(-3,7-5*sand,6,5*sand,gold);rect(0,-3,1,9,gold)
   c.restore()
  }else if(reaction==='approval'||cheer){
   const h=wave*9+(cheer?12+leap:0)
   arm(16,-16-h);rect(12,-24-h,10,16,oak);rect(13,-23-h,8,14,cream)
   rect(12,-18-h,10,3,'#af3821');oval(17,-16-h,2,2,gold)
   if(cheer&&beat<1.8){
    for(let j=0;j<6;j++){
     const f=(beat+j/6)%1,px=(j%2?1:-1)*(14+f*14),py=-28-17*Math.sin(Math.PI*f)
     rect(px-2,py,5,1,gold);rect(px,py-2,1,5,cream)
    }
   }
  }else if(sit){
   arm(11+4*sit,-12-4*sit)
  }else if(b.state==='courier'||kind==='archive'){
   const f=kind==='archive'&&!walking?Math.max(0,Math.sin(t*2))*7:0
   arm(11+f,-14-f);rect(8+f,-23-f,8,15,oak);rect(9+f,-22-f,6,13,cream)
   rect(8+f,-17-f,8,3,'#b83220');rect(11+f,-17-f,3,3,gold)
  }else if(reaction==='thinking'){
   arm(13,-17);rect(3,-21,18,11,cream);rect(11,-21,1,11,oak)
   for(let i=0;i<3;i++)rect(5,-19+3*i,5,1,oak)
   const page=Math.cos(Math.min(1,beat%2.5*1.6)*Math.PI)*9
   rect(12+Math.min(0,page),-23,Math.abs(page),11,'#e9c889')
   for(let j=0;j<3;j++)oval(17+j*5,-34-j*3,1.5,1.5,beat*3%3>=j?cream:oak)
  }else if(!walking&&kind==='tavern'){
   const h=Math.max(0,Math.sin(t*1.7))*11
   arm(13,-14-h);wood(10,-20-h,9,10);rect(10,-21-h,9,3,cream)
  }else if(job==='building'&&(phase<1||phase>4)){
   const reach=phase<1?Math.sin(phase*Math.PI):0
   const u=14-11*reach,v=-26-8*reach+2*Math.cos(t*4)
   arm(u,v);line(u,v,u+6,v-6,3,metal);rect(u+3,v-8,12,4,'#f46318');rect(u+4,v-8,10,2,'#fff792')
  }else if(job==='building'){
   // Anticipation, short strike, impact and recovery.
   const angle=cycle<.5?-.3-cycle*1.55:cycle<.63?-1.075+(cycle-.5)*11.7:.446-(cycle-.63)*2.02
   const u=9+Math.cos(angle)*10,v=-25+Math.sin(angle)*11
   arm(u,v);c.save();c.translate(u,v);c.rotate(angle)
   rect(-4,-2,17,4,dark);rect(-4,-1,17,2,'#ba6937')
   rect(7,-7,8,14,dark);rect(8,-6,6,12,metal);rect(8,-6,2,12,'#ced9d9')
   rect(6,4,10,3,dark);rect(7,4,8,2,metal);c.restore()
   if(cycle>.6&&cycle<.85){
    const f=(cycle-.6)*4
    for(let j=0;j<6;j++)rect(24+Math.cos(j*1.6)*f*17,-15-f*23+f*f*18+j%3*2,2,2,j%2?'#fff893':'#ff9030')
   }
  }else if(job==='writing'){
   const u=18+Math.sin(t*9)*4
   arm(u,-17);line(u,-12,u+11,-32,2,dark)
   line(u+6,-24,u+10,-31,5,cream);line(u+8,-26,u+13,-34,2,cream)
   line(u+4,-21,u+10,-31,1,'#c69864')
  }else if(job==='analysis'){
   const v=-17-8*Math.sin(t*4)
   arm(14,v);oval(16,v-3,4,2,gold);rect(15,v-5,2,2,cream)
  }else if(job==='delivery'){
   const f=Math.max(0,Math.sin(t*3))
   const u=8+f*10,v=-20-f*10
   arm(u+2,v+6);rect(u-1,v-1,16,11,dark);rect(u,v,14,9,cream)
   line(u,v,u+7,v+5,1,oak);line(u+7,v+5,u+14,v,1,oak)
   oval(u+7,v+5,2,2,'#b43122')
  }else if(job==='monitoring'){
   const tilt=.25*Math.sin(t*2)
   arm(13,-26);c.save();c.translate(7,-28);c.rotate(tilt)
   rect(0,-2,18,4,oak);rect(11,-3,10,6,gold);rect(20,-4,3,8,metal);c.restore()
  }else if(job==='research'){
   const bob=Math.sin(t*2.6)
   arm(12,-21);line(10,-18,28,-41+bob*4,2,oak)
   line(28,-41+bob*4,37,-1+bob,1,cream);rect(35,-4+bob,4,4,'#e36132')
   oval(37,1+bob,6+bob,1,'#cee9fbab')
  }else if(job==='maintenance'){
   arm(12,-17);c.save();c.translate(15,-16);c.rotate(.25+.24*Math.sin(t*3))
   c.beginPath();c.arc(-4,-1,5,0,Math.PI*2);c.strokeStyle='#b7c7ca';c.lineWidth=2;c.stroke()
   oval(1,0,6,6,metal);rect(-5,-5,12,2,'#bfced1');line(4,1,11,-6,3,metal);rect(10,-8,4,4,'#c6d4d5');c.restore()
   for(let i=0;i<4;i++)rect(26+i*2,-18+(t*23+i*4)%14,2,3,'#98ecff')
  }else if(job==='testing'){
   arm(14,-18);line(11,-25,22+Math.sin(t*5)*7,-10,2,oak)
   oval(-12,-12,4,4,'#9af7db');oval(-12,-11,3,2,'#378f77')
   rect(-14,-19,4,5,'#b4fcdf');rect(-15,-20,6,2,oak)
  }else if(job==='design'){
   const u=12+Math.sin(t*6)*6
   arm(u,-17);line(u,-18,u+19,-11,5,metal)
   for(let j=1;j<6;j++)rect(u+3*j,-16+j,2,3,'#d2dddd')
   oval(u,-18,5,5,oak);oval(u,-18,3,2,dark)
   for(let i=0;i<4;i++)rect(21+i*2,-11+(i*3+t*17)%11,2,2,'#f4bb64')
  }else{
   arm(13+Math.round(swing*3),-12-step)
  }
  c.restore()
 }
 // Each shop occupies about 175 world units, comparable to the blacksmith.
 // Feather the outline of each clearing, keeping doors, steps and tools opaque.
 // Irregular boundaries keep the understory from reading as a rectangle.
 const districts=new Map()
 function district(c,tile,x,y,w,h){
  if(!tile?.naturalWidth)return
  if(!districts.has(tile)){
   const layer=document.createElement('canvas')
   layer.width=2*w;layer.height=2*h
   const g=layer.getContext('2d')
   g.scale(2,2)
   g.drawImage(tile,0,0,w,h)
   if(tile===mill){
    // Continue the millrace through the old miniature crossing. Only the
    // bank-to-bank bridge below should contribute posts and rails.
    g.drawImage(tile,9*tile.width/w,225*tile.height/h,19*tile.width/w,8*tile.height/h,8,233,21,24)
   }
   const mask=document.createElement('canvas')
   mask.width=layer.width;mask.height=layer.height
   const m=mask.getContext('2d')
   m.scale(2,2)
   g.globalCompositeOperation='destination-in'
   for(let row=0;row<h;row++){
    const noise=5*Math.sin(row*.072)+3*Math.cos(row*.23)+1.4*Math.sin(row*.89)
    const width=12+noise*.6
    const edge=g.createLinearGradient(0,0,w,0)
    const road=Math.max(0,1-Math.abs(y+row-398)/26)
    edge.addColorStop(0,'transparent')
    edge.addColorStop((width+9-road*8)/w,'black')
    edge.addColorStop(1-(27-noise)/w,'black')
    edge.addColorStop(1,'transparent')
    m.fillStyle=edge;m.fillRect(0,row,w,1)
   }
   g.drawImage(mask,0,0,w,h)
   m.clearRect(0,0,w,h)
   for(let col=0;col<w;col++){
    const noise=13*Math.sin(col*.082)+6*Math.sin(col*.32)+2*Math.sin(col*1.14)
    const edge=g.createLinearGradient(0,0,0,h)
    edge.addColorStop((27+noise)/h,'transparent')
    edge.addColorStop((76+noise)/h,'black')
    edge.addColorStop(1-(64-noise)/h,'black')
    edge.addColorStop(1-(14-noise*.6)/h,'transparent')
    m.fillStyle=edge;m.fillRect(col,0,1,h)
   }
   g.drawImage(mask,0,0,w,h)
   districts.set(tile,layer)
  }
  c.drawImage(districts.get(tile),x,y,w,h)
 }
 // Reuse the village's own worn earth and grassy verges. Render a continuous
 // ribbon along the walking line, tapering into the existing cobblestones.
 function roadLink(g,start,end,center,halfWidth,vertical=false){
  if(!texture.naturalWidth)return
  const sx=texture.width/720,sy=texture.height/480
  const strip=document.createElement('canvas')
  strip.width=2*(end-start);strip.height=96
  const p=strip.getContext('2d')
  const mask=document.createElement('canvas')
  mask.width=strip.width;mask.height=strip.height
  const m=mask.getContext('2d')
  for(let i=0;i<strip.width;i++){
   const u=i/strip.width,at=start+i/2
   const radius=halfWidth(u)+.65*Math.sin(at*.36)+.44*Math.sin(at*1.4)
   const middle=48+2*(center(u)-center(.5))
   const size=radius*2
   // Sample at native density, with the narrow sides of the lane facing grass.
   if(vertical){
    p.save();p.translate(i+1,middle);p.rotate(Math.PI/2)
    p.drawImage(texture,421*sx,(233+u*129)*sy,40*sx,.6*sy,-size*1.55,0,size*3.1,1)
    p.restore()
   }else{
    p.drawImage(texture,(280+u*122)*sx,375*sy,1*sx,41*sy,i,middle-size*1.55,1,size*3.1)
   }
   const edge=m.createLinearGradient(0,middle-1.54*size,0,middle+1.54*size)
   edge.addColorStop(0,'transparent');edge.addColorStop(.22,'black')
   edge.addColorStop(.78,'black');edge.addColorStop(1,'transparent')
   m.fillStyle=edge;m.fillRect(i,0,1,96)
  }
  p.globalCompositeOperation='destination-in'
  p.drawImage(mask,0,0)
  const fade=p.createLinearGradient(0,0,strip.width,0)
  fade.addColorStop(0,'transparent');fade.addColorStop(.23,'black')
  fade.addColorStop(.77,'black');fade.addColorStop(1,'transparent')
  p.fillStyle=fade;p.fillRect(0,0,strip.width,96)
  g.save()
  if(vertical){g.translate(center(.5),start);g.transform(0,1,1,0,0,0)}
  else g.translate(start,center(.5))
  g.drawImage(strip,0,-24,end-start,48)
  g.restore()
 }
 // Stagger groups of original oak crowns across the clearing boundaries.
 // The soft, lobed silhouettes overlap the distant trees and hide tile edges.
 function understory(g){
  if(!texture.naturalWidth||!woods?.naturalWidth)return
  const crowns=[120,197,331,487,137].map(x=>{
   const tree=document.createElement('canvas')
   tree.width=164;tree.height=116
   const p=tree.getContext('2d')
   p.drawImage(texture,x*texture.width/720,429*texture.height/480,82*texture.width/720,49*texture.height/480,0,0,164,116)
   p.globalCompositeOperation='destination-in'
   const edge=p.createRadialGradient(82,56,16,82,56,78)
   edge.addColorStop(0,'black');edge.addColorStop(.55,'#000e');edge.addColorStop(1,'transparent')
   p.save();p.translate(82,56);p.scale(1,.69);p.translate(-82,-56)
   p.fillStyle=edge;p.fillRect(0,-32,164,180);p.restore()
   return tree
  })
  const clumps=[[-326,157],[-260,96],[-217,200],[-173,224],[-186,309],[-222,434],[-167,513],[-99,523],[-46,501],[-14,556],[-251,607],[-16,161],[11,90],[742,106],[775,173],[852,159],[908,212],[929,289],[958,398],[903,463],[867,521],[794,501],[766,586],[930,606],[1011,296]]
  clumps.forEach(([x,y],i)=>{
   const s=.9+.16*Math.cos(i*4)
   g.save();g.translate(x,y);g.scale(i%2?s:-s,s)
   g.drawImage(crowns[i%5],-41,-29,82,58)
   g.restore()
  })
 }
 function crossing(g){
  // The planks reach dry ground on both banks. The original painted bridge
  // supplies timber grain and shadows, with the near rail drawn over boots.
  if(!mill?.naturalWidth)return
  const sx=mill.width/225,sy=mill.height/399
  g.save()
  g.fillStyle='#281d17a8';g.fillRect(665,395,67,20)
  // Trim the bank pixels surrounding the timber, leaving the stream visible.
  g.beginPath()
  for(const [x,y] of [[665,384],[674,384],[674,390],[718,390],[718,384],[728,384],[728,395],[732,405],[734,413],[664,414],[663,405],[667,398]])g.lineTo(x,y)
  g.closePath();g.clip()
  g.drawImage(mill,8*sx,234*sy,38*sx,22*sy,663,384,74,30)
  g.restore()
 }
 // Cache the central terrain with a winding outline. The forest underlaps
 // the entire transition, so no edge ever falls on bare canvas.
 const terrain=document.createElement('canvas')
 terrain.width=1504;terrain.height=1320
 let terrainKey='0,0'
 function paintCenter(){
  const key=[texture,street].map(img=>img?.naturalWidth||0).join(',')
  if(key===terrainKey)return
  terrainKey=key
  const c=terrain.getContext('2d')
  c.save()
  c.clearRect(0,0,terrain.width,terrain.height)
  c.scale(2,2)
  if(texture.naturalWidth)c.drawImage(texture,0,0,720,480)
  if(street?.naturalWidth){
   for(let y=0;y<36;y+=2){
    c.globalAlpha=y/36
    c.drawImage(street,0,y*street.height/240,street.width,2*street.height/240,0,420+y,720,2)
   }
   c.globalAlpha=1
   c.drawImage(street,0,street.height*.15,street.width,street.height*.85,0,456,720,204)
  }
  c.globalCompositeOperation='destination-out'
  for(let y=0;y<660;y++){
   const canopy=7*Math.sin(y*.051)+4*Math.sin(y*.18)+2*Math.sin(y*.67)
   const road=Math.max(0,1-Math.abs(y-395)/37)
   const west=(1-road)*(23+canopy)+road*5
   const east=708+4*Math.cos(y*.079)+2*Math.sin(y*.49)
   const gradient=c.createLinearGradient(0,0,752,0)
   const fade=17-road*13
   gradient.addColorStop(Math.max(0,west-fade)/752,'black')
   gradient.addColorStop((west+fade)/752,'transparent')
   gradient.addColorStop((east-10)/752,'transparent')
   gradient.addColorStop((east+6)/752,'black')
   c.fillStyle=gradient
   c.fillRect(0,y,752,1)
  }
  c.restore()
 }
 // Sample all districts on the same pixel grid, independent of source resolution.
 const landscape=document.createElement('canvas')
 landscape.width=2880;landscape.height=1320
 let loaded
 function paintLandscape(c){
  c.setTransform(2,0,0,2,720,0)
  c.imageSmoothingQuality='high'
  c.clearRect(-360,0,1440,660)
  if(woods?.naturalWidth){
   const half=woods.width*420/660
   c.drawImage(woods,0,0,half,woods.height,-360,0,420,660)
   c.drawImage(woods,woods.width-404/660*woods.width,0,404/660*woods.width,woods.height,676,0,404,660)
   wash(c,712,0,180,'255,179,67',.39)
  }
  paintCenter()
  if(texture.naturalWidth||street?.naturalWidth)c.drawImage(terrain,0,0,752,660)
  district(c,mill,690,151,225,399)
  district(c,herbalist,-190,178,210,363)
  understory(c)
  if(herbalist?.naturalWidth)roadLink(c,-63,90,u=>398-4*u+2*Math.sin(u*Math.PI),u=>10+3*u)
  if(street?.naturalWidth)roadLink(c,401,524,u=>442+1.5*Math.sin(u*4),u=>12.5-4.1*u,true)
  if(mill?.naturalWidth){
   roadLink(c,600,692,u=>395+9*u*u,u=>13-3*u)
   roadLink(c,714,802,u=>400+2*u,u=>10-2*u)
   crossing(c)
  }
  if(street?.naturalWidth)for(const [x,y] of trailLamps){
   c.save();c.translate(x,y)
   const length=y===376?15:18
   c.fillStyle='#331e16a8';c.beginPath();c.ellipse(-3,length,7,2,0,0,Math.PI*2);c.fill()
   // Reuse the inn's ironwork so wayfinding lights share its painted finish.
   const sx=street.width/720,sy=street.height/240
   c.drawImage(street,501*sx,144*sy,5*sx,26*sy,-1.75,5,3.5,length-4)
   c.beginPath()
   for(const [u,v] of [[0,-10],[1,-7],[5,-4],[4,5],[0,8],[-4,5],[-5,-4],[-1,-7]])c.lineTo(u,v)
   c.closePath();c.clip()
   c.drawImage(street,510.7*sx,128*sy,10.5*sx,19*sy,-5.25,-10,10.5,19)
   c.restore()
  }
 }
 // Cool the sunlit paint once and blend it with the warm original at dawn and dusk.
 const midday=document.createElement('canvas')
 function gradeDay(){
  midday.width=landscape.width;midday.height=landscape.height
  const ctx=midday.getContext('2d')
  ctx.drawImage(landscape,0,0)
  const pixels=ctx.getImageData(0,0,midday.width,midday.height),p=pixels.data
  const month=new Date().getMonth()
  for(let i=0;i<p.length;i+=4){
   const r=p[i],g=p[i+1],b=p[i+2]
   p[i]=r*.90+g*.08+6
   p[i+1]=g*1.13+r*.04+6
   p[i+2]=b*1.07+g*.22+r*.09+10
   // Restrict seasonal color to foliage around the forest edges.
   const x=(i/4)%midday.width
   if((x<484||x>2580||i<midday.width*4*100)&&g>b*1.42&&g>r*.91){
    if(month>=8&&month<11){p[i]+=g*.48;p[i+1]*=.86}
    if(month===11||month<2){p[i+2]+=g*.29;p[i+1]+=9}
    if(month>=2&&month<5)p[i+1]+=g*.12
   }
  }
  ctx.putImageData(pixels,0,0)
 }
 function sealedScroll(x,y){
  rect(x-5,y-9,10,18,dark);rect(x-4,y-8,8,16,cream)
  for(const dy of [-9,7]){
   rect(x-6,y+dy,12,3,oak);rect(x-5,y+dy,10,1,gold)
  }
  rect(x-5,y-2,10,4,'#b83220');rect(x-1,y-1,3,3,gold)
 }
 function deliverScroll(b){
  const u=b.handoff/.8,startX=b.x+9*b.face,startY=b.y-10
  const x=startX+(b.recipientX-startX)*u
  const y=startY+(b.recipientY-startY)*u-104*u*(1-u)
  c.save()
  c.translate(x,y)
  c.rotate(b.face*u*Math.PI*2)
  c.scale(.65,.65)
  sealedScroll(0,0)
  c.restore()
 }
 function frame(bots,t,nightLevel,clarity=1-nightLevel){
  const key=[texture,street,woods,herbalist,mill].map(i=>i?.naturalWidth).join()
  if(loaded!==key){
   paintLandscape(landscape.getContext('2d'))
   gradeDay()
   loaded=key
  }
  c.clearRect(-360,0,1440,660)
  c.save();c.imageSmoothingEnabled=false
  if(clarity<1)c.drawImage(landscape,-360,0,1440,660)
  if(clarity>0){c.globalAlpha=clarity;c.drawImage(midday,-360,0,1440,660)}
  c.restore()
  if(!motionPref.matches)paintBreeze(c,t,"district",nightLevel,texture)
  stations(t)
  bots.sort((a,b)=>Number(!!a.held)-Number(!!b.held)||a.y-b.y).forEach(b=>atFeet(b,()=>drawBot(b,t,nightLevel,villageSize(b))))
  for(const b of bots)if(b.handoff!=null)deliverScroll(b)
  // Front sill occludes feet at the edge of the deck.
  if(mill?.naturalWidth&&bots.some(b=>b.x>643&&b.x<753&&b.y>394&&b.y<413)){
   const sx=mill.width/225,sy=mill.height/399
   c.drawImage(mill,9*sx,252*sy,34*sx,4*sy,665,408.55,66,5.45)
  }
  c.save()
  c.globalCompositeOperation='multiply'
  c.globalAlpha=nightLevel;c.drawImage(night,-360,0)
  c.globalAlpha=1
  wash(c,8,235,155,'131,154,198',.55)
  wash(c,729,353,108,'140,163,192',.45)
  c.globalCompositeOperation='screen'
  lights.forEach(([x,y,r,a],i)=>{
   const f=spark(t,i),rgb=i===14?'87,190,255':'255,132,30'
   wash(c,x,y,r*.87,rgb,(.09+.48*nightLevel)*a*f)
   if(i!==14)wash(c,x,y,13+f*4,'255,193,65',(.12+.78*nightLevel)*f)
  })
  wash(c,99,148,26,'255,102,14',spark(t,0))
  wash(c,109,163,20,'255,107,10',spark(t,1)*.7)
  for(const b of bots){
   if(b.skyTime!=null||b.bounce||b.held||b.grip)continue
   const [x,y,face,h,eye]=b.eyes
   if(!h)continue
   atFeet(b,()=>{
    c.globalAlpha=nightLevel*.77
    for(const i of [-5,2])rect(x+i*face-(face<0?5:0),y,5,h,eye)
    wash(c,x,y,11,'255,181,60',.22)
   })
  }
  c.restore()
 }
 frame.drawBot=drawBot
 return frame
}

;
function pixelBot(name,code=outfit(name),duty='idle',walking=false){
 const [job,hat,dye,,alloy=0,lens=0,collar=0,cape=0]=[...code].map(Number)
 const [shell,rim,shine]=alloys[alloy]
 const rows=botPixels,palette=botPalette(dye,alloy,lens)
 const detail=(rows,x,y)=>rows.map((row,j)=>[...row].map((p,i)=>p==='.'?'':'<path fill="'+(p==='t'?colors[dye]:detailInk[p])+'" d="M'+(x+i)+' '+(y+j)+'h1v1h-1Z"/>').join('')).join('')
 const cloak=cape?'<path fill="'+mantles[cape]+'" d="M3 9h6v6H-1v-2h2v-2h2Z"/><path fill="#edaa3f" d="M-1 14h5v1h-5Z"/>':''
 const top=finery[hat]
 const cap='<g transform="translate(0 3) scale(1 '+Math.min(1,4/top.length)+')">'+detail(top,0,-top.length)+'</g>'

 const stitching=uniform(job,duty).map((row,y)=>[...row].map((thread,x)=>thread==='.'?'':'<rect x="'+(4+x)+'" y="'+(9+y)+'" width="1" height="1" fill="'+threads[thread]+'"/>').join('')).join('')
 const svg='<svg class="pixel" viewBox="-1 -1 18 20" shape-rendering="crispEdges" aria-hidden="true">'
 function pixels(include){
  const strokes={}
  rows.forEach((row,y)=>[...row].forEach((p,x)=>{
   if(p!=='.'&&include(x,y))strokes[p]=(strokes[p]||'')+'M'+x+' '+y+'h1v1h-1Z'
  }))
  return Object.entries(strokes).map(([key,d])=>'<path fill="'+palette[key]+'" d="'+d+'"/>').join('')
 }
 if(!walking)return svg+cloak+pixels(()=>true)+stitching+detail(collars[collar],1,9)+cap+'</svg>'
 const group=(name,content)=>'<g class="'+name+'">'+content+'</g>'
 const limb=(name,side,test)=>group(name+side,pixels((x,y)=>(side?x<7:x>=7)&&test(x,y)))
 const boot=j=>limb('boot',j,(_,y)=>y>=14)
 const arm=j=>limb('arm',j,(x,y)=>y>=10&&y<13&&(x<3||x>10))
 const chest=pixels((x,y)=>y>=9&&y<14&&(y===9||y===13||x>=3&&x<=10))
 const eyes=group('lenses',pixels((x,y)=>rows[y][x]==='l'))
 const head=group('head',pixels((x,y)=>y<9&&rows[y][x]!=='l')+eyes+cap+
  '<g class="backPlate"><path fill="'+shell+'" d="M2 4h10v4H2z"/><path fill="'+shine+'" d="M3 4h8v1H3z"/><path fill="'+rim+'" d="M4 6h6v1H4z"/></g>')
 return svg+'<ellipse cx="7" cy="17" rx="6" ry="1" fill="#25151166"/>'+cloak+boot(0)+boot(1)+
  group('body',arm(0)+chest+stitching+detail(collars[collar],1,9)+arm(1)+head)+'</svg>'
}

;
const roads=[
 [[60,205],[248,205],[359,205],[440,205],[640,205],[662,202]],
 [[359,205],[359,68]],
 [[248,205],[248,395]],[[440,205],[440,395]],
 [[-150,398],[-38,398],[54,395],[248,395],[440,395],[619,395],
  [664,402],[734,402],[882,400]],
 [[440,395],[442,476],[441,616]],
 [[50,616],[441,616],[655,616]]
].flatMap(row=>row.slice(1).map((p,i)=>[row[i],p]))
function route(from,to){
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
 const snap=p=>{
  let best=Infinity,hit
  for(const edge of roads){
   const [[x,y],[u,v]]=edge,dx=u-x,dy=v-y
   const t=Math.min(1,Math.max(0,((p[0]-x)*dx+(p[1]-y)*dy)/(dx*dx+dy*dy)))
   const point=[x+t*dx,y+t*dy],d=distance(p,point)
   if(d<best){best=d;hit={edge,point,t}}
  }
  return hit
 }
 const start=snap(from),end=snap(to)
 const graph=new Map()
 function link(a,b){
  const key=a.join()
  if(!graph.has(key))graph.set(key,[])
  graph.get(key).push(b)
 }
 for(const edge of roads){
  const cuts=[start,end].filter(s=>s.edge===edge).sort((a,b)=>a.t-b.t)
  const path=[edge[0],...cuts.map(s=>s.point),edge[1]]
  for(let i=1;i<path.length;i++){
   link(path[i-1],path[i]);link(path[i],path[i-1])
  }
 }
 const queue=[{point:start.point,cost:0,path:[start.point]}],seen=new Set()
 while(queue.length){
  queue.sort((a,b)=>b.cost-a.cost)
  const {point,cost,path}=queue.pop(),key=point.join()
  if(seen.has(key))continue
  seen.add(key)
  if(key===end.point.join()){
   const result=[from]
   for(const p of [...path,to]){
    const a=result.at(-2),b=result.at(-1)
    if(distance(b,p)<.001)continue
    if(a&&Math.abs(distance(a,b)+distance(b,p)-distance(a,p))<.0001)result.pop()
    result.push(p)
   }
   result[result.length-1]=to
   return result.length>1?result.slice(1):[to]
  }
  for(const next of graph.get(key)){
   if(!seen.has(next.join()))queue.push({point:next,cost:cost+distance(point,next),path:[...path,next]})
  }
 }
 throw Error('Disconnected village roads')
}

;
function followStep(b,x,y,step){
 const dx=x-b.x,dy=y-b.y,d=Math.hypot(dx,dy)
 if(!d)return true
 const travel=Math.min(d,step)
 b.distance=(b.distance||0)+travel
 b.forward=Math.abs(dx)/d
 b.down=dy/d
 if(dx)b.face=dx<0?-1:1
 if(d<=step){b.x=x;b.y=y;return true}
 b.x+=travel*dx/d;b.y+=travel*dy/d
 return false
}

;
const daylight=(()=>{
// Reserve the native scrollbar width even on short views, as in Abide.
function measureScrollbar(){
 const probe=document.createElement('div')
 probe.style.cssText='position:fixed;visibility:hidden;overflow:scroll;width:100px;height:100px'
 document.body.append(probe)
 const width=probe.offsetWidth-probe.clientWidth
 probe.remove()
 document.body.style.setProperty('--scrollbar',width+'px')
}
measureScrollbar()
window.addEventListener('resize',measureScrollbar)

const scene=document.querySelector('#valley'),canvas=scene.querySelector('canvas'),ctx=canvas.getContext('2d'),button=document.querySelector('#skyToggle'),reduce=matchMedia('(prefers-reduced-motion: reduce)')
const flags=[
 [142,14,210,32,[[142,13],[195,18],[221,26],[260,45],[300,42],[353,54],[355,62],[321,61],[292,52],[256,63],[225,56],[198,45],[143,48]]],
 [351,126,122,20,[[351,124],[390,130],[418,144],[448,144],[476,149],[476,155],[447,151],[414,158],[382,146],[351,149]]],
 [511,173,88,14,[[511,171],[540,175],[568,187],[583,185],[600,191],[600,195],[563,195],[534,188],[511,189]]]
]
let dusk=false,frame
function layout(){
 const w=scene.clientWidth,h=scene.clientHeight,scale=Math.max(w/2172,h/724)
 const left=(w-2172*scale)*parseFloat(getComputedStyle(scene).backgroundPositionX)/100
 compactX=left+1710*scale>w?(.87*w-left)/scale:undefined
 canvas.style.width=2172*scale+'px'
 canvas.style.height=724*scale+'px'
 canvas.style.left=left+'px'
 if(reduce.matches)lightWalkers(0)
}

// Shared by the page, archive painting and village. Reverse in place when
// toggled again, even if the archive painting hasn't finished loading.
const paintings=[]
let position=0,goal=0,previousTime,compactX,applied
const clamp=n=>Math.max(0,Math.min(1,n))
const ease=n=>{const v=clamp(n);return v*v*(3-2*v)}
function applyLight(){
 if(applied===position)return
 applied=position
 dusk=position>=.5
 const mix=ease(position),style=document.body.style
 style.setProperty('--night',mix*100+'%')
 style.setProperty('--twilight',Math.sin(Math.PI*mix)*17+'%')
 // Keep dark lettering deep until the paper has darkened, then bring up
 // the warm ink quickly so the two don't fade into each other for seconds.
 style.setProperty('--ink-night',ease((mix-.47)/.095)*100+'%')
 style.setProperty('--orbit',mix)
 style.colorScheme=dusk?'dark':'light'
}
let clarity=1,dayTarget=1;function setLight(night,initial=false){
 goal=+night
 document.body.classList.toggle('dusk',night>=.5)
 if(initial||reduce.matches||document.hidden){
  position=goal
  applyLight()
 }
 button.title='Switch to '+(night>=.5?'day':'night')
 button.setAttribute('aria-label',button.title)
 button.dataset&&(button.dataset.label=button.title)
 if(!initial&&(reduce.matches||document.hidden))animate()
}
function updateLight(ms){
 if(reduce.matches||document.hidden){position=goal;clarity=dayTarget}
 else if(previousTime!==undefined){
  const step=Math.max(0,ms-previousTime)/3200
  clarity+=Math.sign(dayTarget-clarity)*Math.min(step,Math.abs(dayTarget-clarity))
  position+=Math.sign(goal-position)*Math.min(step,Math.abs(goal-position))
 }
 previousTime=ms
 applyLight()
}
function tint(day,night){
 const f=ease(position)
 return 'rgb('+day.map((v,i)=>Math.round(v+(night[i]-v)*f)).join(',')+')'
}
function layer(w,h){
 const el=document.createElement('canvas')
 el.width=w;el.height=h
 return el
}
// Feather a painted detail into a separate layer, retaining the brush texture.
function feather(img,x,y,r,edge){
 const tile=layer(2*r,2*r),c=tile.getContext('2d')
 c.drawImage(img,x-r,y-r,2*r,2*r,0,0,2*r,2*r)
 c.globalCompositeOperation='destination-in'
 const mask=c.createRadialGradient(r,r,0,r,r,r)
 mask.addColorStop(0,'white');mask.addColorStop(edge,'white');mask.addColorStop(1,'transparent')
 c.fillStyle=mask;c.fillRect(0,0,2*r,2*r)
 return tile
}
function loadScene(index){
 const img=new Image()
 img.onload=()=>{
  const still=layer(2172,724),s=still.getContext('2d')
  // Both views share the castle and river. Register the east bank once at load.
  const anchors=index?[[0,0],[1160,1160],[1570,1603],[2030,2063],[2172,2172]]:[[0,0],[2172,2172]]
  for(let i=1;i<anchors.length;i++){
   const [dst,src]=anchors[i-1],[end,stop]=anchors[i]
   s.drawImage(img,src,0,stop-src,724,dst,0,end-dst,724)
  }
  // Blend a crisp lower resolution pass over the original brush texture.
  const blocks=layer(724,242)
  blocks.getContext('2d').drawImage(still,0,0,724,242)
  s.save();s.imageSmoothingEnabled=false;s.globalAlpha=.55
  s.drawImage(blocks,0,0,2172,724);s.restore()
  const backdrop=layer(2172,724),b=backdrop.getContext('2d')
  b.drawImage(still,0,0)
  const x=index?1619:1620,y=index?170:255,r=index?44:101
  const orb=feather(still,x,y,r,index?.78:.55)
  if(index){
   // Keep only the luminous crescent when it passes over brighter clouds.
   const oc=orb.getContext('2d'),pixels=oc.getImageData(0,0,2*r,2*r)
   const rgba=pixels.data
   for(let k=0;k<rgba.length;k+=4)rgba[k+3]*=ease((rgba[k]-145)/65)
   oc.putImageData(pixels,0,0)
  }
  const radius=index?48:126
  b.drawImage(feather(still,index?1509:1379,y,radius,.68),x-radius,y-radius)
  const overlay=layer(640,440),c=overlay.getContext('2d')
  for(const [x,y,w,h,points] of flags){
   c.save();c.beginPath();for(const p of points)c.lineTo(...p);c.closePath();c.clip()
   c.drawImage(img,x+w+20,y-5,w+8,h+30,x,y-5,w+8,h+30);c.restore()
  }
  coverPaintedSmoke(c,img)
  paintings[index]={backdrop,orb,overlay,r,still}
  animate()
 }
 img.src=index?'/dusk.webp':'/shire.webp'
}
function drawSky(){
 const ready=paintings[0]&&paintings[1]
 const mix=ease(position)
 if(!ready){
  const only=paintings[0]||paintings[1]
  ctx.drawImage(only.still,0,0);ctx.drawImage(only.overlay,0,0)
  return
 }
 const compact=compactX!==undefined
 if((position>0&&position<1)||compact){
  ctx.drawImage(paintings[0].backdrop,0,0)
  ctx.globalAlpha=mix;ctx.drawImage(paintings[1].backdrop,0,0);ctx.globalAlpha=1
  const blush=Math.sin(Math.PI*mix)
  const glow=ctx.createLinearGradient(0,0,0,520)
  glow.addColorStop(0,'rgba(195,92,122,0)')
  glow.addColorStop(.69,'rgba(255,124,61,.32)')
  glow.addColorStop(1,'rgba(255,160,90,0)')
  ctx.fillStyle=glow;ctx.globalAlpha=blush;ctx.fillRect(0,0,2172,520)
  ctx.globalAlpha=1
  ctx.save()
  ctx.beginPath();ctx.rect(0,0,2172,compact?421:404);ctx.clip()
  for(const i of [0,1]){
   const {orb,r}=paintings[i]
   const travel=i?ease((1-position)/.59):ease(position/.59)
   const x=(compact?compactX:i?1619:1620)-travel*(i?112:144)
   const y=(compact?79:i?170:255)*(1-travel)+travel*468
   const size=r*(compact?.72:1)
   ctx.globalAlpha=(1-ease((travel-.5)/.48))
   ctx.drawImage(orb,x-size,y-size,size*2,size*2)
  }
  ctx.restore();ctx.globalAlpha=1
 }
 if(!compact){
  const settle=1-ease(Math.min(position,1-position)/.1)
  if(settle>0){ctx.globalAlpha=settle;ctx.drawImage(paintings[+dusk].still,0,0);ctx.globalAlpha=1}
 }
 if(position>0&&position<1){
  ctx.globalAlpha=1-mix;ctx.drawImage(paintings[0].overlay,0,0)
  ctx.globalAlpha=mix;ctx.drawImage(paintings[1].overlay,0,0);ctx.globalAlpha=1
 }else ctx.drawImage(paintings[+dusk].overlay,0,0)
}
function cloth(x,y,w,h,t){
 // Project strips along the cloth's length. Each fold turns the surface
 // toward or away from the light and shortens its projected width.
 let px=x,prevY=y+h/2,prevH=h/2
 const gust=Math.sin(t*1.45+x),phase=t*4.2+gust*.45+x
 for(let i=1;i<=80;i++){
 const u=i/80,angle=Math.sqrt(u)*(.6+.13*gust)*Math.sin(11*u-phase)
 const nx=px+w/80*Math.cos(angle)
 const ny=y+h*(.5+u*(.91-.17*gust)+.32*u*Math.sin(9*u-phase)+.13*u*Math.sin(17*u-phase*1.6))
 const half=Math.max(.65,h*.5*Math.pow(1-u,.86)*(1+.1*Math.sin(11*u-phase)))
 const light=(43-12*ease(position))+angle*21+2*Math.sin(i*2)
 ctx.fillStyle='hsl('+(8+angle*9)+' 76% '+light+'%)'
 ctx.beginPath();ctx.moveTo(px-.6,prevY-prevH);ctx.lineTo(nx,ny-half);ctx.lineTo(nx,ny+half);ctx.lineTo(px-.6,prevY+prevH);ctx.fill()
 ctx.strokeStyle=tint([255,196,103],[218,150,126]);ctx.lineWidth=.9
 ctx.beginPath();ctx.moveTo(px,prevY-prevH);ctx.lineTo(nx,ny-half);ctx.stroke()
 px=nx;prevY=ny;prevH=half
 }
}
// Sources and banks in the paintings' shared 2172 x 724 coordinate system.
// Hide the still wisps beneath the particle layer using nearby foliage.
// The unmodified painting remains visible when motion is disabled.
function coverPaintedSmoke(c,img){
 const patch=document.createElement('canvas')
 patch.width=patch.height=64
 const b=patch.getContext('2d')
 const mask=b.createRadialGradient(32,32,0,32,32,32)
 mask.addColorStop(0,'white');mask.addColorStop(.69,'white');mask.addColorStop(1,'transparent')
 for(const [x,y,r,offset,base] of [
  [66,329,14,22,337],[77,310,20,-34,337],[99,295,19,28,337],
  [206,351,14,-23,361],[204,328,21,-33,361],
  [330,410,11,-21,416],[343,402,13,-23,416],[358,394,15,-30,416],
  [381,411,11,13,420]]){
  b.globalCompositeOperation='source-over'
  b.drawImage(img,x+offset-r,y-r,r*2,r*2,0,0,64,64)
  b.globalCompositeOperation='destination-in'
  b.fillStyle=mask;b.fillRect(0,0,64,64)
  const height=Math.min(2*r,base-y+r)
  c.drawImage(patch,0,0,64,64*height/(2*r),x-r,y-r,2*r,height)
 }
}
const hearths=[[67,337,1],[115,332,.73],[204,361,.9],[253,380,.47],[330,416,.65],[380,420,.51],[419,436,.42]]
const village=[[1635,485,.38],[1671,458,.52],[1728,447,.55],[1776,452,.46],[1839,396,.62],[1879,377,.88],[1937,366,.68],[1994,291,1.1]]
const mist=document.createElement('canvas')
mist.width=mist.height=80
const brush=mist.getContext('2d'),fade=brush.createRadialGradient(40,40,0,40,40,40)
for(const [p,a] of [[0,.95],[.42,.6],[1,0]])fade.addColorStop(p,'rgba(255,246,231,'+a+')')
brush.fillStyle=fade
brush.fillRect(0,0,80,80)
function smoke(x,y,size,t){
 const speed=.17+.015*Math.sin(x)
 const wind=1+.19*Math.sin(t*1.1-x*.001)
 for(let i=0;i<44;i++){
  const age=(t*speed+i/44+x/17)%1
  const wave=t*1.45-age*10+x
  const r=size*(4+age*29)*(1+.16*Math.sin(wave*2))
  const cx=x+size*(age*(14+age*65)*wind+age*14*Math.sin(wave)+age*5*Math.sin(3*wave))
  const cy=y-size*age*(103+6*Math.sin(wave))
  ctx.globalAlpha=(.26-.04*ease(position))*(1-age)**1.4*(.84+.16*Math.cos(wave))
  ctx.drawImage(mist,cx-r,cy-r,r*2,r*2)
 }
 ctx.globalAlpha=1
}
// Each station specifies the visible water between two banks, downstream.
const bends=[[1106,559,2],[1144,570,3],[1068,587,5],[1134,609,8],[1062,634,11],[1189,661,16],[1198,674,12]]
const bridge=[[1784,641,38],[1782,655,42],[1760,665,72],[1729,677,105],[1720,692,116],[1680,716,108]]
function current(points,t,near){
 const count=near?90:52
 const low=tint([150,113,56],[48,30,60]),high=tint([255,254,242],[255,207,145])
 for(let i=0;i<count;i++){
  const u=((i*.618034+t*(near?.108:.069)*(1+.17*Math.cos(i)))%1)*(points.length-1)
  const j=Math.floor(u),f=u-j
  const [ax,ay,aw]=points[j], [bx,by,bw]=points[j+1]
  const w=aw+(bw-aw)*f
  const x=ax+(bx-ax)*f+w*Math.sin(i*94.23)*.78
  const y=ay+(by-ay)*f
  const shimmer=.5+.5*Math.cos(i*13+t*3.3)
  const length=Math.min(w*.62,(near?14:5)*(1+shimmer))
  ctx.globalAlpha=(.22+.68*shimmer)*Math.min(1,u,points.length-1-u)
  ctx.fillStyle=i%4===0?low:high
  ctx.beginPath()
  ctx.ellipse(x,y,length,near?1.35:1,near?0:Math.atan((by-ay)/(bx-ax))*.65,0,Math.PI*2)
  ctx.fill()
 }
 ctx.globalAlpha=1
}
const motionSpeed=0.5
function weather(t){
 paintBreeze(ctx,t,"sky",ease(position))
 for(const [x,y,size] of hearths)smoke(x,y,size,t)
 for(const [x,y,size] of village)smoke(x,y,size,t)
 current(bends,t*motionSpeed,false)
 current(bridge,t*motionSpeed,true)
}

// Anchor the boots to the painting, including the crop on narrow screens.
function lightWalkers(ms){
 if(!document.querySelector('#workers')?.childElementCount||!canvas.getBoundingClientRect)return
 const bounds=canvas.getBoundingClientRect()
 if(bounds.width)advanceBanner(ms,bounds.left,bounds.width/2172,scene.clientWidth,ease(position),reduce.matches)
}
let last=0
function animate(ms){
 cancelAnimationFrame(frame)
 if(ms!==undefined)updateLight(ms)
 if(reduce.matches||document.hidden){
  position=goal;clarity=dayTarget;previousTime=undefined;applyLight()
  ctx.clearRect(0,0,2172,724)
  if(paintings.some(Boolean))drawSky()
  lightWalkers(0)
  return
 }
 frame=requestAnimationFrame(animate)
 if(document.body.classList.contains('watching')||!paintings.some(Boolean))return
 if(ms===undefined||ms-last>=32){
  last=ms??previousTime??0
  ctx.clearRect(0,0,2172,724);drawSky();weather(last/1000);lightWalkers(last)
  for(const [x,y,w,h] of flags)cloth(x,y,w,h,last*motionSpeed/1000)
 }
}
initHeroSky({setLight,button,animate,layout,loadScene,reduce,scene,get night(){return ease(position)}});return {get night(){return ease(position)},placeWalkers:()=>lightWalkers(last)}})()
;
// Use the same registered paintings, weather and walking paths as the village.
function initHeroSky(sky){
 const {button,scene,layout,animate,loadScene,reduce,setLight}=sky
 const html=document.documentElement
 let goal=false,compact
 try{goal=sessionStorage.getItem('villageSky')==='night'}catch{}
 function sync(){
  window.darkness=sky.night
  const night=String(sky.night>=.5)
  if(html.dataset.night!==night)html.dataset.night=night
 }
 function resize(){
  const w=scene.clientWidth,h=scene.clientHeight
  if(!w||!h)return
  // On portrait displays keep the castle lane and its walkers in the crop.
  const narrow=w/h<2.8
  scene.style.backgroundPositionX=narrow?'4%':'50%'
  if(compact!==narrow){
   compact=narrow
   procession.forEach((a,i)=>{
    if(a.toss)return
    a.path=bannerPaths[narrow?0:i%2]
    a.s=a.path.length*(narrow?[.12,.49,.85]:[.27,.66,.79])[i]
    a.crossing=null
    a.el.style.opacity='1'
   })
  }
  layout()
 }
 const root=document.querySelector('#workers')
 procession=[['Robin','0101'],['Finch','1241'],['Jay','2311']].map(([name,look],i)=>{
  const el=document.createElement('button')
  el.type='button'
  el.className='walker'
  el.title=name+' · Drag to toss or click to see my work'
  el.setAttribute('aria-label','See '+name+' in the village')
  el.innerHTML='<span class="turn">'+pixelBot(name,look,'idle',true)+'</span>'
  root.append(el)
  const actor=bannerWalker(el,i)
  actor.inspect=()=>{
   if(!window.selectDemoBot){
    location.assign('/demo/#'+name.toLowerCase())
    return
   }
   window.selectDemoBot(i)
   document.querySelector('#village')?.scrollIntoView({behavior:reduce.matches?'instant':'smooth',block:'start'})
  }
  return actor
 })
 button.onclick=()=>{
  goal=!goal
  try{sessionStorage.setItem('villageSky',goal?'night':'day')}catch{}
  setLight(goal)
  sync()
 }
 new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['style']})
 new ResizeObserver(resize).observe(scene)
 if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{
  document.body.classList.toggle('watching',!entry.isIntersecting)
 }).observe(scene)
 reduce.onchange=()=>animate()
 document.addEventListener('visibilitychange',()=>animate())
 setLight(goal,true)
 sync()
 resize()
 animate()
 loadScene(0)
 loadScene(1)
}

;
for(const el of document.querySelectorAll('[data-portrait]'))el.innerHTML=pixelBot('',el.dataset.portrait)
;
// A self-contained sample crew. Assignments and movement exist only in this scene.
;(()=>{
 const map=document.getElementById('demoMap'),canvas=document.getElementById('demoCanvas')
 if(!map)return
 const detail=document.getElementById('demoDetail')
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 const stage=document.createElement('div')
 stage.className='demoStage'
 canvas.setAttribute('aria-hidden','true')
 map.append(stage)
 stage.append(canvas)
 const jobs=[
  [83,180,1,'building','Blacksmith','Build the weekly sales dashboard'],
  [501,192,1,'writing','Scriptorium','Draft the launch announcement'],
  [157,377,-1,'analysis','Market','Compare this month’s sales by region'],
  [-94,388,-1,'testing','Apothecary','Test the checkout flow'],
  [854,385,-1,'design','Sawmill','Sketch three homepage layouts'],
  [535,377,-1,'delivery','Post office','Prepare the weekly digest'],
  [355,110,1,'monitoring','Watchtower','Check the latest deployment'],
  [662,202,1,'research','Fishing jetty','Gather sources for the launch brief'],
  [277,362,1,'maintenance','Herb garden','Clean up duplicate records']
 ]
 const crew=[['Robin','0101'],['Finch','1241'],['Jay','2311'],['Pip','05411301',0],['Rue','12514103',1]]
  .map(([name,look,parent],i)=>{
   const [x,y,face,kind]=jobs[i]
   return {name,look,parent,job:i,x,y,face,kind,seed:i*.34,mini:parent!=null,busy:true,state:'working',path:[],wait:i===3?3:8}
  })
 let following=false,current=0,previous=0,elapsed=0,visible=true,paint,dirty=true,shade=-1
 const clamp=(x,min,max)=>Math.min(max,Math.max(min,x))
 function nextJob(bot){
  for(let d=1;d<jobs.length;d++){
   const j=(bot.job+d)%jobs.length
   if(!crew.some(b=>b.job===j))return j
  }
 }
 function assign(bot){
  bot.job=nextJob(bot)
  const [x,y,,kind]=jobs[bot.job]
  Object.assign(bot,{kind,state:'working',busy:true,carryingScroll:false,handoff:null,wait:11,path:route([bot.x,bot.y],[x,y])})
  dirty=true
  describe()
 }
 detail.innerHTML='<div class="demoSwitch" role="group" aria-label="Choose a sample bot"></div><div class="demoReadout"><div aria-live="polite" aria-atomic="true"><strong></strong><p></p></div><button type="button" class="demoAssign"></button></div>'
 const buttons=detail.querySelector('.demoSwitch'),title=detail.querySelector('strong'),task=detail.querySelector('p'),action=detail.querySelector('.demoAssign')
 const setText=(el,value)=>{if(el.textContent!==value)el.textContent=value}
 function describe(){
  const b=crew[current],job=jobs[b.job],parent=crew[b.parent]
  const state=b.carryingScroll?'Returning to '+parent.name:b.handoff!=null?'Delivered to '+parent.name:b.path.length?'Walking to '+job[4]:'Working at '+job[4]
  setText(title,b.name+(parent?' · '+parent.name+'’s mini agent':'')+' · '+state)
  setText(task,job[5])
  setText(action,'Send to '+jobs[nextJob(b)][4]+' →')
 }
 action.onclick=()=>{assign(crew[current]);following=true}
 map.addEventListener('pointerdown',()=>{following=false})
 map.addEventListener('wheel',()=>{following=false},{passive:true})
 const overview=document.querySelector('#overview')
 function zoom(full){
  map.classList.toggle('overview',full)
  overview.setAttribute('aria-pressed',String(full))
  overview.textContent=full?'Zoom in':'Full map'
  if(!full)focusWorker(crew[current])
 }
 overview.onclick=()=>zoom(!map.classList.contains('overview'))
 document.querySelector('#follow').onclick=()=>{zoom(false);following=true}
 function focusWorker(b){
  const left=stage.offsetWidth*(b.x+360)/1440-map.clientWidth/2
  map.scrollTo({left,behavior:motion.matches?'instant':'smooth'})
 }
 window.selectDemoBot=index=>{
  if(!Number.isInteger(index)||!crew[index])return
  following=false
  current=index
  crew.forEach((b,i)=>{
   for(const el of [b.button,b.tab])el.setAttribute('aria-pressed',String(i===index))
  })
  describe()
  focusWorker(crew[index])
 }
 function attach(bot,i){
  const el=bot.button=document.createElement('button')
  el.className='demoPerson'
  el.type='button'
  el.innerHTML='<span>'+bot.name+'</span>'
  el.title='Inspect '+bot.name+' or drag and toss'
  stage.append(el)
  const tab=bot.tab=document.createElement('button')
  tab.type='button'
  tab.textContent=bot.name
  buttons.append(tab)
  let press,dragged=false
  tab.onclick=()=>window.selectDemoBot(i)
  el.onclick=e=>{if(!dragged||e.detail===0)window.selectDemoBot(i)}
  el.onpointerdown=e=>{
   if(e.button!==0||press)return
   dragged=false
   press={id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp}
   el.setPointerCapture(e.pointerId)
  }
  el.onpointermove=e=>{
   if(press?.id!==e.pointerId)return
   if(!dragged&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<5)return
   if(!dragged)bot.drag=null
   dragged=true
   const rect=stage.getBoundingClientRect(),k=1440/rect.width
   const dt=Math.max(.012,(e.timeStamp-press.t)/1000)
   const vx=(e.clientX-press.x)/dt,vy=(e.clientY-press.y)/dt
   const g=bot.drag??={}
   Object.assign(g,{held:true,x:clamp((e.clientX-rect.left)*k-360,-310,1030),y:clamp((e.clientY-rect.top)*k+18,74,648),
    vx:clamp(vx*k,-1450,1450),vy:clamp(vy*k,-1250,1250),grip:motion.matches?null:swingGrip(g,vx,vy,dt)})
   Object.assign(press,{x:e.clientX,y:e.clientY,t:e.timeStamp})
   dirty=true
  }
  el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{
   if(press?.id!==e.pointerId)return
   const g=bot.drag
   if(dragged&&g&&g.held){
    if(motion.matches||e.type!=='pointerup')bot.drag=null
    else{
     if(e.timeStamp-press.t>95)g.vx=g.vy=0
     Object.assign(g,{held:false,grip:null,flight:.45})
    }
    dirty=true
   }
   press=null
  }
 }
 // Toss a visual copy. Work and the original route keep progressing underneath.
 function displayed(b,dt){
  const g=b.drag
  if(!g)return b
  if(!g.held&&g.flight>0){
   g.flight-=dt
   g.x+=g.vx*dt;g.y+=g.vy*dt
   g.vx*=Math.exp(-dt*3);g.vy+=1500*dt
   if(g.x<-310||g.x>1030){g.x=clamp(g.x,-310,1030);g.vx*=-.56}
   if(g.y<74||g.y>648){g.y=clamp(g.y,74,648);g.vy*=-.4}
  }else if(!g.held){
   const end=g.path?.at(-1)
   if(!end||Math.hypot(end[0]-b.x,end[1]-b.y)>40)g.path=route([g.x,g.y],[b.x,b.y])
   if(followStep(g,...g.path[0],dt*220))g.path.shift()
   if(Math.hypot(g.x-b.x,g.y-b.y)<7){b.drag=null;return b}
  }
  return {...b,...g,path:g.path||[],state:'carried',kind:'idle',busy:false,carryingScroll:false,handoff:null}
 }
 function advance(b,dt){
  const parent=crew[b.parent]
  if(b.carryingScroll){
   const x=parent.x+(b.parent?37:-37),y=parent.y+12
   const end=b.path.at(-1)
   if(!end||Math.hypot(end[0]-x,end[1]-y)>40)b.path=route([b.x,b.y],[x,y])
  }
  if(b.path.length){
   if(motion.matches){[b.x,b.y]=b.path.at(-1);b.path=[]}
   else if(followStep(b,...b.path[0],dt*(b.carryingScroll?144:90)))b.path.shift()
   if(!b.path.length){
    if(b.carryingScroll){
     b.carryingScroll=false;b.handoff=0;b.face=parent.x>b.x?1:-1
    }else b.face=jobs[b.job][2]
   }
  }
  if(!parent||motion.matches||b.path.length)return
  if(b.handoff!=null){
   b.recipientX=parent.x;b.recipientY=parent.y-19
   b.handoff+=dt
   if(b.handoff>=.8)assign(b)
  }else if((b.wait-=dt)<=0)Object.assign(b,{busy:false,state:'done',carryingScroll:true})
 }
 function frame(ms){
  if(!visible||!paint)return
  requestAnimationFrame(frame)
  if(ms-previous<33)return
  const dt=Math.min(.08,(ms-previous)/1000)
  previous=ms
  const night=clamp(Number(window.darkness)||0,0,1)
  if(motion.matches&&!dirty&&shade===night)return
  shade=night;dirty=false
  if(!motion.matches)elapsed+=dt
  const sprites=crew.map(b=>{
   advance(b,dt)
   const pose=displayed(b,dt),el=b.button
   el.style.left=(pose.x+360)/14.4+'%'
   el.style.top=pose.y/6.6+'%'
   el.classList.toggle('dragging',!!b.drag?.held)
   return pose
  })
  if(following){
   map.scrollLeft=stage.offsetWidth*(crew[current].x+360)/1440-map.clientWidth/2
   if(!crew[current].path.length)following=false
  }
  paint(sprites,elapsed,night)
  describe()
 }
 crew.forEach(attach)
 const visitor=crew.findIndex(b=>location.hash==='#'+b.name.toLowerCase())
 window.selectDemoBot(Math.max(0,visitor))
 if(visitor>=0)document.querySelector('#village').scrollIntoView({behavior:'instant'})
 motion.addEventListener('change',()=>{dirty=true;for(const b of crew)b.drag=null})
 if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{
  if(!visible&&entry.isIntersecting&&paint)requestAnimationFrame(frame)
  visible=entry.isIntersecting
 }).observe(map)
 Promise.all(['town','lane','mill','apothecary','woods'].map(name=>new Promise((resolve,reject)=>{
  const image=new Image()
  image.onload=()=>resolve(image)
  image.onerror=reject
  image.src='/'+name+'.webp'
 }))).then(images=>{
  paint=villageArt(canvas,...images)
  requestAnimationFrame(frame)
 }).catch(()=>{map.hidden=true;detail.textContent='The village could not load. Refresh to try again.'})
})()
;(()=>{
 const menu=document.querySelector('#menu'),nav=document.querySelector('#mobileNav')
 if(!menu)return
 function expand(open){
  menu.setAttribute('aria-expanded',String(open))
  menu.setAttribute('aria-label',open?'Close navigation':'Open navigation')
  nav.hidden=!open
 }
 menu.onclick=()=>expand(nav.hidden)
 document.addEventListener('click',e=>{if(!menu.contains(e.target))expand(false)})
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!nav.hidden){expand(false);menu.focus()}})
})()
if('serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('/sw.js').catch(()=>{})
