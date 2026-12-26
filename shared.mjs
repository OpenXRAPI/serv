export const weapons=['Pulse','Sword','Grenade','TNT','Hammer','Vape','Nicotine tin','Weed','Yart','Scattergun','Rail rifle']
export const hats=['Bare','Crown','Halo','Headphones','Horns','Top hat','Visor','Beanie','Antennae','Mohawk','Headband','Orbit']
export const colors=[0x89ff47,0xff5568,0x44deff,0xffbc30,0xaf81ff,0xff74ca,0xfef5ce,0x637591]
export const maps=['Canopy Clash','Lava Works','Polar Station']
export function blocks(m){
 const b=[[0,-.5,0,36,1,36]]
 for(let i=0;i<4;i++){
 let x=i%2?1:-1,z=i<2?1:-1
 b.push([x*8,1,z*8,4,2,4],[x*12,2,z*8,3,4,4],[x*6,.5,z*5,3,1,2])
 if(m===0)b.push([x*4,2,z*11,2,4,2])
 if(m===1)b.push([x*3,.8,z*3,5,1.6,2],[x*10,.6,z*2,4,1.2,3])
 if(m===2)b.push([x*5,1.5,z*3,2,3,6],[x*2,.6,z*9,3,1.2,5])
 }
 for(const s of [-1,1])b.push([18.5*s,3,0,1,6,38],[0,3,18.5*s,36,6,1])
 return b
}
export function inside(p,b,r=0){return Math.abs(p[0]-b[0])<b[3]/2+r&&Math.abs(p[1]-b[1])<b[4]/2+r&&Math.abs(p[2]-b[2])<b[5]/2+r}
