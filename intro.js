(()=>{
'use strict';
if(!intro.open)return;
const scope=document.getElementById('portal').attachShadow({mode:'open'});
scope.appendChild(document.importNode(document.getElementById('storyFrame').content,true));
const $=q=>scope.querySelector(q), $$=q=>[...scope.querySelectorAll(q)];
const canvas=$('#world'),gl=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
if(!gl){scope.replaceChildren();intro.close();return}
const PI=Math.PI,TAU=2*PI, {sin,cos,sqrt,abs,max,min,hypot}=Math;
const mix=(a,b,t)=>a+(b-a)*t, clamp=x=>max(0,min(1,x)), smooth=t=>t*t*(3-2*t);
const ease=(a,b,x)=>smooth(clamp((x-a)/(b-a)));
const blend=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t)), mul=(a,m)=>a.map(x=>x*m);
const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
const unit=a=>mul(a,1/(hypot(...a)||1));
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a],dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],I=[0,0,0,1];
function spin([x,y,z],a){return [x*sin(a/2),y*sin(a/2),z*sin(a/2),cos(a/2)]}
function times([a,b,c,d],[x,y,z,w]){return [d*x+a*w+b*z-c*y,d*y-a*z+b*w+c*x,d*z+a*y-b*x+c*w,d*w-a*x-b*y-c*z]}
function turn(q,v){const k=mul(cross(q,v),2);return add(v,add(mul(k,q[3]),cross(q,k)))}
function between(a,b,t){
  let k=dot(a,b);
  if(k<0){b=mul(b,-1);k=-k}
  if(k>.999) return unit(blend(a,b,t));
  const ang=Math.acos(min(1,k));
  return mul(add(mul(a,sin((1-t)*ang)),mul(b,sin(t*ang))),1/sin(ang));
}
function program(v,f){
 const p=gl.createProgram();
 for(const [type,s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
   const a=gl.createShader(type); gl.shaderSource(a,'#version 300 es\nprecision highp float;\n'+s);gl.compileShader(a);
   if(!gl.getShaderParameter(a,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(a));gl.attachShader(p,a);gl.deleteShader(a);
 }
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 const uni={}; for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const name=gl.getActiveUniform(p,i).name;uni[name]=gl.getUniformLocation(p,name)}
 return {p,...uni};
}
const bind=(u,tex)=>{gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(gl.TEXTURE_2D,tex)};
function texture(u,filter){
 const obj=gl.createTexture();bind(u,obj);
 for(const [name,value] of [[gl.TEXTURE_MIN_FILTER,filter],[gl.TEXTURE_MAG_FILTER,filter],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,name,value);
 return obj
}


// Low-contrast moving atmospheric light. The orbital plane tilts with the object.

const bg=program(`out vec2 uv;
void main(){
 vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
 gl_Position=vec4(p,0.,1.);uv=p;
}`,`in vec2 uv;
out vec4 color;
uniform vec2 center;
uniform float ratio,time,drift,light,scale,form,opening;
float norm(vec2 p){return dot(p,p);}
float grain(vec2 v){return fract(52.982*fract(dot(v,vec2(.06711056,.00583715))));}
void main(){
 vec2 p=(uv-center)*vec2(ratio,1.);
 float t=time*.21;
 float a=.198+.087*sin(t*.52)-.251*drift;
 vec2 b=mat2(cos(a),-sin(a),sin(a),cos(a))*p;
 vec3 c=vec3(.018,.021,.070);
 c+=vec3(.030,.039,.106)*exp(-.62*norm(uv));
 c+=vec3(.143,.067,.28)*exp(-2.30*norm(b*vec2(.66,1.22)+vec2(.44,.16*sin(t))));
 c+=vec3(.024,.114,.228)*exp(-2.7*norm(b*vec2(.87,1.1)-vec2(.46,.16+.28*cos(t))));
 float radius=norm(p);
 c+=(.46+light)*vec3(.19,.22,.37)*exp(-3.5*radius);
 c+=vec3(.19,.29,.46)*exp(-9.*radius)*(.26+form*.24);
 float trail=b.y-.11*sin(3.*b.x-.9+t*.55);
 c+=vec3(.10,.068,.17)*exp(-6.*abs(trail-.2))*exp(-.51*b.x*b.x)*(.45+.19*cos(t));
 c+=vec3(.04,.08,.14)*exp(-9.*abs(trail+.22))*exp(-.8*b.x*b.x)*(.5+.27*sin(t));
 float vignette=smoothstep(.38,1.6,length(uv*.97));
 c*=1.-.5*vignette;
 float strength=(.355-.116*drift)*(1.-smoothstep(.03,.86,opening))*(1.-.94*smoothstep(.34,.70,uv.y));
 for(int i=0;i<3;i++){
  float j=float(i);
  vec2 w=b+vec2(0.,.05*sin(t+j));
  float axis=1.017+.182*j+.038*cos(.51*t+j);
  vec2 q=w/vec2(axis,(.486+.178*j)*scale);
  float d=length(q)-1.,g=d/max(fwidth(d),.0001);
  vec2 pt=vec2(cos(t*.48+2.66*j+.6),sin(t*.48+2.66*j+.6));
  float h=exp(-9.*norm(q-pt));
  c+=vec3(.57,.64,1.)*strength*((.25+1.4*h)*exp(-1.55*g*g)+.10*h*exp(-.002*g*g));
  float k=length(q-pt);
  c+=vec3(.63,.76,1.)*strength*(3.1*exp(-52000.*k*k)+.9*exp(-1800.*k*k));
 }
 c+=(grain(gl_FragCoord.xy)-.5)*.013;
 c=mix(c,c*vec3(.95,.915,1.)+.027*vec3(.36,.18,.80),form);
 // Bring the indigo halo into the pale light of the page before the logo appears.
 float lift=smoothstep(0.,1.,opening+.123*sin(3.14159*opening)*exp(-1.35*radius));
 vec3 day=vec3(.97,.962,.998)+vec3(.016,.021,.002)*cos(uv.x*2.6+uv.y*1.8);
 c+=vec3(.135,.114,.245)*sin(lift*3.141593);
 c=mix(c,day,lift);
 color=vec4(c,1.);
}`);
const stars=program(`
uniform float time,moveS,px,visibility;
uniform vec2 center;
out float glow;
flat out float flare;
float hash(float i){return fract(sin(i*78.233+1.38)*7235.394);}
void main(){
 float i=float(gl_VertexID);
 float l=hash(i+3811.);
 vec2 loc=vec2(hash(i),hash(i+1231.))*2.4-1.2;
 loc.x+=.046*sin(time*.12+i)+l*.04*moveS;
 loc.y+=.03*cos(time*.16+i*.82)+.036*l*moveS;
 loc+=center*(1.-l)*.28;
 gl_Position=vec4(loc,0.,1.);
 flare=step(.974,l);
 glow=visibility*(.092+.51*l*l)*(.67+.33*sin(.75*time+i))*(.65+.34*hash(i+251.));
 gl_PointSize=(1.25+2.5*l*l+flare*9.)*px;
}`,`
in float glow;
flat in float flare;
out vec4 color;
void main(){
 vec2 q=abs(gl_PointCoord*2.-1.);
 float core=exp(-dot(q,q)*(4.+flare*50.));
 float star=exp(-30.*min(q.x,q.y)-2.8*max(q.x,q.y));
 color=vec4(vec3(.79,.85,1.)*glow*(core+flare*star),1.);
}`);
function atmosphere(S){
 gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
 gl.useProgram(bg.p);
 gl.uniform2f(bg.center,...S.sky);
 gl.uniform1f(bg.ratio,S.aspect);
 gl.uniform1f(bg.time,S.time);gl.uniform1f(bg.drift,S.release);gl.uniform1f(bg.light,S.flash);
 gl.uniform1f(bg.scale,S.portrait?min(1,S.aspect*1.65):1);
 gl.uniform1f(bg.form,S.coil);gl.uniform1f(bg.opening,ease(.221,.822,S.five));
 gl.drawArrays(gl.TRIANGLES,0,3);
 gl.useProgram(stars.p);
 gl.uniform1f(stars.visibility,1.-ease(.27,.66,S.five));gl.uniform1f(stars.time,S.time);gl.uniform1f(stars.moveS,S.step);
 gl.uniform1f(stars.px,max(.7,canvas.height/1000));gl.uniform2f(stars.center,...S.sky);
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.drawArrays(gl.POINTS,0,S.portrait?530:1300);
 gl.disable(gl.BLEND);
}

const count=27, poses=new Float32Array(count*4*4);
const transforms=texture(2,gl.NEAREST);
function sheets(unitNo,tex,rows,values){
 bind(unitNo,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,4,rows,0,gl.RGBA,gl.FLOAT,values);
}
// Physical layer turns in the cube's local frame, with integer membership
// retained after each completed quarter turn, even when scrubbing backwards.
const pieces=[];
for(let z=-1;z<=1;z++)for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
 const a=[x,y,z];
 let first=y===0, second=(first?z:x)===1;
 const pt=turn(times(second?spin(X,-PI/2):I,first?spin(Y,PI/2):I),a);
 const third=pt[1]>.5;
 const q=times(spin(X,.26),spin(Y,-.52));
 const target=turn(q,turn(third?spin(Y,-PI/2):I,pt));
 pieces.push({a,first,second,third,target,zOrder:target[0]+target[1]*.27+target[2]*.07,id:pieces.length});
}
pieces.sort((a,b)=>a.zOrder-b.zOrder);
function assemble(S){
 const {one,two,three,time:t,portrait}=S;
 const m=ease(.125,.908,one),n=ease(.084,.916,two),f=ease(.012,.302,three);
 const sway=sin(t*.56),align=ease(.045,.424,three);
 const pitch=(.326-.102*m+.14*n+.026*cos(t*.72))*(1-.20*align);
 const yaw=(-.495-.16*m+.056*n+.086*sway)*(1-.14*align);
 const roll=(-.047+.067*m-.067*n+.018*sin(.82*t))*(1-align);
 const camera=times(spin(Z,roll),times(spin(X,pitch),spin(Y,yaw)));
 // Open the three layers in depth before releasing their video faces.
 const sz0=min(.957,1.343*S.aspect);
 const fold=ease(.051,.423,three);
 const size=sz0*(1+.065*m-.099*n-.044*sin(PI*two))*(1-.195*fold);
 const idle=.041*sin(t*1.065)*(1-align);
 S.cubeScale=size;
 const twist1=spin(Y,PI*.5*(m-.024*sin(m*TAU)));
 const twist2=spin(X,-PI*.5*(n-.024*sin(n*TAU)));
 const twist3=spin(Y,-PI*.5*f);
 for(let i=0;i<count;i++){
    const b=pieces[i], col=b.a;
    let q=times(camera,times(b.third?twist3:I,times(b.second?twist2:I,b.first?twist1:I)));
    const spread=ease(.031,.353,three);
    let p=mul(turn(q,col),size*(1+spread*.48));
    p[1]+=idle;
    let dim=mul([1,1,1],.494*size*(1-.197*spread));
    q=times(spin(Y,spread*.119*sin(i)),q);
    if(b.id===22){
      const lift=1-ease(.01,.399,one);
      p=blend(p,[-.015*size,idle-.025,2.26*size],lift);
      q=between(q,times(spin(Y,-.080+.055*sin(t)),spin(X,.036+.013*cos(t))),lift);
      const zoom=1+.032*ease(.04,1.5,S.intro);
      dim=blend(dim,mul([1.428,1.071,.14],size*zoom),lift);
    }
    const x=turn(q,[dim[0],0,0]), y=turn(q,[0,dim[1],0]),z=turn(q,[0,0,dim[2]]);
    if(b.id===22&&one<.35){
      const corner=add(p,add(mul(x,.839),add(mul(y,-.818),z)));
      const scale=S.lens*innerHeight*.5/(1-.071*corner[2]);
      $('#speed').style.left=(.5*(1+S.center[0])*innerWidth+scale*corner[0])+'px';
      $('#speed').style.top=(.5*(1-S.center[1])*innerHeight-scale*corner[1])+'px';
    }
    poses.set([...p,b.id,...x,0,...y,0,...z,b.first?1:0],i*16);
 }
 sheets(2,transforms,count,poses);
}
// A subdivided six-sided bevelled solid is instanced once per cubie.
const mesh=gl.createVertexArray();
gl.bindVertexArray(mesh);
const points=[],idx=[];
const axes=[X,Y,Z,mul(X,-1),mul(Y,-1),mul(Z,-1)];
const faceBasis=[[0,1,2],[5,1,0],[0,5,1],[3,1,5],[2,1,3],[0,2,4]];

// Allocate all 27 visible stickers in the expanded view once, leaving the
// three internal layers free to move. Carry the camera orientation with them.
const frontIds=[],sticker=new Uint8Array(27*6*4);
const chart=[
 [2,4,1,3,6,5,7,10,11], [19,13,9,8,0,18,22,20,24], [17,21,15,12,16,25,23,14,26]
];
const shown=new Set();
for(const {id,a,first,second} of pieces){
 const q=times(second?spin(X,-PI/2):I,first?spin(Y,PI/2):I);
 const p=turn(q,a);
 for(let k=0;k<6;k++){
   const [U,V,N]=faceBasis[k].map(i=>axes[i]);
   const n=turn(q,N), w=[Z,X,Y].findIndex(axis=>dot(axis,n)>.9);
   const at=4*(id*6+k);
   let ix=(id*5+k*9+1)%28,angle=0;
   if(w>=0&&dot(a,N)===1){
     const [right,up]=faceBasis[w].map(i=>axes[i]);
     const tile=Math.round(dot(right,p)+1+3*(1-dot(p,up)));
     ix=chart[w][tile];
     angle=Math.round(Math.atan2(dot(turn(q,U),up),dot(turn(q,U),right))*2/PI);
     shown.add(at);
     if(k===0)frontIds.push(ix);
   }
   sticker.set([ix,angle+2,0,255],at);
 }
}
const remaining=Array.from({length:28},(_,i)=>(i*11+6)%28).filter(i=>!frontIds.includes(i));
for(const {id} of pieces) if(!shown.has(24*id))sticker[24*id]=remaining.pop();
const layout=texture(3,gl.NEAREST);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,6,27,0,gl.RGBA,gl.UNSIGNED_BYTE,sticker);

