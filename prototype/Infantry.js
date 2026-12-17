const weapons=[
 ['Без оружия',[],0,0],['Дубина',[0,0,1],2,2],['Копьё',[1,0,1,0,1,1],4,15],['Топор',[2,0,1,0,2,2],6,15],['Меч',[3,0,0,0,2,3],8,15],["Лук",[1,0,2,0,1],5,2],["Арбалет",[3,0,2,0,2,2],9,15]];
const armor=[
 ['Без доспехов',[],0,0,0,0],['I · Деревянный щит',[1,0,2],2,0,0,0],
 ['II · Щит и кожаный доспех',[3,0,2,0,1,1,2],4,0,0,0],
 ['III · Щит, кольчуга и шлем',[5,0,1,0,3,3,1],7,5,10,30],
 ['IV · Полный доспех пехотинца',[10,0,2,0,5,5,2],10,10,20,60]];

const stances=[
 ['Разомкнутый',82,3,0,'+3 к урону'],
 ['Обычный',70,0,0,'Без бонуса'],
 ['Сомкнутый',60,0,5,'+5 к защите']
];
const experienceRanks=[
 {min:0,name:'Новичок',pct:0,attack:0,guard:0},
 {min:150,name:'Опытный',pct:5,attack:1,guard:0},
 {min:450,name:'Бывалый',pct:10,attack:2,guard:2},
 {min:900,name:'Гвардия',pct:15,attack:3,guard:3},
 {min:1500,name:'Элита',pct:25,attack:5,guard:5}
]
function squadPool(u){return (u.xp||0)*u.n+(u.remainder||0)}
function setPool(u,total){
 u.xp=Math.floor(total/u.n)
 u.remainder=total%u.n
}
function reinforceSquad(u,size){
 const total=squadPool(u)
 u.n=size;setPool(u,total)
}
function trainSquad(u){
 const old=squadPool(u),gain=Math.max(0,Math.min(10*u.n,experienceRanks[1].min*u.n-old))
 if(gain)setPool(u,old+gain)
 return gain
}
function rankFor(xp){return experienceRanks.findLast(r=>xp>=r.min)}
function rankedStats(hit,def,morale,xp){
 const rank=rankFor(xp)
 return {rank,hit:hit+rank.attack,def:def+rank.guard,morale:Math.min(100,Math.round(morale*(100+rank.pct)/100))}
}
function trainedInfantry(u){
 const base=infantry(u),a=bodyArmor(u)
 const stats=rankedStats(base.hit,base.def,(u.morale??50)+a[4],u.xp??0)
 return {...base,...stats,per:100+a[3],totalHit:stats.hit*u.n,totalDef:stats.def*u.n}
}
function infantry(u){
 const [,gap,attack,guard]=stances[u.stance??1];
 const hit=1+weapons[u.w??0][2]+attack,def=bodyArmor(u)[2]+guard;
 return {gap,hit,def,totalHit:hit*u.n,totalDef:def*u.n}
}
function grip(a,rear){
 const px=(rear?[308,318,331,338,346]:[79,84,81,82,85])[a];
 const py=(rear?[427,427,432,433,433]:[417,417,424,431,427])[a];
 return [px*96/434-48,py*160/724-141,rear?10:-14]
}
function armLayer(type,paint,rear=false){
 if(!type)return;
 const wood=['#532c18','#c18a47','#784422'],steel=['#768296','#f8f4da','#8696a7','#46566a'],gold=['#875221','#ffe597','#af712d'];
 const bottom=rear?12:type===2?36:16,top=[0,40,72,52,13][type];
 // Leave the sprite's original fingers visible between the two ends of the grip.
 paint('M-2 5Q0 6 2 5V'+bottom+'h-4Z',...wood);
 paint('M-2 -4Q0 -5 2 -4V-'+top+'h-4Z',...wood);
 if(type===1){
 paint('M-3 -17L-8 -47L-5 -54H5L8 -47L3 -17Z',...wood);
 paint('M-7 -42H7V-38H-7ZM-5 -26H5V-23H-5Z',...steel)
 }else if(type===2){
 paint('M-3 -68V-78L-6 -82L0 -107L6 -82L3 -78V-68Z',...steel);
 paint('M-3 -65H3V-61H-3Z',...gold)
 }else if(type===3){
 paint('M5 -49L-4 -49Q-11 -49 -16 -56Q-25 -44 -18 -31Q-11 -40 -4 -40H5Z',...steel);
 paint('M-3 -50H3V-39H-3Z',...gold)
 }else{
 paint('M-5 -14L-4 -62L0 -74L4 -62L5 -14Z',...steel);
 paint('M-13 -11L-12 -15H12L13 -11L0 -12Z'+(rear?'':'M-3 14H3L4 19L0 22L-4 19Z'),...gold)
 }

}
function heldWeapon(u){
 if(!u.w)return '';
 let [x,y,angle]=grip(u.a,false),paths='';
 armLayer(u.w,(d,...colors)=>{paths+='<path stroke="#392318" stroke-width="1" fill="'+colors[1]+'" d="'+d+'"/>'});
 return '<g transform="scale(.48) translate('+x+' '+(y-2)+') rotate('+angle+')" stroke-linejoin="round">'+paths+'</g>'
}
function bodyArmor(u){
 const item=armor[u.a];
 if(!(u.w>=5)||!u.a)return item;
 const [name,cost,def,...rest]=item;
 return [['','I · Щит недоступен','II · Кожаный доспех','III · Кольчуга и шлем','IV · Полные латы'][u.a],
 cost.map((v,j)=>Math.max(0,v-(armor[1][1][j]||0))),Math.max(0,def-2),...rest]
}
function bowParts(w,pull=1,loaded=true){
 const wood='#a26029',steel='#b5c5c7',line='#392312',gold='#edbb5d';
 const parts=[],add=(d,fill='none',stroke=line,width=1)=>parts.push([d,fill,stroke,width]);
 if(w===5){
 const tip=15+pull*5;
 add('M'+tip+' -45 L'+(tip+pull*14)+' 6 L'+(tip-5)+' 47','none','#f9edbe',1.3);
 add('M'+tip+' -45 Q-15 0 '+(tip-5)+' 47','none',line,5);
 add('M'+tip+' -45 Q-15 0 '+(tip-5)+' 47','none',wood,2.8);
 add('M-3 -8H3V7H-3Z',gold);
 }else{
 add('M-6 -23 L'+(10+pull*21)+' 5 L-20 24','none','#eaddba',1.6);
 add('M-12 1L40 6L39 15L27 11L-12 6Z',wood);
 add('M-6 -23Q-3 1 -20 24Q-9 2 -11 -22Z',steel);
 add('M-13 -1L-6 0L-7 8L-14 7Z',gold)
 }
 if(loaded){
 add('M-19 -2L'+(w===5?34:30)+' 6','none',line,3);
 add('M-19 -2L'+(w===5?34:30)+' 6','none','#efc789',1.5);
 add('M-24 -3L-16 -5L-17 2Z',steel)
 }
 return parts
}
function bowX(a){return [-27,-29,-31,-32,-34][a]}
function archerSVG(u,x,y){
 const paths=bowParts(u.w).map(([d,f,s,w])=>'<path d="'+d+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'"/>').join('');
 return '<g transform="translate('+x+' '+y+') scale(.48)"><ellipse rx="38" ry="10" fill="#11201477"/><svg x="-45" y="-138" width="90" height="150" viewBox="'+u.a*307.2+' 0 307.2 512" overflow="hidden"><image href="Archers.png" width="1536" height="1024"/></svg><g transform="translate('+bowX(u.a)+' -63)">'+paths+'</g></g>'
}
