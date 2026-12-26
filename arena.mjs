import http from 'node:http'
import {WebSocketServer} from 'ws'
import fs from 'node:fs'
import {blocks as defaults,inside,weapons,hats,colors} from './shared.mjs'
const levelFile=new URL('./arenas.json',import.meta.url)
const layout=fs.existsSync(levelFile)?JSON.parse(fs.readFileSync(levelFile)):null
const blocks=m=>layout?.maps[m].boxes.map(b=>b.values)??defaults(m)
const rooms=new Map()
const server=http.createServer((req,res)=>res.end('Monki arena online'))
const wss=new WebSocketServer({server,maxPayload:2048,path:'/arena',perMessageDeflate:false})
let seq=0
const vec=a=>Array.isArray(a)&&a.length===3&&a.every(x=>Number.isFinite(x)&&Math.abs(x)<100)
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
function spawn(p){
 let a=p.id*2.4+Math.random()
 p.pos=[Math.sin(a)*15,1.6,Math.cos(a)*15]
 p.hp=p.big?240:100;p.life=(p.life||0)+1;p.safe=Date.now()+1800;p.wound=0
}
function round(r){
 r.end=Date.now()+180000
 let ids=[...r.users.keys()].filter(i=>i!==r.giant)
 r.giant=r.mode===1?(ids[Math.floor(Math.random()*ids.length)]||r.users.keys().next().value):0
 r.carrier=0;r.cargo=[0,1,0];r.tick=0
 for(let p of r.users.values()){p.big=false;p.score=0;spawn(p)}
 r.shots=[]
 r.dummy={id:0,pos:[0,1.6,9],hp:100,safe:0,hat:10,color:1,yaw:Math.PI,item:0}
 if(r.users.size===1)r.users.values().next().value.pos=[0,1.6,14]
}
function damage(r,p,s,n,bomb){
 if(p.safe>Date.now())return
 p.hp-=n
 if(bomb)p.wound=p.hp<=0?2:1
 r.fx.push([p.pos,p.wound])
 if(p.hp<=0&&p.id===0){p.hp=100;p.wound=0;return}
 if(p.hp<=0){
 if(r.mode!==2)s.score++
 if(r.carrier===p.id){r.carrier=0;r.cargo=[p.pos[0],Math.max(1,p.pos[1]-.5),p.pos[2]]}
 p.big=false;spawn(p)}
}
wss.on('connection',ws=>{
 let r,p,last=0,windowStart=0,count=0
 const timer=setInterval(()=>{if(!p||Date.now()-last>30000)ws.terminate()},35000)
 ws.on("error",()=>ws.terminate())
 ws.on('message',raw=>{
 let a
 if(Date.now()-windowStart>1000){count=0;windowStart=Date.now()}
 if(++count>100)return ws.terminate()
 try{a=JSON.parse(raw)}catch{return}
 if(!a)return
 if(!p){
 if(typeof a.room!=='string'||!/^[A-Z0-9]{1,10}$/.test(a.room)||![0,1,2].includes(a.map)||![0,1,2].includes(a.mode))return ws.close()
 r=rooms.get(a.room)
 if(!r&&rooms.size>=100)return ws.close()
 if(!r)rooms.set(a.room,r={name:a.room,users:new Map(),mode:a.mode,map:a.map,b:blocks(a.map),shots:[],fx:[]})
 if(r.users.size>=8)return ws.close(1008,'Room full')
 p={id:++seq,big:false,score:0,item:0,hat:0,color:0,yaw:0}
 ws.roomRef=r;ws.player=p;r.users.set(p.id,p);spawn(p)
 if(r.users.size===1)round(r)
 ws.send(JSON.stringify({id:p.id,map:r.map,mode:r.mode}))
 return
 }
 let t=Date.now()
 if(a.life!==p.life)return
 if(typeof a.voice==='string'){
 if(!last||t-(ws.lastVoice||0)<25||a.voice.length!==1708||!/^[A-Za-z0-9+/]{1707}=$/.test(a.voice))return
 ws.lastVoice=t
 const frame=JSON.stringify({speaker:p.id,voice:a.voice})
 for(const other of wss.clients)if(other!==ws&&other.roomRef===r&&other.player.hear&&other.bufferedAmount<16384&&dist(p.pos,other.player.pos)<12)other.send(frame)
 return
 }
 if(Number.isInteger(a.item)&&weapons[a.item])p.item=a.item
 if(vec(a.pos)&&t-last>=10&&Math.abs(a.pos[0])<18&&Math.abs(a.pos[2])<18&&a.pos[1]>0&&a.pos[1]<24){
 last=t;p.pos=a.pos;p.hear=a.hear===true
 if(vec(a.aim))p.aim=a.aim
 if(Number.isFinite(a.yaw))p.yaw=a.yaw
 if(vec(a.left)&&vec(a.right)){p.left=a.left;p.right=a.right}
 for(let [k,v] of Object.entries({item:weapons,hat:hats,color:colors}))if(Number.isInteger(a[k])&&v[a[k]]!==undefined)p[k]=a[k]
 }
 if(a.shift&&p.id===r.giant&&!(p.shift>t)){
 p.shift=t+1500;p.big=!p.big;p.hp=Math.ceil(p.hp*(p.big?2.4:1/2.4))
 }
 if(vec(a.fire)&&!(p.cool>t)&&(p.item<5||p.item>=9)){
 let i=p.item,d=a.fire,l=Math.hypot(...d)
 if(l<.1)return
 p.cool=t+(i===9?800:i===10?1200:[220,440,950,1800,850][i])
 let o=vec(a.origin)&&dist(a.origin,p.pos)<(p.big?3:1.6)?a.origin:p.pos
 for(let k=0;k<(i===9?6:1);k++){
 let v=d.map((x,j)=>(x/l+(i===9&&k>0?.15*Math.sin(k*1.257+j*2.09):0))*(i===9?29:i===10?65:[28,30,13,7,26][i]))
 r.shots.push({o:[...o],v,i,s:p,ttl:i===9?.38:i===10?.85:[1.4,.08,1.5,2,.11][i]*(p.big&&[1,4].includes(i)?1.8:1)})
 }
 }
 })
 ws.on('close',()=>{clearInterval(timer);if(!p)return;r.users.delete(p.id);r.shots=r.shots.filter(q=>q.s!==p);if(r.carrier===p.id){r.carrier=0;r.cargo=[0,1,0]}if(!r.users.size)rooms.delete(r.name);else if(r.giant===p.id)round(r)})
})
setInterval(()=>{
 for(let r of rooms.values()){
 if(Date.now()>r.end){r.map=(r.map+1)%3;r.b=blocks(r.map);round(r)}
 let targets=[...r.users.values()]
 if(r.mode===2){
 if(!r.carrier){
 let holder=targets.find(p=>dist(p.pos,r.cargo)<1.65&&p.safe<Date.now())
 if(holder){r.carrier=holder.id;r.tick=Date.now()+1000}
 }
 let holder=r.users.get(r.carrier)
 if(holder){r.cargo=[holder.pos[0],holder.pos[1]+.83,holder.pos[2]];if(Date.now()>=r.tick){holder.score++;r.tick+=1000}}
 }
 if(targets.length===1)targets.push(r.dummy)
 r.shots=r.shots.filter(q=>{
 let {o,v,i,s}=q,bomb=i===2||i===3
 for(let k=0;k<4;k++){
 q.ttl-=.0125
 if(bomb)v[1]-=.15
 for(let j of [0,2,1]){
 o[j]+=v[j]*.0125
 if(r.b.some(b=>inside(o,b,.06))){o[j]-=v[j]*.0125;if(!bomb)return false;v[j]*=i===2?-.45:0}
 }
 if(!bomb)for(let p of targets){
 if(p!==s&&dist(o,[p.pos[0],p.pos[1]-(p.big?1:.45),p.pos[2]])<(p.big?1.55:.86)+([1,4].includes(i)?.45:0)){
 damage(r,p,s,(i===0?20:i===1?45:i===9?11:i===10?75:65)*(s.big?1.5:1),false);return false
 }}
 if(q.ttl<=0){
 if(bomb){
 r.fx.push([o,3])
 for(let p of targets)if(p!==s&&dist(o,p.pos)<(i===2?4:6))damage(r,p,s,i===2?60:105,true)
 }
 return false
 }
 }
 return true
 })
 let data=JSON.stringify({players:targets,mode:r.mode,carrier:r.carrier,cargo:r.mode===2?r.cargo:null,online:r.users.size,map:r.map,giant:r.giant,time:Math.ceil((r.end-Date.now())/1000),fx:r.fx.map(([pos,type])=>({pos,type})),shots:r.shots.map(q=>({pos:q.o,type:q.i}))})
 r.fx=[]
 for(let ws of wss.clients)if(ws.roomRef===r&&ws.bufferedAmount<65536)ws.send(data)
 }
},50)
server.listen(Number(process.env.PORT)||27841,'0.0.0.0',()=>console.log('Monki arena ready'))