const grid=[-1,-.983,-.953,-.91,-.85,-.76,-.62,-.47,-.30,-.15,0,.15,.30,.47,.62,.76,.85,.91,.953,.983,1];
for(let k=0;k<6;k++){
 const [u,v,n]=faceBasis[k].map(i=>axes[i]);
 const first=points.length/6;
 for(let y=0;y<grid.length;y++)for(let x=0;x<grid.length;x++){
   const a=grid[x],b=grid[y];
   points.push(...add(add(mul(u,a),mul(v,b)),n),a,b,k);
   if(x*y){
    const j=first+y*grid.length+x, r=j-grid.length;
    idx.push(r-1,r,j,j,j-1,r-1);
   }
 }
}
gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STATIC_DRAW);
for(let i=0;i<2;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,12*i)}
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);
gl.bindVertexArray(null);


const solid=program(`
layout(location=0) in vec3 grid;
layout(location=1) in vec3 tile;
uniform highp sampler2D poses;
uniform vec2 focus,project;
out vec3 P,normal,box,face;
out float u,flight;
flat out vec3 block;
vec4 info(int i){return texelFetch(poses,ivec2(i,gl_InstanceID),0);}
void main(){
 vec4 o=info(0),x=info(1),y=info(2),z=info(3);
 block=vec3(o.w,z.w,float(gl_InstanceID));
 face=tile;flight=0.;
 vec3 inner=clamp(grid,-.867,.867);
 vec3 edge=normalize(grid-inner);
 box=inner+.133*edge;
 u=(float(gl_InstanceID)+.5+box.x*.486)/27.;
 mat3 T=mat3(x.xyz,y.xyz,z.xyz);
 normal=normalize(mat3(cross(T[1],T[2]),cross(T[2],T[0]),cross(T[0],T[1]))*edge);
 P=o.xyz+T*box;
 float w=1.-P.z*.071;
 gl_Position=vec4(focus*w+project*P.xy,-P.z*.097,w);
}`,`
in vec3 P,normal,box,face;
in float u,flight;
flat in vec3 block;
uniform float time,one,two,three;
uniform sampler2D atlas,stickerMap,demo;
out vec4 color;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float glow(float x,float w){return exp(-sq(x/w));}
void main(){
 vec3 n=normalize(normal),v=normalize(vec3(0.,0.,14.)-P);
 vec3 r=reflect(-v,n);
 float rim=pow(1.-sat(dot(n,v)),2.45);
 vec2 xy=face.xy;
 float f=face.z;
 vec2 meta=round(texelFetch(stickerMap,ivec2(int(f),int(block.x)),0).rg*255.);
 float id=meta.x;
 float angle=(meta.y-2.)*1.5707963*mix(1.,smoothstep(.08,.94,two),block.y)*(1.-smoothstep(.25,.90,flight));
 float ca=cos(angle),sa=sin(angle);
 vec2 sheet=vec2(mod(id,7.),floor(id/7.));
 // Each face keeps its own footage throughout a layer turn.
 vec2 uv=clamp(.5+(mat2(ca,sa,-sa,ca)*xy)*vec2(.534-.16*flight,-.534)/(abs(ca)+abs(sa)),.008,.992);
 vec3 image=texture(atlas,(sheet+uv)/vec2(7,10)).rgb;
 if(block.x==22.&&f==0.)image=mix(texture(demo,uv).rgb,image,smoothstep(.224,.424,one));
 float light=.42+.58*sat(dot(n,normalize(vec3(-.32,.79,.51))));
 float hue=sat(.5+.17*P.x+.24*r.x);
 vec3 sky=mix(vec3(.36,.28,.75),vec3(.24,.57,.89),hue);
 float h=r.y+.35*r.x-.08*P.x+.08*sin(.48*time);
 float spec=.9*glow(h-.29,.155)+.5*glow(r.x+.80,.15)+.21*glow(h+.82,.36);
 vec3 shell=mix(vec3(.029,.035,.091),vec3(.22,.24,.43),light*light);
 shell+=sky*(.26*spec+.36*rim+.08);
 shell+=vec3(.54,.59,.79)*glow(h-.72,.046)*.34;
 vec2 sd=abs(xy)-vec2(.795);
 float d=length(max(sd,vec2(0)))+min(max(sd.x,sd.y),0.)-.125;
 float aa=max(.003,fwidth(d)*.63);
 float pane=1.-smoothstep(-aa,aa,d);
 float ring=1.-smoothstep(.01-aa,.01+aa,abs(d+.015));
 float first=float(block.x==22.&&f==0.);
 float open=max(first,block.y*smoothstep(.25,.78,one));
 float delay=.47+.138*P.x+.052*abs(P.y);
 open=max(open,smoothstep(delay-.17,delay+.18,two));
 vec3 glass=mix(vec3(.030,.039,.113),sky*.62,light*light*.88);
 glass+=sky*(.076+.19*spec+.11*rim)+vec3(.11,.104,.142)*smoothstep(.03,.86,h);
 glass+=vec3(.21,.22,.36)*glow(h-.40,.18)*.23;
 glass*=.87+.13*xy.y+.034*sin(xy.x+P.x);
 float pulse=glow(one-.55,.29)*block.y+glow(two-delay,.22)+glow(three-.328,.146)*.54;
 float hot=max(first*(.94-.7*one),pulse);
 float phase=fract(time*.29-u*1.15);
 float trail=glow(phase-.13,.085)+.64*glow(fract(time*.235+u)-.4,.072);
 float sig=trail*flight;
 vec3 ice=mix(vec3(.71,.54,1.),vec3(.42,.87,1.),hue);
 float ext=length(max(abs(xy)-.858,vec2(0.)));
 vec3 lit=mix(image,vec3(dot(image,vec3(.2126,.7152,.0722))),.085+.13*flight);
 lit=lit*(.85+.11*light+.085*max(0.,dot(v,n)))+vec3(.014,.015,.036);
 lit+=vec3(.18,.21,.31)*sat(.44*spec+.24*rim+.13*xy.y);
 lit=mix(lit,lit*sky+.4*sky,flight*.35);
 vec3 c=mix(shell,mix(glass,lit,open),pane);
 c+=ring*mix(sky*.35,ice,.15+.57*hot+.8*sig);
 c+=ice*(.041+hot*.15+sig*.16)*glow(d+.008,.065);
 c+=ice*hot*.083*glow(d+.018,.26);
 c+=sky*rim*.20;
 c+=glow(ext-.127,.016)*(.075+.22*hot+.28*sig)*vec3(.78,.84,1.);
 c+=flight*ice*(.03+.13*trail);

 float retire=smoothstep(.306,.451,three+.013*box.x+.018*box.y);
 color=vec4(c+ice*.062*retire,1.-retire);
}`);
const twistTex=texture(4,gl.LINEAR);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([54,54,85,255]));
const atlas=texture(0,gl.LINEAR);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([64,62,100,255]));
function solids(S){
 gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);
 gl.enable(gl.CULL_FACE);gl.bindVertexArray(mesh);gl.useProgram(solid.p);
 gl.uniform1i(solid.demo,4);gl.uniform1i(solid.atlas,0);gl.uniform1i(solid.stickerMap,3);gl.uniform1i(solid.poses,2);
 gl.uniform2f(solid.focus,...S.center);
 gl.uniform2f(solid.project,S.lens/S.aspect,S.lens);
 for(const n of ['one','two','three','time'])gl.uniform1f(solid[n],S[n]);
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 gl.drawElementsInstanced(gl.TRIANGLES,idx.length,gl.UNSIGNED_SHORT,0,count);
 gl.disable(gl.BLEND);gl.bindVertexArray(null);
}


