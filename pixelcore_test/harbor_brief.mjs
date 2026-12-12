import fs from 'node:fs'
const SEA1='#0d3b4c',SEA2='#14607a',CREAM='#fdf6e9',OR='#f4a259'
const box=(id,plane,b,tone,extra={})=>({id,plane,box:b,tone,form:'flat',pattern:'none',role:'mass',...extra})
const poly=(id,plane,o,tone,extra={})=>({id,plane,outline:o,tone,form:'flat',pattern:'none',role:'mass',...extra})
const lamps=[],shapes=[
 box('sky','sky',[0,0,1,0.6],SEA2,{unlit:true}),
 box('dusk','sky',[0,0.36,1,0.2],OR,{unlit:true}),
 poly('farhill','far',[[0,0.5],[0.12,0.42],[0.3,0.47],[0.5,0.4],[0.72,0.46],[0.9,0.41],[1,0.45],[1,0.62],[0,0.62]],SEA2),
 poly('head','mid',[[0,0.46],[0.08,0.42],[0.22,0.45],[0.34,0.52],[0.4,0.62],[0,0.62]],SEA1,{form:'relief',edge:{kind:'chip',amp:0.01,cell:0.02}}),
 box('tower','mid',[0.1,0.2,0.05,0.24],CREAM,{form:{kind:'round',of:'cylinderX'},pattern:'courses'}),
 box('stripe','mid',[0.1,0.3,0.05,0.04],OR,{form:{kind:'round',of:'cylinderX'}}),
 box('cap','mid',[0.1,0.17,0.05,0.03],SEA1,{form:{kind:'round',of:'cone'}}),
 box('beacon','mid',[0.112,0.2,0.026,0.03],OR,{role:'light',emis:120}),
 box('sea','play',[0,0.6,1,0.4],'#1b7f8e',{reflect:0.6,gloss:0.6,pattern:'streaks'}),
 box('quay','play',[0.42,0.58,0.58,0.07],SEA1,{form:{kind:'plane',pitch:10,yaw:0,horizon:0.4},pattern:'boards'}),
]
// night market stalls
const xs=[0.5,0.62,0.74,0.86]
xs.forEach((x,i)=>{
 shapes.push(box('stall'+i,'play',[x,0.46,0.09,0.12],SEA1,{pattern:'boards'}))
 shapes.push(poly('roof'+i,'play',[[x-0.01,0.47],[x+0.045,0.4],[x+0.1,0.47]],i%2?OR:CREAM,{form:{kind:'plane',pitch:30,yaw:0,horizon:0.4},pattern:'courses'}))
 shapes.push(box('lantern'+i,'play',[x+0.035,0.48,0.02,0.03],OR,{role:'light',emis:110}))
 lamps.push({x:x+0.045,y:0.495,radius:0.22,color:OR,plane:'play'})
})
// boats
shapes.push(poly('hull1','play',[[0.08,0.74],[0.3,0.74],[0.27,0.8],[0.11,0.8]],CREAM,{form:'relief'}))
shapes.push(poly('sail1','play',[[0.19,0.46],[0.19,0.73],[0.28,0.73]],CREAM,{unlit:true}))
shapes.push(box('mast1','play',[0.185,0.45,0.006,0.29],SEA1))
shapes.push(poly('hull2','play',[[0.6,0.84],[0.78,0.84],[0.75,0.9],[0.63,0.9]],SEA1,{form:'relief'}))
shapes.push(box('lamp2','play',[0.68,0.77,0.012,0.04],OR,{role:'light',emis:100}))
shapes.push(box('mast2','play',[0.686,0.7,0.005,0.14],CREAM))
lamps.push({x:0.126,y:0.215,radius:0.4,color:OR,plane:'mid'})
const regions=[['lighthouse',[0.08,0.15,0.1,0.32],'tower'],['market',[0.48,0.38,0.5,0.22],'stall0'],['sea',[0,0.62,1,0.38],'sea'],['boat',[0.06,0.44,0.26,0.38],'sail1']].map(([name,box,shape])=>({name,box,shape}))
const b=JSON.parse(fs.readFileSync('brief.json','utf8'));delete b._questions;delete b._fields
Object.assign(b,{planes:['mid','far'],shapes,regions,
 light:{key:{azimuth:250,elevation:20,behind:false,color:'#fdf6e9',intensity:0.9},fill:{near:0.5,far:0.55},haze:{color:'#14607a',from:0.2,to:0.6},lamps,mirrors:[{axis:'y',line:0.6,plane:'play'}]}})
fs.writeFileSync('brief.json',JSON.stringify(b,null,1))
