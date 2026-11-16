'use client';
import {useEffect,useRef,useState} from 'react';
import {Pause,Play} from 'lucide-react';
type Disturbance={x:number;y:number;born:number;strength:number};
const vertexSource=`attribute vec2 position;void main(){gl_Position=vec4(position,0.,1.);}`;
const fragmentSource=`precision mediump float;
uniform vec2 resolution;
uniform float time;
uniform vec4 disturbances[6];
float surface(vec2 p){
 float h=sin(p.x*3.1+p.y*1.9-time*.48)*.24;
 h+=sin(p.y*4.2-p.x*1.3+time*.33)*.18;
 h+=sin(p.x*5.4+p.y*3.8+sin(p.y*2.-time*.19)*1.1-time*.37)*.09;
 h+=sin(p.x*9.2-p.y*6.1+time*.43)*.035;
 h+=sin(p.x*13.-p.y*9.+time*.6)*.03+sin(p.x*18.+p.y*11.-time*.65)*.018;
 for(int i=0;i<6;i++){vec4 d=disturbances[i];float age=time-d.z;float r=length(p-d.xy);float alive=step(0.,age)*step(age,5.);h+=sin(r*18.-age*3.)*exp(-r*3.4-age*.85)*d.w*.035*alive;}
 return h;
}
void main(){
 vec2 uv=gl_FragCoord.xy/resolution;
 vec2 p=uv*vec2(resolution.x/resolution.y,1.);
 float h=surface(p);float eps=.007;
 vec2 slope=vec2(surface(p+vec2(eps,0.))-surface(p-vec2(eps,0.)),surface(p+vec2(0.,eps))-surface(p-vec2(0.,eps)))/(2.*eps);
 vec3 normal=normalize(vec3(-slope*.32,1.));
 vec2 refracted=p+slope*.055;
 float depth=.5+.5*sin(refracted.x*2.6+refracted.y*2.1+h*.8-time*.12);
 vec3 violet=vec3(.48,.34,.90),lavender=vec3(.87,.82,.99),blue=vec3(.63,.77,.98);
 vec3 color=mix(lavender,blue,smoothstep(.15,.95,uv.y+sin(refracted.x*1.8)*.2));
 color=mix(color,violet,depth*.28);
 float diffuse=dot(normal,normalize(vec3(-.5,.7,1.3)));
 float sheen=pow(max(dot(reflect(normalize(vec3(.4,-.6,-1.4)),normal),vec3(0.,0.,1.)),0.),14.);
 float softFocus=.5+.5*sin(refracted.x*4.2+refracted.y*3.1+time*.17);
 color+=vec3(.18,.16,.24)*(diffuse-.65)+vec3(.18,.17,.22)*sheen*.75;
 color+=vec3(.035,.035,.055)*softFocus;
 gl_FragColor=vec4(color,.52);
}`;
function createWater(gl:WebGLRenderingContext){const compile=(kind:number,source:string)=>{const shader=gl.createShader(kind);if(!shader)throw new Error('Shader unavailable');gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){gl.deleteShader(shader);throw new Error('Water shader compilation failed: '+gl.getShaderInfoLog(shader));}return shader;};const vertex=compile(gl.VERTEX_SHADER,vertexSource),fragment=compile(gl.FRAGMENT_SHADER,fragmentSource);const program=gl.createProgram();if(!program)throw new Error('Water program unavailable');gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error('Water program linking failed');gl.useProgram(program);const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);const position=gl.getAttribLocation(program,'position');gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);return {resolution:gl.getUniformLocation(program,'resolution'),time:gl.getUniformLocation(program,'time'),disturbances:gl.getUniformLocation(program,'disturbances[0]'),dispose(){gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.deleteShader(vertex);gl.deleteShader(fragment);}};}
export default function WaterScene(){const scene=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null);const clock=useRef(0);const [paused,setPaused]=useState(false),[reduced,setReduced]=useState(false);
 useEffect(()=>{const media=matchMedia('(prefers-reduced-motion: reduce)');const update=()=>setReduced(media.matches);update();media.addEventListener('change',update);return()=>media.removeEventListener('change',update)},[]);
 useEffect(()=>{const root=scene.current,can=canvas.current;if(!root||!can)return;const parent=root.closest('.landing') as HTMLElement;if(!parent)return;
 const gl=can.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false,powerPreference:'low-power'});let water:ReturnType<typeof createWater>|null=null;try{if(gl){water=createWater(gl);can.style.display='block';root.dataset.renderer='webgl';}}catch(e){can.style.display='none';root.dataset.rendererError=String(e);}if(!gl){can.style.display='none';root.dataset.renderer='fallback';}
 const cpu=!gl?can.getContext('2d',{alpha:true}):null;let pixels:ImageData|null=null,lastCpu=-1;
 let width=1,height=1,raf=0,time=clock.current,last=0,drawAt=0,lastPointer=0,visible=!document.hidden,inView=true,contextLost=false;let disturbances:Disturbance[]=[];const packed=new Float32Array(24);
 const geometry=()=>{const bounds=parent.getBoundingClientRect();width=bounds.width;height=bounds.height;const resolution=cpu?Math.min(.4,180/width,220/height):Math.min(.75,1000/width,1000/height);can.width=Math.max(1,Math.round(width*resolution));can.height=Math.max(1,Math.round(height*resolution));gl?.viewport(0,0,can.width,can.height);if(cpu){pixels=cpu.createImageData(can.width,can.height);can.style.display='block';root.dataset.renderer='canvas';}drawStill();};
 function render(t:number){if(gl&&water&&!contextLost){gl.uniform2f(water.resolution,can!.width,can!.height);gl.uniform1f(water.time,t);disturbances=disturbances.filter(d=>t-d.born<5);packed.fill(0);const aspect=can!.width/can!.height;disturbances.slice(-6).forEach((d,i)=>{packed[i*4]=d.x*aspect;packed[i*4+1]=1-d.y;packed[i*4+2]=d.born;packed[i*4+3]=d.strength;});gl.uniform4fv(water.disturbances,packed);gl.drawArrays(gl.TRIANGLES,0,6);}
 if(cpu&&pixels&&t-lastCpu>1/15){const w=can!.width,h=can!.height,aspect=w/h,data=pixels.data;for(let y=0;y<h;y++){const v=1-y/h;for(let x=0;x<w;x++){const u=x/w,px=u*aspect,py=v;const a=px*3.1+py*1.9-t*.48,b=py*4.2-px*1.3+t*.33,c=px*5.4+py*3.8-t*.37,d=px*13-py*9+t*.6,e=px*18+py*11-t*.65;let heightValue=Math.sin(a)*.24+Math.sin(b)*.18+Math.sin(c)*.09+Math.sin(d)*.03+Math.sin(e)*.018;let dx=Math.cos(a)*.744-Math.cos(b)*.234+Math.cos(c)*.486+Math.cos(d)*.39+Math.cos(e)*.324,dy=Math.cos(a)*.456+Math.cos(b)*.756+Math.cos(c)*.342-Math.cos(d)*.27+Math.cos(e)*.198;for(const d of disturbances){const age=t-d.born;if(age<0||age>5)continue;const rx=px-d.x*aspect,ry=py-(1-d.y),r=Math.hypot(rx,ry)+.001;const amp=Math.exp(-r*3.4-age*.85)*d.strength*.025;const pulse=Math.cos(r*18-age*3)*amp;dx+=pulse*rx/r;dy+=pulse*ry/r;}const length=Math.sqrt(dx*dx*.1024+dy*dy*.1024+1);const diffuse=(-dx*.32*-.32-dy*.32*.45+.84)/length;const depth=.5+.5*Math.sin((px+dx*.055)*2.6+(py+dy*.055)*2.1+heightValue*.8-t*.12);const shine=Math.max(0,diffuse-.57)*.20+Math.pow(Math.max(0,diffuse),12)*.07;const i=(y*w+x)*4;data[i]=Math.round(255*Math.min(1,.86-depth*.18-v*.045+shine));data[i+1]=Math.round(255*Math.min(1,.81-depth*.20+v*.025+shine));data[i+2]=Math.round(255*Math.min(1,.98-depth*.035+shine));data[i+3]=145;}}cpu.putImageData(pixels,0,0);lastCpu=t;}
 }
 function drawStill(){render(time);}
 const running=()=>!paused&&!reduced&&visible&&inView;
 const frame=(stamp:number)=>{raf=0;if(!running())return;const dt=last?Math.min((stamp-last)/1000,.06):0;last=stamp;time+=dt;if(stamp-drawAt>=1000/30){render(time);drawAt=stamp;}raf=requestAnimationFrame(frame);};
 const sync=()=>{root.dataset.motion=running()?'playing':'paused';if(running()&&!raf){last=0;raf=requestAnimationFrame(frame);}else if(!running()&&raf){cancelAnimationFrame(raf);raf=0;}};
 const pointer=(e:PointerEvent)=>{if(!running()||e.pointerType==='touch'||performance.now()-lastPointer<160)return;const b=parent.getBoundingClientRect();const x=e.clientX-b.left,y=e.clientY-b.top;if(x<0||x>width||y<0||y>height)return;lastPointer=performance.now();disturbances.push({x:x/width,y:y/height,born:time,strength:.8});if(disturbances.length>6)disturbances.shift();};
 const visibility=()=>{visible=!document.hidden;sync();};const lost=(e:Event)=>{e.preventDefault();contextLost=true;can.style.opacity='0';};can.addEventListener('webglcontextlost',lost);const resize=new ResizeObserver(geometry);resize.observe(parent);const observer=new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;sync()},{threshold:.01});observer.observe(parent);parent.addEventListener('pointermove',pointer,{passive:true});document.addEventListener('visibilitychange',visibility);geometry();sync();return()=>{cancelAnimationFrame(raf);resize.disconnect();observer.disconnect();parent.removeEventListener('pointermove',pointer);document.removeEventListener('visibilitychange',visibility);can.removeEventListener('webglcontextlost',lost);water?.dispose();clock.current=time;};
 },[paused,reduced]);
 return <><div className="water-scene" ref={scene} data-motion={paused||reduced?'paused':'playing'} aria-hidden="true"><div className="water-aura aura-one"/><div className="water-aura aura-two"/><canvas className="water-canvas" ref={canvas}/></div><button type="button" className="motion-toggle" onClick={()=>setPaused(p=>!p)} disabled={reduced} aria-pressed={paused||reduced} aria-label={reduced?'Animation reduced by your device settings':paused?'Resume water animation':'Pause water animation'}>{paused||reduced?<Play size={13}/>:<Pause size={13}/>}<span>{reduced?'Reduced motion':paused?'Resume motion':'Pause motion'}</span></button></>;
}