// The two staggered rows share a continuous centerline, sampled at equal arc lengths.
// Each pane has curved geometry and independent UVs from one of 70 simulator clips.
const ribbon=program(`
layout(location=0) in vec3 panel;
layout(location=1) in vec4 rect;
layout(location=2) in vec4 details;
uniform highp sampler2D cubes,landing;
uniform vec2 view,center,cubeFocus;
uniform float cubeWidth,halfSpan,t,split,openT;
out vec2 face,pic;
out float vDepth,vPhase,vFade,vLight,bank;
flat out float vid;
vec3 rx(vec3 a,float q){return vec3(a.x,cos(q)*a.y-sin(q)*a.z,sin(q)*a.y+cos(q)*a.z);}
vec3 ry(vec3 a,float q){return vec3(cos(q)*a.x+sin(q)*a.z,a.y,-sin(q)*a.x+cos(q)*a.z);}
out vec2 filmUV,localPt;
out float fill,seams;
flat out vec4 group;
flat out int screenNumber;
void main(){
 float index=rect.z;
 int id=int(index);
 float lag=fract(index*.6180339+.2);
 face=rect.xy;
 bank=details.w;
 vid=mod(index*13.+3.,70.);
 vPhase=rect.w;
 vec4 box=texelFetch(landing,ivec2(0,id),0);
 vec4 crop=texelFetch(landing,ivec2(1,id),0);
 group=texelFetch(landing,ivec2(2,id),0);
 vec4 meta=texelFetch(landing,ivec2(3,id),0);
 screenNumber=int(meta.x);
 vec3 pos=rx(ry(panel,.092*sin(t*.57)),.072+.041*cos(t*.68));
 vec3 mid=rx(ry(meta.yzw,.092*sin(t*.57)),.072+.041*cos(t*.68));
 vDepth=pos.z;vLight=pos.x;
 vec2 at=vec2(1.,-1.)*pos.xy*(halfSpan/3.075)/(1.-.063*pos.z);
 vec2 orbit=vec2(1.,-1.)*mid.xy*(halfSpan/3.075)/(1.-.063*mid.z);
 float f=smoothstep(.281+.098*lag,.819+.126*lag,split);
 int j=int(details.z);
 vec4 base=texelFetch(cubes,ivec2(0,j),0);
 float radius=length(texelFetch(cubes,ivec2(1,j),0).xyz);
 float zoom=cubeWidth/(1.-.071*base.z);
 // Use the closest quarter turn. Pictures stay upright at both ends.
 float angle=6.283185*(floor(index*.5)+.48*mod(index,2.)+.355)/35.;
 vec2 flow=vec2(2.65*cos(angle),2.36*cos(2.*angle));
 float turn=1.57079633*floor(atan(flow.y,flow.x)/1.57079633+.5);
 vec2 front=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*(face*vec2(1.,-1.));
 float arch=sin(3.141593*f);
 vec2 origin=cubeFocus+vec2(base.x,-base.y)*zoom;
 vec2 offset=mix(front*radius*.91*zoom,at-orbit,f)*(1.-.168*arch);
 vec2 point=mix(origin,center+orbit,f)+offset;
 point+=arch*(orbit*vec2(.265,.314)+halfSpan*vec2(.031*sin(index*4.2),.024*cos(index*1.2)));
 float depth=mix(base.z-.5,pos.z,f);
 pic=mix(front,details.xy,f);
 vFade=smoothstep(.288+.059*lag,.38+.058*lag,split);
 // Unzip the figure-eight along its two loops. Each face goes to a unique
 // crop of a live film. The seams close only after the cells have landed.
 float drift=.52*lag+.48*abs(mid.x)/3.;
 float depart=smoothstep(.025+.118*drift,.75+.115*drift,openT);
 float arc=sin(3.141593*depart);
 float settle=smoothstep(.673,.889,openT);
 vec2 target=box.xy;
 vec2 local=mix(at-orbit,front*box.zw*.5,depart);
 local*=1.-.238*arc-.077*depart*(1.-settle);
 vec2 direction=normalize(orbit+vec2(.02,0.));
 vec2 bend=direction*(.095+.083*lag)+vec2(-direction.y,direction.x)*(.068*mid.z);
 point+=depart*(target-(center+orbit))+arc*halfSpan*bend;
 point+=local-(at-orbit);
 depth+=arc*(1.12*lag-.56);
 filmUV=crop.xy+crop.zw*(front*.5+.5);
 localPt=point-group.xy;
 fill=smoothstep(.348+.14*lag,.626+.156*lag,openT);
 seams=settle;
 gl_Position=vec4((2.*point/view-1.)*vec2(1.,-1.),-.155*depth,1.);
}`,`
in vec2 face,pic;
in float vDepth,vPhase,vFade,vLight,bank;
flat in float vid;
uniform sampler2D filmMap,moving0,moving1,moving2,moving3,moving4;
uniform float live;
in vec2 filmUV,localPt;
in float fill,seams;
flat in vec4 group;
flat in int screenNumber;
vec3 film(){
 if(screenNumber==0)return texture(moving0,filmUV).rgb;
 if(screenNumber==1)return texture(moving1,filmUV).rgb;
 if(screenNumber==2)return texture(moving2,filmUV).rgb;
 if(screenNumber==3)return texture(moving3,filmUV).rgb;
 return texture(moving4,filmUV).rgb;
}
uniform float t,split;
out vec4 color;
float soft(float x){return exp(-x*x);}
void main(){
 if(vFade<.004)discard;
 vec2 d=abs(face)-vec2(.875,.848);
 float edge=length(max(d,vec2(0)))+min(max(d.x,d.y),0.)-.10;
 float aa=max(.009,.61*fwidth(edge));
 float inside=1.-smoothstep(-aa,aa,edge);
 vec2 uv=clamp(pic*vec2(.495,.495)+.5,.012,.988);
 vec2 offset=vec2(mod(vid,7.),floor(vid/7.));
 vec3 c=texture(filmMap,(offset+uv)/vec2(7.,10.)).rgb;
 float l=dot(c,vec3(.21,.72,.07));
 c=mix(c,vec3(l),.11);
 vec3 ice=mix(vec3(.77,.602,1.),vec3(.43,.83,1.),smoothstep(-2.54,2.5,vLight));
 float occluded=(1.-smoothstep(-.44,.065,vDepth))*exp(-1.7*vLight*vLight);
 float pulse=soft((fract(vPhase-t*.078+.25)-.5)*11.);
 float reverse=soft((fract(vPhase+t*.044)-.5)*16.);
 vec3 seam=vec3(.057,.053,.14)+.116*ice;
 vec3 photo=c*(.948+.055*vDepth+.045*pulse)+.026*ice;
 photo+=pow(max(0.,face.y),3.)*.047*ice;
 vec3 wall=mix(seam,photo,inside);
 wall=mix(wall,wall*vec3(.92,.92,1.01)+.045*ice,.45);
 float trim=soft((edge+.012)/(.018+.6*aa));
 float side=1.-smoothstep(.908,1.,face.y*bank);
 wall+=ice*(.164+.085*pulse+.132*reverse)*trim;
 wall+=ice*(1.-side)*(.48+.65*pulse+.48*reverse);
 wall=mix(wall,vec3(.16,.105,.31),.64*occluded);
 wall+=ice*.094*soft((split-.69)*7.);
 float alpha=vFade;
 if(fill>0.){
   vec3 shot=film();
   vec3 cell=mix(seam,shot,inside)+ice*.26*trim;
   wall=mix(wall,mix(cell,shot,seams),fill*live);
   float r=min(group.z,group.w)*(screenNumber==0?.049:.06);
   vec2 q=abs(localPt-group.zw*.5)-group.zw*.5+r;
   float dist=length(max(q,vec2(0)))+min(max(q.x,q.y),0.)-r;
   alpha*=1.-seams*smoothstep(-.8,.8,dist);
 }
 color=vec4(wall,alpha);
}`);
const ribbons=gl.createVertexArray();

