const $=s=>document.querySelector(s),panels=[...document.querySelectorAll('article')],dialog=$('dialog')
const initial=[
 [{x:335,y:164,n:8,a:3,w:4,xp:40,stance:2},{x:139,y:312,n:6,a:2,w:5,xp:10,stance:1}],
 [{x:672,y:166,n:12,f:0,k:3},{x:853,y:330,n:4,f:0,k:4}]
]
let plan=structuredClone(initial),selected=[0,0],focus=0,phase='setup',time=0,speed=1,units=[],shots=[],events=[],last=0,carry=0,ready=false
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),bound=(x,a,b)=>Math.max(a,Math.min(b,x))
const colors=['#22598c','#9b3924'],numbers=['I','II','III','IV']
const atlases=factions.map(f=>{const img=new Image();img.src=f[1]+'.png';return img})
const countAlive=u=>u.life.reduce((s,v)=>s+(v>0),0)
const health=u=>u.life.reduce((s,v)=>s+v,0)
const active=u=>countAlive(u)>0&&!u.fled&&!u.recovering
const saveKey='hexlords.arena.squads.v1'
try{
 const saved=JSON.parse(localStorage.getItem(saveKey))
 if(saved?.length===2&&saved.every(team=>team.length>0&&team.length<=4))plan=saved
}catch{}
function savePlan(){
 try{localStorage.setItem(saveKey,JSON.stringify(plan))}
 catch{$('#hint').textContent='Опыт сохранён только до закрытия страницы.'}
}
const battleXP=damage=>damage
const threshold=u=>Math.floor(u.baseMorale/5)
function rout(v){
 v.fled=true;v.routed=true;v.escape=time;v.face=v.side?1:-1;v.walking=true;v.mark=null
 const slots=[108,202,296,390].filter(y=>!units.some(b=>b!==v&&b.side===v.side&&(b.fled&&b.edgeY===y||countAlive(b)&&Math.abs(b.x-(v.side?940:60))<65&&Math.abs(b.y-y)<85)))
 v.edgeY=slots.sort((a,b)=>Math.abs(a-v.y)-Math.abs(b-v.y))[0]??[108,202,296,390][v.index]
 v.edgeX=v.side?940:60
}
function regroup(u,dt){
 if(u.fled){
 const dx=u.edgeX-u.x,dy=u.edgeY-u.y,d=Math.hypot(dx,dy),stride=dt*(u.wolf?285:195)
 if(d>stride){u.x+=stride*dx/d;u.y+=stride*dy/d;return}
 u.x=u.edgeX;u.y=u.edgeY;u.fled=false;u.walking=false;u.face=u.side?-1:1
 u.recovering=true;u.order='hold';u.rest=0
 }else if(u.recovering){
 u.rest+=dt*10
 const points=Math.floor(u.rest);u.rest-=points
 u.morale=Math.min(u.initialMorale,u.morale+points)
 if(u.morale>=u.initialMorale)u.recovering=false
 }
}

