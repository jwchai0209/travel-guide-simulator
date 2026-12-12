import fs from 'node:fs'
const [,, kind]=process.argv
const SEA1='#0d3b4c',SEA2='#14607a',SEA3='#1b7f8e',CREAM='#fdf6e9',OR='#f4a259'
const box=(id,plane,b,tone,e={})=>({id,plane,box:b,tone,form:'flat',pattern:'none',role:'mass',...e})
const poly=(id,plane,o,tone,e={})=>({id,plane,outline:o,tone,form:'flat',pattern:'none',role:'mass',...e})
let shapes=[],lamps=[],regions
if(kind==='market'){
 shapes=[box('sky','sky',[0,0,1,0.5],SEA2,{unlit:true}),box('dusk','sky',[0,0.3,1,0.2],OR,{unlit:true}),
  poly('hill','far',[[0,0.45],[0.3,0.36],[0.6,0.42],[1,0.34],[1,0.6],[0,0.6]],SEA2),
  box('floor','play',[0,0.78,1,0.22],SEA1,{pattern:'boards',form:{kind:'plane',pitch:20,yaw:0,horizon:0.5}}),
  box('stall','play',[0.12,0.42,0.76,0.38],SEA1,{pattern:'boards'}),
  poly('awning','play',[[0.08,0.46],[0.2,0.28],[0.8,0.28],[0.92,0.46]],CREAM,{pattern:'courses',form:{kind:'plane',pitch:30,yaw:0,horizon:0.4}}),
  box('stripe1','play',[0.2,0.29,0.1,0.16],OR,{unlit:true}),box('stripe2','play',[0.5,0.29,0.1,0.16],OR,{unlit:true}),
  box('counter','play',[0.12,0.66,0.76,0.1],CREAM,{pattern:'boards'}),
  poly('fish1','play',[[0.2,0.62],[0.3,0.58],[0.4,0.62],[0.3,0.66]],SEA3,{form:'relief'}),
  poly('fish2','play',[[0.5,0.62],[0.6,0.58],[0.7,0.62],[0.6,0.66]],OR,{form:'relief'}),
  box('lamp','play',[0.46,0.47,0.06,0.07],OR,{role:'light',emis:110})]
 lamps=[{x:0.49,y:0.5,radius:0.5,color:OR,plane:'play'}]
 regions=[['awning','awning'],['counter','counter'],['lamp','lamp']]
}else{
 shapes=[box('sky','sky',[0,0,1,0.6],SEA2,{unlit:true}),box('dusk','sky',[0,0.4,1,0.2],OR,{unlit:true}),
  poly('far','far',[[0,0.6],[0.3,0.5],[0.7,0.55],[1,0.48],[1,0.7],[0,0.7]],SEA2),
  box('sea','mid',[0,0.64,1,0.36],SEA3,{reflect:0.5,gloss:0.5,pattern:'streaks'}),
  poly('cliff','play',[[0.3,0.62],[0.38,0.5],[0.62,0.5],[0.72,0.62],[1,0.7],[1,1],[0,1],[0,0.72]],SEA1,{form:'relief',edge:{kind:'chip',amp:0.01,cell:0.02}}),
  box('tower','play',[0.44,0.14,0.12,0.37],CREAM,{form:{kind:'round',of:'cylinderX'},pattern:'courses'}),
  box('band','play',[0.44,0.26,0.12,0.06],OR,{form:{kind:'round',of:'cylinderX'}}),
  box('gallery','play',[0.4,0.1,0.2,0.04],SEA1),
  poly('roof','play',[[0.42,0.1],[0.5,0.02],[0.58,0.1]],SEA1,{form:{kind:'round',of:'cone'}}),
  box('beacon','play',[0.465,0.045,0.07,0.05],OR,{role:'light',emis:120})]
 lamps=[{x:0.5,y:0.07,radius:0.45,color:OR,plane:'play'}]
 regions=[['tower','tower'],['cliff','cliff'],['beacon','beacon']]
}
const b=JSON.parse(fs.readFileSync('cardbrief.json','utf8'));delete b._questions;delete b._fields
Object.assign(b,{planes:['mid','far'],shapes,regions:regions.map(([name,shape])=>({name,shape,box:[0,0,1,1]})),
 light:{key:{azimuth:250,elevation:25,behind:false,color:CREAM,intensity:0.9},fill:{near:0.5,far:0.55},haze:{color:SEA2,from:0.2,to:0.6},lamps,mirrors:[]}})
fs.writeFileSync('brief.json',JSON.stringify(b,null,1))