let ribbonIndices=0;
const centers=[];
function makeRibbon(){
 const coords=[],elements=[],samples=1620,columns=35;
 const at=(a,offset)=>{
   const dx=2.65*cos(a),dy=-2.36*cos(2*a),r=hypot(dx,dy);
   const lean=.145*sin(2*a+.8);
   return [2.65*sin(a)-offset*dy/r*cos(lean),-1.18*sin(2*a)+offset*dx/r*cos(lean),.70*cos(a)+offset*sin(lean)];
 };
 for(let row=0;row<2;row++){
   const dist=[0],bank=2*row-1;
   let last=at(0,bank*.208);
   for(let j=1;j<=samples;j++){
     const p=at(j/samples*TAU,bank*.208);
     dist.push(dist[j-1]+hypot(...sub(p,last)));last=p;
   }
   function angle(u){
     const d=(u-Math.floor(u))*dist[samples];
     let lo=0,hi=samples;
     while(hi-lo>1){const mid=(lo+hi)>>1;if(dist[mid]<d)lo=mid;else hi=mid}
     return TAU*(lo+(d-dist[lo])/(dist[hi]-dist[lo]))/samples;
   }
   for(let i=0;i<columns;i++){
     const id=2*i+row, start=(i+.48*row-.145)/columns,mid=angle(start+.5/columns);
     const p=at(mid,bank*.208);
     centers[id]={id,x:p[0],y:p[1],z:p[2]};
     const first=coords.length/11, nx=12,ny=5;
     const corners=[0,1].flatMap(xx=>[0,1].map(yy=>at(angle(start+xx/columns),(row+yy-1)*.416)));
     const size=max(...corners.flatMap(c=>[abs(c[0]-p[0]),abs(c[1]-p[1])]));
     for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
       const u=x/nx,v=y/ny,t=start+u/columns,a=angle(t);
       const pt=at(a,(row+v-1)*.416);
       coords.push(...pt,u*2-1,v*2-1,id,t,(pt[0]-p[0])/size,(p[1]-pt[1])/size,0,bank);
       if(x*y){
         const end=first+y*(nx+1)+x,prev=end-nx-1;
         elements.push(prev-1,prev,end,end,end-1,prev-1);
       }
     }
   }
 }
 const origins=Array.from({length:70},(_,k)=>{
   const index=Math.floor(k*27/70),[x,y]=pieces[index].target;
   return {x,y,index};
 });
 pairTiles(origins).forEach(({index},id)=>{
   for(let i=id*78*11+9;i<(id+1)*78*11;i+=11)coords[i]=index;
 });
 gl.bindVertexArray(ribbons);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(coords),gl.STATIC_DRAW);
 for(const [i,n,start] of [[0,3,0],[1,4,3],[2,4,7]]){
   gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,44,start*4);
 }
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(elements),gl.STATIC_DRAW);
 ribbonIndices=elements.length;
 gl.bindVertexArray(null);
}
makeRibbon();


