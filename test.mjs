import WebSocket from 'ws'
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
const remote=process.env.ARENA
const proc=remote?null:spawn(process.execPath,['arena.mjs'],{env:{...process.env,PORT:27849}})
const clients=[]
async function join(room,mode=1){
 const ws=new WebSocket((remote||'ws://127.0.0.1:27849')+'/arena')
 clients.push(ws)
 ws.on('message',raw=>{let s=JSON.parse(raw);if(s.voice)ws.frames=(ws.frames||0)+1;else if(s.id)ws.id=s.id;else ws.state=s})
 await once(ws,'open')
 ws.send(JSON.stringify({room,map:0,mode}))
 return ws
}
async function until(condition){
 for(let i=0;i<150;i++){if(condition())return;await wait(50)}
 assert.fail('Timed out waiting for arena state')
}
try{
 if(proc)await once(proc.stdout,'data')
 let code='M'+Math.floor(Math.random()*1e7)
 let one=await join(code)
 await until(()=>one.state?.online===1)
 let two=await join(code),three=await join(code+'A')
 await until(()=>one.state?.online===2&&two.state?.online===2&&three.state?.online===1)
 assert.equal(one.state.giant,one.id)
 assert.equal(two.state.giant,one.id)
 assert.equal(three.state.giant,three.id)
 console.log('Two players together, third isolated')
 const send=(ws,obj)=>ws.send(JSON.stringify({life:ws.state.players.find(x=>x.id===ws.id).life,...obj}))
 send(two,{shift:true,pos:[0,1.6,9]})
 send(one,{shift:true,pos:[0,1.6,14]})
 await until(()=>two.state.players.find(p=>p.id===one.id)?.big)
 assert.equal(two.state.players.find(p=>p.id===two.id).big,false)
 console.log('Only the selected Giant shifted')
 let courier=await join(code+'B',2)
 await until(()=>courier.state?.mode===2)
 send(courier,{pos:[0,1.6,0]})
 send(two,{pos:[0,1.6,9],hear:true})
 send(three,{pos:[0,1.6,9],hear:true})
 await wait(140)
 const voice=Buffer.alloc(1280,1).toString('base64')
 send(one,{voice})
 await until(()=>two.frames===1)
 assert.equal(three.frames,undefined)
 assert.equal(one.frames,undefined)
 send(two,{pos:[0,1.6,-14],hear:true})
 await wait(120)
 send(one,{voice})
 await wait(120)
 assert.equal(two.frames,1)
 send(two,{pos:[0,1.6,9],hear:false})
 await wait(120)
 send(one,{voice})
 await wait(120)
 assert.equal(two.frames,1)
 console.log('Proximity, room isolation, mute and no self echo passed')
 await until(()=>courier.state.carrier===courier.id&&courier.state.players[0].score>=1)
 console.log('Hot Cargo claimed and scored')
 send(one,{item:0,fire:[0,0,-1],pos:[0,1.6,14],origin:[0,1.6,14]})
 await until(()=>two.state.players.find(p=>p.id===two.id)?.hp===70)
 console.log('Damage replicated')
 await wait(300)
 send(one,{item:9,fire:[0,0,-1],pos:[0,1.6,14],origin:[0,1.6,14]})
 await until(()=>two.state.shots.some(s=>s.type===9)||two.state.players.find(p=>p.id===two.id)?.hp!==70)
 console.log('Scattergun fired')
 one.close()
 await until(()=>two.state.giant===two.id)
 console.log('Giant reassigned')
}finally{for(let ws of clients)ws.terminate();proc?.kill()}

