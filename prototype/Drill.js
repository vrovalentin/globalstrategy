const c=document.querySelector('canvas').getContext('2d'),front=new Image(),back=new Image();
const groups=[...document.querySelectorAll('nav')],choice=[3,1,5,3];
front.src='Squad.png';back.src='Squad-back.png';
c.scale(2,2);
function weapon(type,depth,a,swing=0){
 if(!type)return;
 c.save();
 const [x,y,angle]=grip(a,depth<0);c.translate(x,y);c.rotate(angle*Math.PI/180-swing*1.32);
 c.lineJoin='round';c.lineWidth=1.6;c.strokeStyle='#312318';
 function paint(path,...colors){
 const g=c.createLinearGradient(-5,0,5,0);
 colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
 const shape=new Path2D(path);c.fillStyle=g;c.stroke(shape);c.fill(shape)
 }
 armLayer(type,paint,depth<0);
 c.restore()
}
function rearGrip(a,type){
 const [x,y,angle]=grip(a,true),steel=a===4;
 c.save();c.translate(x,y);
 c.lineJoin='round';c.lineCap='round';
 const edge=steel?'#292328':'#542608';
 function detail(d,fill,width=.7){
 const path=new Path2D(d);c.lineWidth=width;c.strokeStyle=edge;
 if(fill){c.fillStyle=fill;c.fill(path)}c.stroke(path)
 }
 // The short exposed end follows the shaft, while the fingers stay upright.
 c.save();c.rotate(angle*Math.PI/180);
 detail('M-1.9 4H1.9V11.8H-1.9Z','#925225');
 detail('M-1 7V11','#dfac66',.25);
 if(type===4)detail('M-2.4 10H2.4L2.7 12L0 13.4L-2.7 12Z','#e4b756');
 c.restore();
 const skin=c.createRadialGradient(1,-3,1,0,0,8);
 (steel?['#fff4d6','#a69e94','#50484a']:['#ffcc80','#d88943','#803c16']).forEach((v,i)=>skin.addColorStop(i*.5,v));
 detail('M-5 -4Q-5 -6 -2 -6L4 -6Q6 -5 6 -2L5.6 4Q5 7 2 7L-3 6Q-6 5 -6 2Z',skin,1);
 for(const [dy,len] of [[-2.5,4],[.7,4],[3.7,3]]){
 detail('M-5.6 '+dy+'q1.4 .9 '+len+' .4',null,.57)
 }
 detail('M4 -5Q2 -7 -3 -6Q-6 -5 -5 -3Q-4 -2 -1 -3L1 -2',skin,.75);
 c.restore()
}
function terrain(){
 const grass=c.createRadialGradient(495,190,50,500,220,580);
 grass.addColorStop(0,'#adc075');grass.addColorStop(.7,'#899f5d');grass.addColorStop(1,'#536940');c.fillStyle=grass;c.fillRect(0,0,1000,450);
 let seed=233;function rnd(){seed=seed*16807%2147483647;return seed/2147483647}
 for(let i=0;i<9500;i++){
 let x=rnd()*1000,y=rnd()*450;c.fillStyle=i%2?'#394b2016':'#fff6b51c';c.fillRect(x,y,rnd()*7,2);
 if(i%27===0){c.fillStyle='#45592555';c.beginPath();c.moveTo(x,y);c.lineTo(x-4,y-6);c.lineTo(x+1,y-2);c.lineTo(x+5,y-8);c.lineTo(x+3,y);c.fill()}
 }
 c.strokeStyle='#fff8cc29';c.beginPath();
 for(let i=-5;i<13;i++)for(let d of [-1,1]){c.moveTo(i*150,0);c.lineTo(i*150+d*900,450)}c.stroke();
}
const archers=new Image(),enemy=new Image(),field=document.createElement('canvas');
archers.src='Archers.png';
const controls=[...document.querySelectorAll('#play button')],cards=[...document.querySelectorAll('article')],note=document.querySelector('#status');
const clamp=x=>Math.max(0,Math.min(1,x)),tau=2*Math.PI;
let mode=0,time=0,last=0,paused=false,done=false,frame,units,shots=[],effects=[],contact;
function setup(next){
 mode=next;time=0;paused=done=false;last=0;shots=[];effects=[];cancelAnimationFrame(frame);
 const [dir,stance,w,a]=choice;
 const player={a,w,stance,n:8},foe=mode===2?{a:2,w:4,stance:1,n:12}:{...player,n:12};
 units=[player,foe].map((u,i)=>{
 const per=100+armor[u.a][3],max=per*u.n;
 return {...u,...infantry(u),per,max,hp:max,side:i,next:i?0.38:0,hitAt:-1};
 });
 contact=w>=5?9:4;
 document.querySelector('h1').textContent=['Смотр пехоты','На марше','Учебный бой'][mode];
 document.querySelector('#description').innerHTML='<strong>'+bodyArmor(player)[0]+'</strong><br>На бойца · '+units[0].per+' HP · Урон '+units[0].hit+' · Защита '+units[0].def;
 groups.forEach((nav,k)=>[...nav.children].forEach((b,i)=>{
 b.disabled=(k===0&&mode===2)||(k===3&&i===1&&w>=5);
 b.setAttribute('aria-pressed',!b.disabled&&i===choice[k])
 }));
 groups[0].parentElement.hidden=mode===2;
 groups[0].parentElement.style.display=mode===2?'none':'';
 controls.forEach((b,i)=>b.setAttribute('aria-pressed',i===mode));
 controls[3].disabled=!mode;controls[3].textContent='Пауза';
 note.textContent=['','Отработка шага','Сближение'][mode];
 units.forEach((u,i)=>{
 const card=cards[i];
 card.querySelector('strong').textContent=mode===2?(i?'II · Мечники':'I · '+weapons[w][0]):(i?'II · 12 бойцов':'I · 8 бойцов');
 card.querySelector('span').textContent=(mode===2?u.n+' чел.':(i+2)+' × 4')+'　Урон '+u.totalHit+' · Защита '+u.totalDef
 });
 render();if(mode)frame=requestAnimationFrame(tick)
}
function tick(now){
 if(last)time+=Math.min(.08,(now-last)/1000);
 last=now;render();
 if(!paused&&!done)frame=requestAnimationFrame(tick)
}
function bow(u,rear,pull,loaded){
 c.save();c.translate(bowX(u.a),rear?-69:-63);
 if(rear)c.rotate(.32);
 for(const [d,fill,stroke,width] of bowParts(u.w,pull,loaded)){
 const shape=new Path2D(d);c.fillStyle=fill;c.strokeStyle=stroke;c.lineWidth=width;
 if(fill!=='none')c.fill(shape);c.stroke(shape)
 }
 c.restore()
}
function soldier(m){
 const {u,x,y,side,depth,walking,scale,id}=m;
 const ranged=u.w>=5,rear=depth<0;
 const phase=time*11+id*.37,step=walking?Math.sin(phase):0;
 const strike=mode===2&&time>=contact?Math.max(0,Math.sin((time-contact-u.side*.38)*tau/.99-id*.09))**5:0;
 const recoil=clamp(1-(time-u.hitAt)*6);
 const img=ranged?archers:u.side&&mode===2?enemy:rear?back:front;
 const sx=ranged?307.2:434.4,sy=ranged?512:724,sw=ranged?90:96,sh=ranged?150:160,top=ranged?-138:-141;
 c.save();c.translate(x,y);c.scale(-side*scale,scale);
 const sprite=()=>c.drawImage(img,Math.round(u.a*sx),rear&&ranged?512:0,Math.floor(sx),sy,-sw/2,top,sw,sh);
 if(walking){
 for(let foot of [-1,1]){
 c.save();c.beginPath();c.rect(foot<0?-55:0,-33,55,60);c.clip();
 const stride=step*foot;
 c.translate(foot*17,-32);c.rotate(stride*.29);c.translate(-foot*17,32-6*Math.max(0,foot*Math.cos(phase)));
 c.beginPath();c.rect(foot<0?-55:0,-42,55,68);c.clip();
 sprite();c.restore()
 }
 c.beginPath();c.rect(-100,-190,220,160);c.clip()
 }
 c.translate(recoil*7-strike*9,walking?-Math.abs(step)*3:0);
 c.rotate(.055*recoil-.07*strike);
 const wind=clamp(1-(u.next-time)/.7);
 if(ranged&&rear)bow(u,true,wind,true);
 if(!ranged&&rear)weapon(u.w,depth,u.a,strike);
 sprite();
 if(rear&&!ranged&&u.w)rearGrip(u.a,u.w);
 if(ranged&&!rear)bow(u,false,mode===2?wind:1,mode!==2||wind>.2);
 if(!ranged&&!rear)weapon(u.w,depth,u.a,strike);
 c.restore()
}
function layout(u){
 const battle=mode===2,rows=u.n/4,side=battle?(u.side?-1:1):choice[0]%2?1:-1,depth=battle?1:choice[0]<2?-1:1;
 let cx=u.side?750:250,cy=277,scale=1,walking=mode===1;
 if(battle){
 scale=.72;const progress=clamp(time/contact);
 const distance=u.w>=5?98:327;
 cx=u.side?870-(656-(choice[2]>=5?98:327))*progress:130+distance*(u.w>=5?clamp(time/1.45):progress);
 walking=time<(u.w>=5?1.45:contact);
 if(choice[2]>=5)cx+=185*clamp((time-2)/(contact-2));
 cy=260
 }else if(walking){
 const offset=clamp(time/2.5)*2-1;
 cx+=side*offset*48;cy+=depth*offset*23;scale=.88
 }
 let men=[];
 for(let id=0;id<u.n;id++){
 const j=id%4-1.5,r=Math.floor(id/4);
 let x,y;
 if(battle){x=cx-side*r*u.gap*.73+j*9;y=cy+j*65-r*10}
 else {const b=((rows-1)/2-r)*u.gap;x=cx+scale*side*(b-j*74);y=cy+scale*depth*(j*74*.47+b*.55)}
 men.push({x,y,side,depth,scale,u,id,walking})
 }
 return men
}
function impact(u,damage,x,y){
 u.hp=Math.max(0,u.hp-damage);u.hitAt=time;
 effects.push({x,y,damage,at:time});
}
function combat(teams){
 for(const u of units){
 const other=units[1-u.side],ranged=u.w>=5;
 if(!u.hp||!other.hp)continue;
 const start=ranged?2.1:contact+.24+u.side*.38;
 if(!u.next||u.next<1)u.next=start;
 if(time<u.next)continue;
 const damage=Math.max(1,Math.round(u.hit*100/(100+other.def*5)));
 if(ranged){
 const cross=u.w===6;
 for(let i=0;i<u.n;i++){
 const m=teams[0][i],target=teams[1][i%4];
 const x=m.x+34,y=m.y-47,flight=Math.max(.18,(target.x-x)/(cross?1100:720));
 shots.push({x,y,start:time+i*.021,flight,cross,target:i%4,damage})
 }
 u.next+=cross?2.15:1.36
 }else{
 const m=teams[1-u.side][1];
 impact(other,u.n*damage,m.x,m.y-48);u.next+=.99
 }
 }
 shots=shots.filter(s=>{
 const t=(time-s.start)/s.flight,m=teams[1][s.target];
 if(t<0)return true;
 const dx=m.x-s.x,dy=m.y-47-s.y,h=(s.cross?.035:.15)*dx;
 const x=s.x+t*dx,y=s.y+t*dy-4*h*t*(1-t);
 if(t>=1){impact(units[1],s.damage,x,y);return false}
 c.save();c.translate(x,y);c.rotate(Math.atan2(dy-4*h*(1-2*t),dx));
 c.strokeStyle='#492a15';c.lineWidth=2.6;c.beginPath();c.moveTo(s.cross?-15:-28,0);c.lineTo(0,0);c.stroke();
 c.fillStyle='#f8f2ca';c.fill(new Path2D('M4 0L-4 -3V3Z'));c.restore();return true
 });
 effects=effects.filter(e=>{
 const age=time-e.at;if(age>.64)return false;
 c.save();c.globalAlpha=1-age/.64;c.translate(e.x,e.y);
 c.fillStyle='#ffda74';
 for(let i=0;i<7;i++){c.rotate(tau/7);c.fillRect(4+age*46,0,6,2)}
 c.font='bold 17px system-ui';c.fillStyle='#fff4c8';c.strokeStyle='#762617';c.lineWidth=3;
 c.strokeText('−'+e.damage,0,-14-age*50);c.fillText('−'+e.damage,0,-14-age*50);c.restore();return true
 });
 const end=units.find(u=>!u.hp||u.hp<=u.max*.55);
 let msg=time>=contact?'Ближний бой':time<2.1||choice[2]<5?'Сближение':time<units[0].next-(choice[2]===6?1.5:.8)?'Залп':'Перезарядка';
 if(end||time>contact+12){done=true;controls[3].disabled=true;msg=end?(end.side?'Победа первого отряда':'Победа мечников'):'Время вышло · ничья'}
 if(note.textContent!==msg)note.textContent=msg
}
function render(){
 if(mode===1||mode===2&&choice[2]>=5){
 const x=mode===2?185*clamp((time-2)/(contact-2)):(choice[0]%2?-1:1)*time*62,y=mode===2?0:(choice[0]<2?1:-1)*time*31;
 c.save();c.translate(x%1000,y%450);
 for(let i of [-1000,0,1000])for(let j of [-450,0,450])c.drawImage(field,i,j,1000,450);
 c.restore()
 }else c.drawImage(field,0,0,1000,450);
 const teams=units.map(layout),men=teams.flat().sort((a,b)=>a.y-b.y);
 for(const m of men){c.fillStyle='#29381775';c.beginPath();c.ellipse(m.x,m.y-3,39*m.scale,11*m.scale,0,0,7);c.fill()}
 for(const m of men)soldier(m);
 if(mode===2)combat(teams);
 units.forEach((u,i)=>{
 const label=cards[i].querySelector('b'),value=u.hp+' HP';
 if(label.textContent!==value)label.textContent=value;
 cards[i].style.setProperty('--life',mode===2?100*u.hp/u.max+'%':'0')
 })
}
Promise.all([front.decode(),back.decode(),archers.decode()]).then(()=>{
 terrain();field.width=2000;field.height=900;field.getContext('2d').drawImage(c.canvas,0,0);
 const red=document.createElement('canvas');red.width=front.width;red.height=front.height;
 const ctx=red.getContext('2d');ctx.drawImage(front,0,0);
 const pixels=ctx.getImageData(0,0,red.width,red.height),d=pixels.data;
 for(let i=0;i<d.length;i+=4)if(d[i+2]>d[i]*1.35){const blue=d[i+2];d[i+2]=d[i];d[i]=blue*1.3;d[i+1]*=.68}
 ctx.putImageData(pixels,0,0);enemy.src=red.toDataURL();
 groups.forEach((nav,k)=>[...nav.children].forEach((b,i)=>b.onclick=()=>{
 choice[k]=i;if(choice[2]>=5&&choice[3]===1)choice[3]=0;setup(mode)
 }));
 controls.forEach((b,i)=>b.onclick=()=>{
 if(i!==3)return setup(i===4?mode:i);
 paused=!paused;b.textContent=paused?'Продолжить':'Пауза';
 if(paused)cancelAnimationFrame(frame);else{last=0;frame=requestAnimationFrame(tick)}
 });
 setup(0)
})