// Match each sticker once. Swapping pairs that would cross keeps neighboring
// shots together while leaving enough space for the separate blocks to read.
function pairTiles(positions){
 const matches=positions.slice();
 for(let k=0;k<10;k++){
   let changed=false;
   for(let i=0;i<70;i++)for(let j=0;j<i;j++){
     const a=centers[i],b=centers[j],p=matches[i],q=matches[j];
     if((a.x-b.x)*(p.x-q.x)+(a.y-b.y)*(p.y-q.y)<-.00001){
       matches[i]=q;matches[j]=p;changed=true;
     }
   }
   if(!changed)break;
 }
 return matches;
}
const destinations=texture(1,gl.NEAREST);
const filmTextures=Array.from({length:5},(_,i)=>{
 const tex=texture(5+i,gl.LINEAR);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([33,36,66,255]));
 return tex;
});
let wallKey='';
function locateCells(S){
 const dims=liveFilms.map(f=>[f.v.videoWidth,f.v.videoHeight]);
 const key=innerWidth+'-'+innerHeight+'-'+dims.join('-');
 if(key===wallKey)return;
 const dest=[];
 const {panes,cx,cy,phone}=S.layout;
 // 34 cells for the unseen simulator and nine for each robot (70 in total).
 panes.forEach(({x,y,w,h},i)=>{
   const rows=i?[3,3,3]:phone?[8,9,9,8]:[7,7,6,7,7];
   const [vw,vh]=dims[i];
   const fit=Math.min((vw||w)/w,(vh||h)/h);
   const uw=w*fit/(vw||w),uh=h*fit/(vh||h);
   const {fx,fy}=liveFilms[i];
   rows.forEach((cols,j)=>{
     for(let k=0;k<cols;k++){
       const tx=x+(k+.5)*w/cols,ty=y+(j+.5)*h/rows.length;
       const box=[tx,ty,w/cols,h/rows.length];
       const crop=[fx*(1-uw)+k*uw/cols,fy*(1-uh)+j*uh/rows.length,uw/cols,uh/rows.length];
       dest.push({x:tx-cx,y:cy-ty,box,crop,i,group:[x,y,w,h]});
     }
   });
 });
 const mapping=pairTiles(dest),data=new Float32Array(70*16);
 mapping.forEach(({box,crop,i,group},id)=>{
   const p=centers[id];
   data.set([...box,...crop,...group,i,p.x,p.y,p.z],id*16);
 });
 sheets(1,destinations,70,data); wallKey=key;
}
function projectWall(S){
 locateCells(S);
 let ready=true;
 for(let i=0;i<5;i++){
   const f=liveFilms[i],v=f.v;
   gl.uniform1i(ribbon['moving'+i],5+i);
   if(v.readyState<2){ready=false;continue}
   if(S.four<.26||f.at===v.currentTime)continue;
   bind(5+i,filmTextures[i]);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,v);
   f.at=v.currentTime;
 }
 gl.uniform1f(ribbon.live,ready?1:0);
}