let finalAt=null
function keepExperience(){
 for(const u of units)setPool(plan[u.side][u.index],u.pool)
 prepare();savePlan()
}
function gain(u,dmg){
 u.pool+=battleXP(dmg)
 u.xp=Math.floor(u.pool/u.n)
 if(rankFor(u.xp)===u.rank)return
 const stats=rankedStats(...u.baseStats,u.xp)
 if(active(u))u.morale=Math.min(100,u.morale+stats.morale-u.initialMorale)
 Object.assign(u,{rank:stats.rank,hit:stats.hit,def:stats.def,initialMorale:stats.morale})
}
function make(o,side,index){
 const u={xp:0,...o,side,index,id:numbers[index],next:0,hitAt:-2,fired:-2,damage:0,kills:0,order:'attack',face:side?-1:1}
 if(side){
 const [name,,per,hit,def,morale]=factions[o.f][7][o.k];
 Object.assign(u,{name,per,hit,def,morale,gap:70,w:[[1,2,5,4,2],[1,3,4,3,3],[1,5,4,6,3]][o.f][o.k]})
 u.wolf=o.f===0&&o.k===4;u.leader=o.f===1&&o.k===3
 }else{
 const kit=bodyArmor(u)
 Object.assign(u,infantry(u),{name:['Крестьяне','Дубинщики','Копейщики','Топорщики','Мечники','Лучники','Арбалетчики'][o.w],per:100+kit[3],morale:50+kit[4]})
 }
 u.pool=squadPool(u)
 u.baseStats=[u.hit,u.def,u.morale]
 Object.assign(u,rankedStats(...u.baseStats,u.xp))
 u.baseMorale=u.initialMorale=u.morale;u.startRank=u.rank
 u.ranged=u.w>=5;u.range=u.ranged?(u.w===5?415:375):u.w===2?99:79
 u.pace=u.wolf?102:u.ranged?43:55-u.def*.7
 u.period=[.94,1,1.14,1.22,.86,1.36,2.15][u.w]
 u.life=Array(u.n).fill(u.per);return u
}
function prepare(){
 dialog.close();finalAt=null;phase='setup';time=0;shots=[];events=[];carry=0
 units=plan.flatMap((team,s)=>team.map((o,i)=>make(o,s,i)));ui()
}
function begin(){
 prepare();phase='running';last=performance.now();ui()
}
function get(s){return units.find(u=>u.side===s&&u.index===selected[s])}
function select(s,i){selected[s]=i;focus=s;ui()}
function modify(s,key,value){
 const o=plan[s][selected[s]];if(key==='xp')o.remainder=0
 if(key==='n'&&+value>o.n)reinforceSquad(o,+value)
 if(key==='n'&&+value<o.n)o.remainder=0
 o[key]=key==='xp'?bound(Math.floor(Number(value)||0),0,1e12):+value;focus=s
 if(!s){
 if(o.w>=5&&o.a===1)o.a=0
 if(o.xp<armor[o.a][5])o.a=o.xp>=30?3:2
 }
 prepare()
}
function add(s){
 const team=plan[s];if(team.length>=4)return
 for(const x of [135,360])for(const y of [108,220,355]){
 const pos={x:s?1000-x:x,y}
 if(team.every(v=>distance(v,pos)>105)){
 team.push({...team[selected[s]],...pos});selected[s]=team.length-1;focus=s;prepare();return
 }}
}
function removeUnit(s){
 if(plan[s].length===1)return
 plan[s].splice(selected[s],1);selected[s]=0;focus=s;prepare()
}
function order(cmd){
 const u=get(0);if(!active(u)||finalAt!==null)return
 u.order=cmd;u.mark=null;focus=0;ui()
}
const commands={attack:'Атаковать',hold:'Держать позицию',retreat:'Отступать'}
function ui(){
 const setup=phase==='setup',end=phase==='end'
 $('#start').textContent={setup:'⚔ Начать бой',running:'Ⅱ Пауза',paused:'▶ Продолжить',end:'Итоги боя'}[phase]
 $('#start').disabled=!ready;$('#edit').disabled=setup;$('#reset').textContent=setup?'↻ Исходные':'↻ Повторить'
 $('#hint').textContent=setup?'Выбери отряд и нажми на свободное место на его половине поля.':end?'Бой завершён': 'Выбери синий отряд, затем врага для атаки. Приказы работают и на паузе.'
 $('#orders').innerHTML=setup||end?'':'<b>'+get(0).id+' · '+get(0).name+'</b>'+Object.entries(commands).map(([key,v])=>'<button data-order="'+key+'" class="'+(get(0).order===key?'active':'')+'" '+(active(get(0))?'':'disabled')+'>'+v+'</button>').join('')
 panels.forEach((p,s)=>{
 const team=units.filter(v=>v.side===s),u=get(s)
 function input(title,key,options){
 return '<label>'+title+'<select onchange="modify('+s+',&quot;'+key+'&quot;,this.value)">'+options.map(([value,name,disabled])=>'<option value="'+value+'" '+(value===u[key]?'selected':'')+(disabled?' disabled':'')+'>'+name+'</option>').join('')+'</select></label>'
 }
 const controls=setup?'<div><button onclick="removeUnit('+s+')" '+(team.length===1?'disabled':'')+'>−</button> <button onclick="add('+s+')" '+(team.length>=4?'disabled':'')+'>+ Отряд</button></div>':''
 let html='<div class="row"><h2>'+(s?'Противник':'Дубравное')+'</h2>'+controls+'</div><nav>'+team.map(v=>'<button onclick="select('+s+','+v.index+')" class="'+(u===v?'active':'')+'">'+v.id+' · '+v.name+'</button>').join('')+'</nav>'
 if(setup){
 html+='<div class="form">'+input('Бойцов','n',Array.from({length:10},(_,i)=>[i+3,i+3]))
 if(s)html+=input('Фракция','f',factions.map((v,i)=>[i,v[0]]))+input('Тип','k',factions[u.f][7].map((v,i)=>[i,v[0]]))+'<label>Снаряжение<p>'+factions[u.f][7][u.k][1]+'</p></label>'
 else html+=input('Оружие','w',weapons.map((v,i)=>[i,v[0]]))+input('Доспехи','a',armor.map((v,i)=>[i,bodyArmor({...u,a:i})[0]+(v[5]?' · опыт '+v[5]:''),v[5]>u.xp||i===1&&u.ranged]))+input('Строй','stance',stances.map((v,i)=>[i,v[0]+' · '+v[4]]))
 html+='<label>Опыт на бойца<input type="number" min="0" step="1" value="'+u.xp+'" onchange="modify('+s+',&quot;xp&quot;,this.value)"></label></div>'
 }
 p.innerHTML=html+'<div class="summary"></div>'
 })
 update()
}
function update(){
 for(const b of document.querySelectorAll('[data-order]'))b.disabled=!active(get(0))||finalAt!==null
 if(phase==='running'||phase==='paused'){
 const resting=units.every(u=>!active(u)||u.order==='hold')
 $('#hint').textContent=finalAt!==null?'Бой окончен. Отряды отходят к краю поля.':resting?'Отряды держат позицию. Выбери бойцов и прикажи атаковать.':'Выбери синий отряд, затем врага для атаки. Приказы работают и на паузе.'
 }
 $('#clock').textContent=phase==='setup'?'Расстановка':(phase==='paused'?'Пауза · ':'')+(finalAt??time).toFixed(1)+' с'
 panels.forEach((p,s)=>{
 const team=units.filter(v=>v.side===s),u=get(s),hp=team.reduce((a,v)=>a+health(v),0),max=team.reduce((a,v)=>a+v.per*v.n,0)
 const details=phase==='setup'?'На бойца · '+u.per+' HP · Урон '+u.hit+' · Защита '+u.def:'В строю '+countAlive(u)+' из '+u.n+' · '+health(u)+' HP · '+(u.fled?'Бегство':u.recovering?'Восстанавливается':!countAlive(u)?'Разбит':commands[u.order]+(u.mark?' → '+u.mark.id:''))
 p.querySelector('.summary').innerHTML='<p>'+details+' · Мораль '+u.morale+' · Бегство ≤ '+threshold(u)+'</p><p class="xp">'+u.rank.name+' · '+u.xp+' на бойца · '+u.pool+' опыта в отряде'+(phase==='setup'?'':' (+'+battleXP(u.damage)+') · Урон '+u.hit+' · Броня '+u.def)+'</p><div class="bar"><i style="width:'+100*hp/max+'%"></i></div><b>Армия · '+hp+' / '+max+' HP</b>'
 })
}
$('#orders').onclick=e=>{if(e.target.dataset.order)order(e.target.dataset.order)}
$('#start').onclick=()=>{
 if(phase==='setup')begin()
 else if(phase==='end')dialog.showModal()
 else{phase=phase==='running'?'paused':'running';last=performance.now();ui()}
}
$('#edit').onclick=prepare
$('#reset').onclick=()=>{if(phase!=='setup')return begin();try{localStorage.removeItem(saveKey)}catch{}plan=structuredClone(initial);selected=[0,0];focus=0;prepare()}
$('#speed').onclick=e=>{speed=speed===4?1:speed*2;e.target.textContent='×'+speed}
c.canvas.onclick=e=>{
 const box=c.canvas.getBoundingClientRect(),pos={x:(e.clientX-box.left)*1000/box.width,y:(e.clientY-box.top)*450/box.height}
 const clicked=units.filter(v=>countAlive(v)&&Math.abs(pos.x-v.x)<55&&Math.abs(pos.y-v.y+15)<68).sort((a,b)=>distance(a,pos)-distance(b,pos))[0]
 if(clicked){
 if(phase!=='setup'&&phase!=='end'&&clicked.side&&active(clicked)&&active(get(0))&&finalAt===null){order('attack');get(0).mark=clicked;update()}
 else select(clicked.side,clicked.index)
 }else if(phase==='setup'){
 if((focus&&pos.x<500)||(!focus&&pos.x>500))return $('#hint').textContent='Выбери место на своей половине.'
 pos.x=bound(pos.x,focus?560:65,focus?935:440);pos.y=bound(pos.y,105,380)
 if(plan[focus].some((v,i)=>i!==selected[focus]&&distance(v,pos)<108))return $('#hint').textContent='Здесь тесно. Выбери место подальше от соседнего отряда.'
 Object.assign(plan[focus][selected[focus]],pos);prepare()
 }
}
function wound(u,v,power){
 if(!active(v))return
 const before=countAlive(v),i=v.life.findIndex(x=>x>0)
 const dmg=Math.min(v.life[i],Math.max(1,Math.round(power*100/(100+v.def*(u.w===3||u.w===6?3:5)))))
 v.life[i]-=dmg;u.damage+=dmg;gain(u,dmg);v.hitAt=time
 if(countAlive(v)<before){
 u.kills++;v.morale=Math.max(0,v.morale-Math.ceil(85/v.n))
 if(v.morale<=threshold(v)&&countAlive(v)>0)rout(v)
 }
 let e=events.find(e=>e.v===v&&time-e.t<.18)
 if(e)e.d+=dmg;else events.push({v,d:dmg,t:time})
}
function act(u,dt,hits){
 if(!active(u))return
 u.walking=false
 const opponents=units.filter(v=>v.side!==u.side&&active(v))
 if(!opponents.length)return
 if(u.mark&&!active(u.mark))u.mark=null
 const priority=v=>distance(u,v)-(u.wolf&&v.ranged?500:0)
 const v=u.mark||opponents.sort((a,b)=>priority(a)-priority(b))[0]
 const d=distance(u,v)||1
 const backstep=u.ranged&&d<175&&u.order==='attack'
 let dx=(v.x-u.x)/d,dy=(v.y-u.y)/d
 if(u.order==='retreat'){dx=u.side?1:-1;dy=0}
 else if(backstep){dx=-dx;dy=-dy}
 else if(d<=u.range||u.order==='hold')dx=dy=0
 if(u.order!=='hold'){
 for(const b of units)if(b!==u&&active(b)){
 const r=distance(u,b)||1,space=b.side===u.side?108:72
 if(r<space){dx+=(u.x-b.x)/r*(space-r)/20;dy+=(u.y-b.y)/r*(space-r)/20}
 }
 }
 const step=dt*u.pace/Math.max(1,Math.hypot(dx,dy))
 const x=bound(u.x+dx*step,58,942),y=bound(u.y+dy*step,95,392)
 u.walking=Math.abs(x-u.x)+Math.abs(y-u.y)>.02;u.x=x;u.y=y
 u.face=u.order==='retreat'?-1:(Math.sign(v.x-u.x)||u.face)
 if(u.leader&&!u.horn&&time>4){
 u.horn=true;for(const ally of units)if(ally.side&&active(ally)&&distance(u,ally)<220)ally.morale=Math.min(100,ally.morale+20)
 }
 if(d>u.range+1||u.next>time||u.order==='retreat')return
 const first=u.fired<0
 u.fired=time;u.next=time+u.period
 let power=u.hit*(u.wolf&&first?2:1)
 if(u.ranged&&d<105)power*=.5
 const n=countAlive(u)
 for(let i=0;i<n;i++){
 if(u.ranged)shots.push({u,v,power,t:time+i*.016,x:u.x-u.face*Math.floor(i/4)*26,y:u.y+(i%4-1.5)*22-16,flight:Math.max(.16,d/(u.w===6?850:570))})
 else hits.push({u,v,power})
 }
}
function step(dt){
 time+=dt
 if(finalAt===null&&time>119.99999)time=120
 for(const u of units)if(u.fled||u.recovering)regroup(u,dt)
 if(finalAt!==null){
 events=events.filter(e=>time-e.t<.72)
 if(units.every(u=>!escaping(u)))finish()
 return
 }
 const hits=[]
 for(const u of units)act(u,dt,hits)
 shots=shots.filter(s=>{if(!active(s.v))return false;if(time<s.t+s.flight)return true;hits.push(s);return false})
 for(const h of hits)wound(h.u,h.v,h.power)
 events=events.filter(e=>time-e.t<.72)
 const alive=[0,1].map(s=>units.some(u=>u.side===s&&active(u)))
 if(!alive[0]||!alive[1]||time>=120){
 finalAt=time;outcome=alive;shots=[];for(const u of units)if(!u.fled)u.walking=false
 if(units.every(u=>!escaping(u)))finish()
 }
}
let outcome
function escaping(u){return u.fled}
function finish(){
 const alive=outcome
 phase='end';events=[];ui()
 $('#verdict').textContent=(alive[0]===alive[1]?'Ничья':alive[0]?'Дубравное победило':'Победа противника')+' · '+finalAt.toFixed(1)+' с'
 $('#report').innerHTML='<table><tr><th>Отряд</th><th>Потери</th><th>Урон</th><th>Убито</th><th>Мораль</th><th>Опыт отряда</th><th>На бойца</th><th>Уровень</th></tr>'+units.map(u=>'<tr><td style="color:'+(u.side?'#ffa88c':'#9fcfff')+'">'+u.id+' · '+u.name+(u.routed?' · отступали':'')+'</td><td>'+(u.n-countAlive(u))+' / '+u.n+'</td><td>'+u.damage+'</td><td>'+u.kills+'</td><td>'+u.morale+'</td><td>'+u.pool+' (+'+battleXP(u.damage)+')</td><td>'+u.xp+'</td><td>'+(u.rank!==u.startRank?'↑ ':'')+u.rank.name+'</td></tr>').join('')+'</table><p>Выжившие в бежавших отрядах не входят в потери. «Сохранить опыт и пополнить» возвращает обе армии к исходной численности. Новобранцы приходят с нулевым опытом. Общий опыт отряда сохраняется в браузере. Повтор боя возвращает исходные настройки.</p>'
 dialog.showModal()
}
function enemySprite(m){
 const {x,y,u,id}=m
 const cuts=[[0,390,850,1210,1693,2172],[0,367,784,1265,1719,2172],[0,400,839,1295,1710,2172]][u.f]
 const start=cuts[u.k],width=cuts[u.k+1]-start
 const walk=u.walking?Math.sin(time*(u.fled?21:12)+id*.5):0
 const strike=Math.sin(Math.PI*clamp((time-u.fired)/.34))
 const h=u.wolf?58:u.f===0?47:57
 c.save();c.translate(x+u.face*strike*7,y-Math.abs(walk)*2);c.scale(-u.face,1);c.rotate(walk*(u.fled?.1:.045)-.12*strike+(u.fled?-.17:0))
 c.drawImage(atlases[u.f],start,0,width,724,-width*h/1448,-h,width*h/724,h);c.restore()
}
function draw(){
 c.drawImage(field,0,0,1000,450)
 if(phase==='setup'){
 c.strokeStyle='#fff2bf9a';c.setLineDash([6,7]);c.beginPath();c.moveTo(500,0);c.lineTo(500,450);c.stroke();c.setLineDash([])
 }
 let men=[]
 for(const u of units){
 if(!countAlive(u))continue
 const n=countAlive(u),rows=Math.ceil(n/4),gap=u.gap*.43
 if(!u.fled&&u===get(focus)){
 c.fillStyle='#ffec9733';c.strokeStyle='#ffe28d';c.lineWidth=2;c.beginPath();c.ellipse(u.x,u.y+5,57,51,0,0,tau);c.fill();c.stroke()
 }
 let k=0
 for(let r=0;r<rows;r++){
 const size=Math.floor(n/rows)+(r<n%rows?1:0)
 for(let j=0;j<size;j++){
 const col=j-(size-1)/2
 let x=u.x+u.face*((rows-1)/2-r)*gap+col*6,y=u.y+col*24+(r-(rows-1)/2)*6
 if(u.fled){
 const elapsed=time-u.escape,spread=Math.min(1,elapsed*4,Math.hypot(u.edgeX-u.x,u.edgeY-u.y)/85)
 x+=Math.sin(k*2.5)*spread*17
 y+=Math.sin(k*4.7+u.index+1)*spread*23
 c.fillStyle='#dcc78366'
 for(let d=0;d<3;d++){
 const f=(elapsed*3+k*.38+d/3)%1
 c.beginPath();c.ellipse(x-u.face*f*31,y-5*f,2+5*f,1+3*f,0,0,tau);c.fill()
 }
 }
 men.push({x,y,u,id:k++,side:u.face,depth:1,scale:.39,walking:u.walking&&finalAt===null||u.fled})
 c.fillStyle='#25331e77';c.beginPath();c.ellipse(x,y,15,4,0,0,tau);c.fill()
 }
 }
 }
 for(const m of men.sort((a,b)=>a.y-b.y))m.u.side?enemySprite(m):soldier(m)
 for(const u of units)if(countAlive(u)){
 c.save();c.translate(u.x,u.y-97);c.fillStyle=colors[u.side];c.beginPath();c.roundRect(-40,-3,80,25,6);c.fill()
 c.font='bold 15px system-ui';c.fillStyle='#fff';c.textAlign='center';c.fillText(u.fled?'Бегство':u.recovering?'♥ '+u.morale+' / '+u.initialMorale:u.id+' · '+countAlive(u),0,12)
 c.fillStyle='#172526';c.fillRect(-34,15,68,4);c.fillStyle='#aff19b';c.fillRect(-34,15,68*(u.recovering?u.morale/u.initialMorale:health(u)/(u.per*u.n)),4);c.restore()
 }
 for(const s of shots){
 const t=(time-s.t)/s.flight;if(t<0)continue
 const dx=s.v.x-s.x,dy=s.v.y-18-s.y,h=s.u.w===6?12:45
 c.save();c.translate(s.x+t*dx,s.y+t*dy-4*h*t*(1-t));c.rotate(Math.atan2(dy-4*h*(1-2*t),dx));c.fillStyle='#512e17';c.fillRect(-18,-1,18,2);c.fillStyle='#fff2c2';c.fill(new Path2D('M3 0L-4 -3V3Z'));c.restore()
 }
 for(const e of events){
 c.save();c.translate(e.v.x,e.v.y-27-57*(time-e.t));c.font='bold 20px system-ui';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#651f12';c.fillStyle='#fff4b0'
 const txt=e.v.fled?'Бегство':'−'+e.d;c.strokeText(txt,0,0);c.fillText(txt,0,0);c.restore()
 }
}
let refreshed=0
function loop(now){
 if(phase==='running'){
 carry+=Math.min(.15,(now-last)/1000)*speed
 while(carry>=1/60&&phase==='running'){step(1/60);carry-=1/60}
 if(now-refreshed>150){update();refreshed=now}
 }
 if(phase==='end'&&units.some(u=>u.recovering)){
 for(const u of units)if(u.recovering)regroup(u,Math.min(.15,(now-last)/1000)*speed)
 update()
 }
 last=now;draw();requestAnimationFrame(loop)
}
$('#rules').innerHTML='<table><tr><th>Уровень</th><th>Опыт на бойца</th><th>Мораль</th><th>Урон</th><th>Броня</th></tr>'+experienceRanks.map(v=>'<tr><td>'+v.name+'</td><td>от '+v.min+'</td><td>+'+v.pct+'%</td><td>+'+v.attack+'</td><td>+'+v.guard+'</td></tr>').join('')+'</table><p>1 снятый HP = 1 очко опыта. Увеличение численности добавляет бойцов без опыта, общий опыт сохраняется. Делим опыт на начальную численность отряда. Уровень меняется сразу. При 20% начальной морали или ниже бойцы бегут к своему краю и восстанавливают 10 морали в секунду. Затем держат позицию. Если вся сторона выбыла, бой окончен.</p><p>Дубравное · 100 HP, 1 урона и 50 морали. Бонус морали применяется после доспехов. Броня снижает урон по формуле 100 / (100 + броня × K). Для топора и арбалета K = 3, для остальных K = 5.</p>'
Promise.all([front,archers,...atlases].map(img=>img.decode())).then(()=>{
 terrain();field.width=2000;field.height=900;field.getContext('2d').drawImage(c.canvas,0,0)
 ready=true;prepare();requestAnimationFrame(loop)
}).catch(err=>{$('#hint').textContent='Не удалось загрузить полигон. '+err.message})
