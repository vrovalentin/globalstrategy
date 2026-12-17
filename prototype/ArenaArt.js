const c=document.querySelector('canvas').getContext('2d'),front=new Image(),back=new Image();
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
const clamp=x=>Math.max(0,Math.min(1,x)),tau=2*Math.PI;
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
 const phase=time*(u.fled?21:11)+id*.37,step=walking?Math.sin(phase):0;
 const strike=ranged?0:Math.sin(Math.PI*clamp((time-u.fired-id*.008)/.37));
 const recoil=clamp(1-(time-u.hitAt)*6);
 const img=ranged?archers:rear?back:front;
 const sx=ranged?307.2:434.4,sy=ranged?512:724,sw=ranged?90:96,sh=ranged?150:160,top=ranged?-138:-141;
 c.save();c.translate(x,y);c.scale(-side*scale,scale);
 const sprite=()=>c.drawImage(img,Math.round(u.a*sx),rear&&ranged?512:0,Math.floor(sx),sy,-sw/2,top,sw,sh);
 if(walking){
 for(let foot of [-1,1]){
 c.save();c.beginPath();c.rect(foot<0?-55:0,-33,55,60);c.clip();
 const stride=step*foot;
 c.translate(foot*17,-32);c.rotate(stride*(u.fled?.48:.29));c.translate(-foot*17,32-6*Math.max(0,foot*Math.cos(phase)));
 c.beginPath();c.rect(foot<0?-55:0,-42,55,68);c.clip();
 sprite();c.restore()
 }
 c.beginPath();c.rect(-100,-190,220,160);c.clip()
 }
 c.translate(recoil*7-strike*9,walking?-Math.abs(step)*3:0);
 c.rotate((u.fled?-.17:0)+.055*recoil-.07*strike);
 const wind=clamp(1-(u.next-time)/.7);
 if(ranged&&rear)bow(u,true,wind,true);
 if(!ranged&&rear)weapon(u.w,depth,u.a,strike);
 sprite();
 if(rear&&!ranged&&u.w)rearGrip(u.a,u.w);
 if(ranged&&!rear)bow(u,false,wind,wind>.2);
 if(!ranged&&!rear)weapon(u.w,depth,u.a,strike);
 c.restore()
}