function mosaic(S){
 if(S.three<.28||S.four>=.955)return;
 gl.bindVertexArray(ribbons);gl.useProgram(ribbon.p);
 gl.disable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);
 gl.clear(gl.DEPTH_BUFFER_BIT);
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 gl.uniform1i(ribbon.cubes,2);gl.uniform1i(ribbon.filmMap,0);
 gl.uniform2f(ribbon.view,innerWidth,innerHeight);
 gl.uniform2f(ribbon.center,...S.loop);
 gl.uniform2f(ribbon.cubeFocus,(S.center[0]+1)*.5*innerWidth,.5*(1-S.center[1])*innerHeight);
 gl.uniform1f(ribbon.halfSpan,S.span/2);
 gl.uniform1f(ribbon.cubeWidth,S.lens*.5*innerHeight);
 gl.uniform1f(ribbon.t,S.time);gl.uniform1f(ribbon.split,S.three);

 gl.uniform1i(ribbon.landing,1);
 gl.uniform1f(ribbon.openT,S.four);projectWall(S);
 gl.drawElements(gl.TRIANGLES,ribbonIndices,gl.UNSIGNED_SHORT,0);
 gl.disable(gl.BLEND);gl.bindVertexArray(null);
}
const ink=$('#ink'),pen=ink.getContext('2d'),home=document.documentElement;
const gallery=$('#gallery'),cover=document.querySelector('#cube canvas');
const films=['simPanel','lead','fr3','arx','yam'].map(id=>$('#'+id));
const liveFilms=films.map((el,i)=>({v:el.querySelector('video'),fx:i===2?.32:.5,fy:i===1?.20:.5}));

// The layout is shared by the flying tiles, the playing films and the cube.
function galleryLayout(w,h){
 const phone=w/h<=.8;
 const cx=w/2,cy=h*(phone?.56:.559);
 const gap=min(.012*w,.017*h);
 const W=phone?min(w*.905,h*.796):min(w*.897,h*1.654);
 const H=phone?min(h*.609,w*1.358):min(h*.552,w*.409);
 const x=cx-W/2,y=cy-H/2;
 const sw=phone?W:(W-gap)*.438,sh=phone?(H-gap)*.484:H;
 const cw=(W-(phone?gap:sw+2*gap))*.5;
 const ch=(H-(phone?sh+2*gap:gap))*.5;
 const first=(phone?sh+gap:sw+gap)/(phone?H+gap:W+gap);
 const panes=[{x,y,w:sw,h:sh}];
 for(let i=0;i<4;i++)panes.push({
   x:x+(phone?0:sw+gap)+(i%2)*(cw+gap),
   y:y+(phone?sh+gap:0)+Math.floor(i/2)*(ch+gap),w:cw,h:ch
 });
 return {phone,cx,cy,oy:h*(phone?.598:.581),gap,panes,naturalW:W+gap,naturalH:H+gap,first};
}
function panels(S){
 const {four,five,layout:L}=S;
 if(four<.863||five>.087){gallery.style.display='none';return}
 const show=ease(.864,.952,four)*(1-ease(.009,.071,five));
 const labels=ease(.88,.992,four)*(1-ease(.001,.064,five));
 gallery.style.display='block';gallery.style.visibility='visible';
 gallery.style.opacity=show;
 gallery.style.setProperty('--veil',labels);
 films.forEach((el,i)=>{
   const {x,y,w,h}=L.panes[i];
   const area=el.style;
   area.width=w+'px';area.height=h+'px';area.opacity=1;
   area.transform='translate3d('+x+'px,'+y+'px,0)';
   area.borderRadius=min(w,h)*(i?.06:.049)+'px';
   const cap=el.querySelector('figcaption');
   cap.style.opacity=labels;
   cap.style.transform='translateY('+(1-labels)*7+'px)';
   if(i===1)el.querySelector('.tag').style.opacity=labels;
 });
}

// Keep the five videos on the cube face until it starts turning into the hero.
function handoff(S){
 const t=S.five;
 if(t===0&&intro.dataset.step!=='landing')return;
 if(t>0&&intro.dataset.step!=='landing'){
   intro.dataset.step='landing';
   updateMotion();
 }else if(t===0){
   intro.dataset.step='0';
   updateMotion();
 }
 const fade=ease(.501,.852,t);
 canvas.style.opacity=1-fade;
 const props={'--lettering':ease(.624,.826,t),'--bodycopy':ease(.692,.935,t),
    '--rise':(1-ease(.595,.928,t))*13+'px','--rubik':ease(.775,.869,t),'--sea':.44*fade,'--headermix':ease(.699,.969,t)};
 for(const [key,val] of Object.entries(props))home.style.setProperty(key,val);
 if(!t||t>=.96)return;
 const {phone,cx,cy,gap,naturalW,naturalH,first}=S.layout;
 const r=cover.getBoundingClientRect();
 const endUnit=min(r.width,r.height)/5.25;
 const tilt=ease(.31,.879,t);
 const yaw=.63*tilt,pitch=.46*tilt;
 const projection=cos(pitch)+sin(pitch)*(sin(yaw)+cos(yaw));
 const endExtent=cos(.46)+sin(.46)*(sin(.63)+cos(.63));
 const rise=ease(.134,.843,t);
 const x=mix(cx,r.left+r.width*.5,rise),y=mix(cy,r.top+r.height*.5,rise);
 // Compensate for the projected height gained as the side faces become visible.
 const pull=ease(.014,.863,t);
 const short=min(naturalW,naturalH);
 const edge=mix(short,3*endUnit*endExtent,pull)/projection;
 const square=ease(.012,.308,t);
 const width=edge+(naturalW-short)*(1-square),height=edge+(naturalH-short)*(1-square);
 const live=phone
    ?{1:liveFilms[0],3:liveFilms[1],5:liveFilms[2],6:liveFilms[3],8:liveFilms[4]}
    :{3:liveFilms[0],1:liveFilms[1],2:liveFilms[2],7:liveFilms[3],8:liveFilms[4]};
 if(t>.39&&t<.88){
    pen.save();pen.translate(x,y+height*projection*.54);
    pen.scale(width*.61,height*.066);
    const shade=pen.createRadialGradient(0,0,0,0,0,1);
    shade.addColorStop(0,'rgba(54,11,87,.22)');shade.addColorStop(1,'rgba(54,11,87,0)');
    pen.globalAlpha=ease(.394,.669,t)*(1-ease(.76,.88,t));pen.fillStyle=shade;
    pen.fillRect(-1,-1,2,2);pen.restore();
 }
 pen.save();
 ink.style.opacity=1-ease(.862,.952,t);
 projectCubeTiles({ctx:pen,x,y,rx:ink.width/innerWidth,ry:ink.height/innerHeight,
   width,height,tilt,phone,first,split:ease(.035,.307,t),material:ease(.085,.298,t),gutter:gap,
   live,liveMix:1-ease(.419,.686,t),cool:1-ease(.32,.778,t)});
 pen.restore();
}

const params=new URLSearchParams(location.search);
const movie=document.createElement('video'), poster=new Image();
movie.muted=movie.loop=movie.playsInline=true;
movie.preload='auto';
let lastFrame=-1;
function upload(src){
 bind(0,atlas); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
 gl.generateMipmap(gl.TEXTURE_2D);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
}
poster.onload=()=>{if(lastFrame<0&&!finished)upload(poster)};
poster.src='media/intro/mosaic.jpg';
movie.src='media/intro/mosaic.mp4';
// A stop is a stable scene. Both the wheel and automatic tour use this timeline.
const stops=[0,1.72,3.44,6.22,8.75,11.43];
const holds=[3.28,2.97,2.42,3.14,5.02];
const offsets=stops.map((s,i)=>s+holds.slice(0,i).reduce((x,y)=>x+y,0));
const arrow='<svg viewBox="0 0 24 24"><path d="M4 12h16M13 5l7 7-7 7"/></svg>';
const circle='<svg viewBox="0 0 24 24"><rect x="5" y="1.2" rx="7" width="14" height="21.6" stroke-width="1.5"/><path d="M12 6.1v3"/></svg>';
const glyphPlay='<svg viewBox="0 0 24 24"><path d="M6 3.5v17L20 12Z"/></svg>';
const glyphPause='<svg viewBox="0 0 24 24"><path d="M8 5v14m8-14v14" stroke-width="3"/></svg>';
const play=$('#play'),scrollBtn=$('#scrollPrompt'),prev=$('#prev'),next=$('#next');
let destination=0,playhead=0,time=0,elapsed=0,tour=params.has('autoplay'),previousKey='',paused=false;
function timeline(t){
 let s=0;while(s<5&&t>=offsets[s]+holds[s])s++;
 return [s,max(0,min(stops[s],stops[s]+t-offsets[s]))];
}
const copies=$$('.copy'),real=$('#real'),sim=$('#sim'),speedBadge=$('#speed');
const clips=[real,sim,$('#fr3 video'),$('#arx video'),$('#yam video')];
for(const v of clips){v.muted=true;v.playsInline=true;v.loop=true}
let age=0,currentFace=-1,finished=false;
const opening=new Image();
opening.onload=()=>{
 if(currentFace>=0||finished)return;
 bind(4,twistTex);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,opening);
};
opening.src=real.poster;
function status(){
 const key=destination+'-'+tour+'-'+paused;
 if(previousKey===key)return;
 previousKey=key;
 const n=min(4,destination);
 prev.disabled=destination===0;
 play.innerHTML=tour?glyphPause+'Pause':glyphPlay+(paused?'Resume':'Play intro');
 next.innerHTML=arrow;
 next.setAttribute('aria-label',n===4?'Enter website':'Next scene');
 scrollBtn.innerHTML=n===4?'Enter website '+arrow:circle+(n===0?'Scroll to explore':'Scroll to continue');
 scrollBtn.style.visibility=tour?'hidden':'visible';
}
// Preload all five films before the mosaic breaks into its second arrangement.
let prefetched=false;
function project(s){
 if(!prefetched&&s>=stops[2]){
   prefetched=true;
   for(const v of clips.slice(1)){v.preload='auto';v.load()}
 }
 const wallStart=mix(stops[3],stops[4],.394);
 const onWall=s>=wallStart&&s<mix(stops[4],stops[5],.703);
 if(s>=stops[1]*.415&&s<wallStart&&destination!==0&&real.readyState>=1&&!real.seeking&&abs(real.currentTime-3.2)>.04)real.currentTime=3.2;
 clips.forEach((v,j)=>{
   const first=j===0&&s<stops[1]*.39&&real.currentTime<3.2;
   const running=(onWall||first)&&!paused&&!document.hidden;
   if(!running&&!v.paused)v.pause();
   if(running&&v.paused)v.play().catch(()=>{});
 });
}
function display(el,amt,dy=0){
 el.style.opacity=amt;el.style.transform='translateY(calc(-50% + '+dy+'px))';
 el.style.visibility=amt<.001?'hidden':'visible';
}
function glint(t){return .28*Math.exp(-65*t*t)}
function paint(s,t){
 const w=innerWidth,h=innerHeight;
 const dpr=min(devicePixelRatio,2,2560/w,1960/h);
 const W=Math.round(w*dpr),H=Math.round(h*dpr);
 if(canvas.width!==W||canvas.height!==H){
   canvas.width=ink.width=W;canvas.height=ink.height=H;
   gl.viewport(0,0,W,H);pen.setTransform(W/w,0,0,H/h,0,0);
 }
 pen.clearRect(0,0,w,h);
 let i=0;while(i<5&&s>=stops[i+1])i++;
 const step=i===5?5:i+clamp((s-stops[i])/(stops[i+1]-stops[i]));
 const [one,two,three,four,five]=[0,1,2,3,4].map(k=>clamp(step-k));
 const frame=galleryLayout(w,h);
 const aspect=w/h,portrait=aspect<=1.1;
 const release=ease(.083,.827,three),coil=ease(.169,.851,three);
 const base=min(w*(frame.phone?.916:portrait?.79:.635),h*1.014);
 const span=base;
 const anchor=mix(frame.oy,frame.cy,ease(.06,.89,four));
 const loop=[w/2,anchor];
 const center=[0,1-2*anchor/h];
 const sky=[0,mix(center[1],.12,ease(.15,.855,five))];
 const flash=.49*glint(one-.53)+.48*glint(two-.505)+.55*glint(three-.433)+.39*glint(four-.335)+.32*glint(five-.338);
 const S={time:t,step,aspect,center,sky,lens:1/3.72,portrait,one,two,three,four,five,release,coil,flash,intro:s===0?age:1.53,span,loop,layout:frame};
 // All headlines have the same pace and the same baseline.
 const cuts=[one,two,three,four,five];
 copies.forEach((el,j)=>{
   const enter=j?ease(.352,.685,cuts[j-1]):1;
   const leave=j===4?ease(.016,.218,five):ease(.074,.352,cuts[j]);
   display(el,enter*(1-leave),((1-enter)-leave)*min(16,h*.019));
 });
 speedBadge.style.opacity=1-ease(0,.211,one);
 $('nav').style.opacity=$('footer').style.opacity=1-ease(.0,.215,five);
 handoff(S);
 if(movie.readyState>=2&&four<.855){
   const frame=Math.floor(movie.currentTime*18+.008);
   if(lastFrame!==frame){upload(movie);lastFrame=frame}
 }
 if(one<.43&&real.readyState>=2&&abs(real.currentTime-currentFace)>.005){
   bind(4,twistTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,real);
   currentFace=real.currentTime;
 }
 if(five<.87){
   atmosphere(S);
   if(three<.99||!poses[3])assemble(S);
   if(three<.49)solids(S);
   mosaic(S);
 }
 panels(S);

 $('#stage').classList.add('ready');
 status();
}
const controls=new AbortController();
const {signal}=controls;
function retire(){
 if(finished)return;
 finished=true;
 controls.abort();
 home.classList.add('intro-done');
 [movie,...clips].forEach(v=>{v.pause();v.removeAttribute('src');v.load()});
 scope.replaceChildren();
 gl.getExtension('WEBGL_lose_context')?.loseContext();
 if(intro.open)intro.close();
}
intro.addEventListener('close',retire,{once:true});
$('#go').onclick=retire;
function manual(){
 tour=paused=false;movie.play().catch(()=>{});
}
function move(i){
 if(i<0||i>5||finished)return;
 if(i===0&&destination!==0&&real.readyState>=1)real.currentTime=0;
 manual();
 destination=i;status();
}
function autoplay(from=0){
 manual();elapsed=from;tour=true;
 [destination,playhead]=timeline(elapsed);status();
}
next.onclick=scrollBtn.onclick=()=>move(destination+1);
prev.onclick=()=>move(destination-1);
play.onclick=()=>{
 if(tour){tour=false;paused=true;movie.pause();clips.forEach(v=>v.pause())}
 else if(paused)autoplay(elapsed);
 else {
   if(destination===0&&real.readyState>=1)real.currentTime=0;
   autoplay(max(0,offsets[destination]+min(0,playhead-stops[destination])));
 }
 status();
}
let wheelAt=-1000,accepted=-1000,travel=0;
intro.addEventListener('wheel',e=>{
 if(e.ctrlKey||abs(e.deltaY)<abs(e.deltaX))return;
 e.preventDefault();
 const now=performance.now();
 if(now-wheelAt>138)travel=0;
 wheelAt=now;
 if(travel===null||now-accepted<380)return;
 travel+=e.deltaY*(e.deltaMode===0?1:36);
 if(abs(travel)<16)return;
 move(destination+Math.sign(travel));
 travel=null;accepted=now;
},{passive:false,signal});
intro.addEventListener('keydown',e=>{
 if(e.altKey||e.metaKey||e.ctrlKey||e.repeat)return;
 if(e.key===' '&&e.composedPath()[0].closest('button'))return;
 if(['ArrowRight','ArrowDown','PageDown'].includes(e.key))move(destination+1);
 else if(['ArrowLeft','ArrowUp','PageUp'].includes(e.key))move(destination-1);
 else if(e.key==='Home')move(0);
 else if(e.key==='End')move(4);
 else if(e.key===' ')play.click();
 else return;
 e.preventDefault();
},{signal});
let touch;
intro.addEventListener('touchstart',e=>{touch=e.touches[0]},{passive:true,signal});
intro.addEventListener('touchend',e=>{
 if(!touch)return;
 const p=e.changedTouches[0],dx=touch.clientX-p.clientX,dy=touch.clientY-p.clientY;
 touch=null;let d=abs(dy)>abs(dx)?dy:dx;
 if(abs(d)>37)move(destination+Math.sign(d));
},{passive:true,signal});
let last=0;
function draw(now){
 if(finished)return;
 const dt=last?min(.078,(now-last)*.001):0;last=now;
 if(!paused&&!document.hidden){
   time+=dt;
   if(tour){
     elapsed+=dt;
     [destination,playhead]=timeline(elapsed);
     age=max(0,elapsed-offsets[destination]);
   }else{
     const d=stops[destination]-playhead;
     age=d===0?age+dt:0;
     const speed=abs(d)>3.17?1.76:1;
     playhead=abs(d)<=dt*speed?stops[destination]:playhead+Math.sign(d)*dt*speed;
   }
 }
 project(playhead);paint(playhead,time);
 if(playhead===stops[5]){retire();return}
 requestAnimationFrame(draw);
}
document.addEventListener('visibilitychange',()=>{
 if(finished)return;last=0;
 if(document.hidden){movie.pause();clips.forEach(v=>v.pause())}
 else if(!paused)movie.play().catch(()=>{});
},{signal});
canvas.addEventListener('webglcontextlost',retire,{once:true,signal});
movie.play().catch(()=>{});
requestAnimationFrame(draw);
})();
