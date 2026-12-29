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
 float a=.38+.14*sin(t*.37)-.55*drift;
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
 float strength=(1.-.74*drift)*.39+.04;
 for(int i=0;i<3;i++){
  float j=float(i);
  vec2 w=b+vec2(0.,.05*sin(t+j));
  float axis=1.16+.13*j+.09*cos(.51*t+j);
  vec2 q=w/vec2(axis,(.5+.18*j)*scale);
  float d=length(q)-1.,g=d/max(fwidth(d),.0001);
  vec2 pt=vec2(cos(t*.48+2.66*j+.6),sin(t*.48+2.66*j+.6));
  float h=exp(-9.*norm(q-pt));
  c+=vec3(.57,.64,1.)*strength*((.25+1.4*h)*exp(-1.55*g*g)+.10*h*exp(-.002*g*g));
  float k=length(q-pt);
  c+=vec3(.63,.76,1.)*strength*(3.1*exp(-52000.*k*k)+.9*exp(-1800.*k*k));
 }
 c+=(grain(gl_FragCoord.xy)-.5)*.013;
 c=mix(c,c*vec3(.82,.84,.97)+.043*vec3(.36,.18,.80),form);
 c=mix(c,vec3(.92,.904,.996)+vec3(.035,.041,.006)*cos(uv.x*2.6+uv.y*1.8),opening);
 color=vec4(c,1.);
}`);
const stars=program(`
uniform float time,moveS,px,aspect;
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
 glow=(.12+.61*l*l)*(.67+.33*sin(.75*time+i))*(.65+.34*hash(i+251.));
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
 gl.uniform1f(bg.form,S.coil);gl.uniform1f(bg.opening,ease(.18,.76,S.six));
 gl.drawArrays(gl.TRIANGLES,0,3);
 gl.useProgram(stars.p);
 gl.uniform1f(stars.time,S.time);gl.uniform1f(stars.moveS,S.step);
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
 pieces.push({a,first,second,third,zOrder:target[0]+target[1]*.27+target[2]*.07,id:pieces.length});
}
pieces.sort((a,b)=>a.zOrder-b.zOrder);
function assemble(S){
 const {one,two,three,time:t,portrait}=S;
 const m=ease(.11,.90,one),n=ease(.08,.94,two),f=ease(.015,.307,three);
 const pitch=.36-.19*m+.25*n-.16*f+.032*cos(t*.72);
 const yaw=-.52-.16*m+.025*n+.14*f+.11*sin(.67*t+.1);
 const roll=-.07+.097*m-.115*n+.09*f+.028*sin(.82*t);
 const camera=times(spin(Z,roll),times(spin(X,pitch),spin(Y,yaw)));
 const sz0=portrait?min(.755,S.aspect*1.36):min(1.01,.605*S.aspect);
 const size=sz0*(1+.133*m-.186*n+.062*sin(PI*one)-.22*f);
 const idle=.072*sin(t*1.25);
 S.cubeScale=size;
 const twist1=spin(Y,PI*.5*(m-.054*sin(m*TAU)));
 const twist2=spin(X,-PI*.5*(n-.052*sin(n*TAU)));
 const twist3=spin(Y,-PI*.5*f);
 for(let i=0;i<count;i++){
    const b=pieces[i], col=b.a;
    let q=times(camera,times(b.third?twist3:I,times(b.second?twist2:I,b.first?twist1:I)));
    const spread=ease(.13,.51,three);
    let p=mul(turn(q,col),size*(1+spread*.44));
    p[1]+=idle;
    let dim=[1,1,1].map(()=>.494*size*(1-.25*spread));
    q=times(spin(Y,spread*.28*sin(i)),q);
    if(b.id===22){
      const lift=1-ease(0,.32,one);
      p=blend(p,[-.015*size,idle-.025,2.26*size],lift);
      q=between(q,times(spin(Y,-.080+.055*sin(t)),spin(X,.036+.013*cos(t))),lift);
      const zoom=1+.058*ease(0,.94,S.intro);
      dim=blend(dim,mul([1.39,1.0425,.14],size*zoom),lift);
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
 if(block.x==22.&&f==0.)image=mix(texture(demo,uv).rgb,image,smoothstep(.17,.365,one));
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
 float delay=.29+.33*(.5+.5*sin(block.x*71.+f*1.9));
 open=max(open,smoothstep(delay-.17,delay+.18,two));
 vec3 glass=mix(vec3(.030,.039,.113),sky*.62,light*light*.88);
 glass+=sky*(.076+.19*spec+.11*rim)+vec3(.11,.104,.142)*smoothstep(.03,.86,h);
 glass+=vec3(.21,.22,.36)*glow(h-.40,.18)*.23;
 glass*=.87+.13*xy.y+.034*sin(xy.x+P.x);
 float pulse=glow(one-.55,.29)*block.y+glow(two-delay,.22)+glow(three-.22,.17);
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
 c+=ring*mix(sky*.35,ice,.10+.85*hot+.8*sig);
 c+=ice*(.042+hot*.26+sig*.16)*glow(d+.008,.065);
 c+=ice*hot*.17*glow(d+.018,.26);
 c+=sky*rim*.20;
 c+=glow(ext-.127,.016)*(.085+.38*hot+.28*sig)*vec3(.78,.84,1.);
 c+=flight*ice*(.03+.13*trail);

 float edgeTime=.22+.078*fract(sin(block.x*7.21)*467.)+.042*box.y;
 float vanish=smoothstep(edgeTime,edgeTime+.144,three);
 color=vec4(c+ice*vanish*.12,1.-vanish);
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
uniform float cubeWidth,halfSpan,t,split,exitT,sizeK;
out vec2 face,pic;
out float vDepth,vPhase,vFade,vLight,bank;
flat out float vid;
vec3 rx(vec3 a,float q){return vec3(a.x,cos(q)*a.y-sin(q)*a.z,sin(q)*a.y+cos(q)*a.z);}
vec3 ry(vec3 a,float q){return vec3(cos(q)*a.x+sin(q)*a.z,a.y,-sin(q)*a.x+cos(q)*a.z);}
void main(){
 float index=rect.z;
 float lag=fract(index*.6180339+.2);
 vec3 pos=rx(ry(panel,.125*sin(t*.58)*sizeK),(.075+.049*cos(t*.84))*sizeK);
 float f=smoothstep(.177+.124*lag,.805+.14*lag,split);
 float q=smoothstep(.048+.10*lag,.55+.115*lag,exitT);
 face=rect.xy;
 bank=details.w;
 vid=mod(index*13.+3.,70.);
 vPhase=rect.w;
 vDepth=pos.z;vLight=pos.x;
 vec2 at=vec2(1.,-1.)*pos.xy*(halfSpan/3.075)/(1.-.063*pos.z);
 vec2 target=center+at;
 int j=int(details.z);
 vec4 base=texelFetch(cubes,ivec2(0,j),0);
 float radius=length(texelFetch(cubes,ivec2(1,j),0).xyz);
 float zoom=cubeWidth/(1.-.071*base.z);
 // Orient each outgoing picture to the nearer edge of its destination to keep it upright.
 float angle=6.283185*(floor(index*.5)+.48*mod(index,2.)+.355)/35.;
 vec2 flow=vec2(2.65*cos(angle),2.36*cos(2.*angle));
 float theta=atan(flow.y,flow.x);
 float turn=1.57079633*floor(theta/1.57079633+.5);
 vec2 front=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*(face*vec2(1.,-1.));
 vec2 source=cubeFocus+(vec2(base.x,-base.y)+front*radius*.84)*zoom;
 float arch=sin(3.141593*f);
 vec2 hand=mix(source,target,f)+arch*halfSpan*vec2(.098*pos.x,-.105*pos.y+.068*cos(index*2.4));
 hand+=vec2(arch*.16*(hand.y-center.y),-arch*.125*(hand.x-center.x));
 vec4 dest=texelFetch(landing,ivec2(0,int(index)),0);
 vec4 axes=texelFetch(landing,ivec2(1,int(index)),0);
 vec2 tile=dest.xy+axes.xy*front.x+axes.zw*front.y;
 vec2 place=mix(hand,tile,q)+sin(3.141593*q)*halfSpan*vec2(pos.x*.073,-.1-.17*lag);
 float depth=mix(mix(base.z-.5,pos.z,f),dest.z,q);
 gl_Position=vec4((2.*place/view-1.)*vec2(1.,-1.),-.155*depth,1.);
 pic=mix(front,details.xy, f*(1.-q));
 vFade=smoothstep(.17+.107*lag,.325+.073*lag,split)*(1.-smoothstep(.50+.045*lag,.69+.06*lag,exitT));
}`,`
in vec2 face,pic;
in float vDepth,vPhase,vFade,vLight,bank;
flat in float vid;
uniform sampler2D filmMap;
uniform float t,split,exitT,sizeK;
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
 vec3 photo=c*(.89+.09*vDepth+.095*pulse)+.055*ice;
 photo+=pow(max(0.,face.y),3.)*.047*ice;
 vec3 wall=mix(seam,photo,inside);
 wall=mix(wall,wall*vec3(.89,.89,1.03)+.063*ice,.54);
 float trim=soft((edge+.012)/(.018+.6*aa));
 float side=1.-smoothstep(.908,1.,face.y*bank);
 wall+=ice*(.164+.085*pulse+.132*reverse)*trim;
 wall+=ice*(1.-side)*(.53+.98*pulse+.69*reverse);
 wall=mix(wall,vec3(.16,.105,.31),.64*occluded);
 wall+=ice*.094*soft((split-.69)*7.);
 color=vec4(wall,vFade);
}`);
const ribbons=gl.createVertexArray(),landMap=texture(1,gl.NEAREST);
const destinations=new Float32Array(70*8);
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
     centers[id]={id,x:p[0],y:p[1]};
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
 const byX=centers.slice().sort((a,b)=>a.x-b.x);
 byX.forEach(({id},k)=>{
   for(let i=id*78*11+9;i<(id+1)*78*11;i+=11)coords[i]=Math.floor(k*27/70);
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
function uploadDocks(){
 bind(1,landMap);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,2,70,0,gl.RGBA,gl.FLOAT,destinations);
}
uploadDocks();
function mosaic(S){
 if(S.three<.208||S.six>.77)return;
 gl.bindVertexArray(ribbons);gl.useProgram(ribbon.p);
 gl.disable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);
 if(S.three>.196)gl.clear(gl.DEPTH_BUFFER_BIT);
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 gl.uniform1i(ribbon.cubes,2);gl.uniform1i(ribbon.landing,1);gl.uniform1i(ribbon.filmMap,0);
 gl.uniform2f(ribbon.view,innerWidth,innerHeight);
 gl.uniform2f(ribbon.center,...S.loop);
 gl.uniform2f(ribbon.cubeFocus,(S.center[0]+1)*.5*innerWidth,.5*(1-S.center[1])*innerHeight);
 gl.uniform1f(ribbon.halfSpan,S.span/2);
 gl.uniform1f(ribbon.cubeWidth,S.lens*.5*innerHeight);
 gl.uniform1f(ribbon.t,S.time);gl.uniform1f(ribbon.split,S.three);
 gl.uniform1f(ribbon.exitT,S.six);
 gl.uniform1f(ribbon.sizeK,1.-.62*S.four);
 gl.drawElements(gl.TRIANGLES,ribbonIndices,gl.UNSIGNED_SHORT,0);
 gl.disable(gl.BLEND);gl.bindVertexArray(null);
}

// Target the live homepage canvas. Its projection accounts for the actual viewport and wordmark size.
const ink=$('#ink'),pen=ink.getContext('2d'),home=document.documentElement;
const heroPath=document.getElementById('rua-loop');
const lengthLoop=heroPath.getTotalLength();
const stamp=Array.from({length:257},(_,i)=>heroPath.getPointAtLength(lengthLoop*i/256));
let anchor=null,signature,landingSize='';
function measure(){
 const box=document.getElementById('cube').getBoundingClientRect();
 const r=document.getElementById('title').getBoundingClientRect();
 const scale=min(r.width/2376,r.height/576);
 signature={x:r.x+r.width*.5+260*scale,y:r.y+r.height*.5-4*scale,s:scale};
 const tileData=projectCubeTiles().map(({x,y,u,v,size},j)=>{
   const half=box.width*size*.5;
   return [box.x+(.5+x)*box.width,box.y+(.5+y)*box.height,j/45,0,u[0]*half,u[1]*half,v[0]*half,v[1]*half];
 });
 if(!tileData.length)return;
 const sorted=tileData.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 centers.slice().sort((a,b)=>a.x-b.x||b.y-a.y).forEach(({id},i)=>{
   destinations.set(sorted[Math.floor(i*sorted.length/70)],8*id);
 });
 uploadDocks();
 anchor=[.1,.36,.64,.90].map(k=>sorted[Math.floor(k*sorted.length)]);
 landingSize=innerWidth+':'+innerHeight;
}
function handoff(S){
 if(S.six<=0&&intro.dataset.step!=='landing')return;
 const x=S.six;
 if(x>0&&intro.dataset.step!=='landing'){
   intro.dataset.step='landing';updateMotion();landingSize='';
 }else if(x===0&&intro.dataset.step==='landing'){
   intro.dataset.step='0';updateMotion();
 }
 if(x>0&&landingSize!==innerWidth+':'+innerHeight)measure();
 const fade=ease(.44,.76,x);
 canvas.style.opacity=1.-fade;
 const props={'--lettering':ease(.66,.866,x),'--bodycopy':ease(.726,.979,x),'--rise':(1-ease(.70,.987,x))*16+'px','--rubik':ease(.37,.61,x),'--sea':.44*fade,'--headermix':ease(.73,1,x)};
 for(const [key,val] of Object.entries(props))home.style.setProperty(key,val);
}
function traceBrand(S){
 const x=S.six;
 if(x<=.02||x>=.962||!signature)return;
 const a=ease(.25,.832,x),c=signature;
 const opacity=ease(.024,.244,x)*(1-ease(.812,.96,x));
 const cx=mix(S.loop[0],c.x,a),cy=mix(S.loop[1],c.y,a);
 const radius=S.span/6.15;
 pen.save();
 pen.beginPath();
 for(let i=0;i<=256;i++){
   const t=i/256*TAU, p=stamp[i];
   const u=mix(-2.65*sin(t)*radius,(p.x-1448)*c.s,a);
   const v=mix(-1.18*sin(2*t)*radius,(p.y-284)*c.s,a);
   pen.lineTo(cx+u,cy+v);
 }
 pen.closePath();
 const fade=ease(.16,.62,x);
 const half=mix(radius*2.65,182*c.s,a);
 const gradient=pen.createLinearGradient(cx-half,cy+.4*half,cx+half,cy-.4*half);
 const tint=(a,b)=>'rgb('+blend(a,b,fade).join(',')+')';
 gradient.addColorStop(0,tint([213,184,255],[156,71,252]));
 gradient.addColorStop(.52,tint([172,222,255],[73,112,250]));
 gradient.addColorStop(1,tint([156,234,255],[54,142,249]));
 pen.strokeStyle=gradient;pen.lineJoin=pen.lineCap='round';
 pen.globalAlpha=opacity;
 pen.shadowColor='#a984ffa0';pen.shadowBlur=22*(1-a);
 pen.lineWidth=mix(max(1.9,S.span*.008),max(2.5,c.s*80),a);
 pen.stroke();
 pen.globalAlpha=.74*opacity*(1-a);
 pen.strokeStyle='#e9f8ff';pen.lineWidth=max(1.1,.0029*S.span);pen.stroke();pen.restore();
}
const figures=[$('#arx'),$('#lead'),$('#fr3'),$('#yam')],simFrame=$('#simPanel'),gallery=$('#gallery');
const caption=$('#fr3 figcaption');
function branch(S,x,y,a,number){
 if(a<=0)return;
 const [sx,sy]=S.loop,dx=x-sx,dy=y-sy;
 const side=dx<0?-1:1;
 const bend=abs(dx)<15?S.span*.25*side:0;
 const A=[sx,sy+S.span*.036],B=[sx+dx*.036+bend,sy+dy*.81],C=[x,y-dy*.64],D=[x,y];
 const point=u=>[0,1].map(i=>A[i]*(1-u)**3+3*B[i]*(1-u)**2*u+3*C[i]*u*u*(1-u)+D[i]*u**3);
 const color=side<0?'#c6afff':'#95e2ff';
 pen.save();pen.strokeStyle=color;pen.globalAlpha=.69*a*(1-ease(.01,.28,S.six));
 pen.beginPath();pen.moveTo(...A);
 for(let i=1;i<=64;i++)pen.lineTo(...point(i*a/64));
 pen.lineWidth=clamp(innerWidth/1800)*.57+1;pen.stroke();
 const time=a<.999?a:(S.time*.48+.163*number)%1;
 const tail=max(0,time-.141);
 const tint=pen.createLinearGradient(...point(tail),...point(time));
 tint.addColorStop(0,'rgba(130,155,255,0)');tint.addColorStop(1,color);
 pen.strokeStyle=tint;pen.lineWidth=max(1.75,innerHeight*.0026);pen.shadowBlur=10;pen.shadowColor=color;
 pen.globalAlpha*=1.95;pen.beginPath();
 for(let i=0;i<=18;i++)pen.lineTo(...point(mix(tail,time,i/18)));
 pen.stroke();pen.restore();
}
// Scene 5 opens two synchronized views. Both move into the four-camera layout
// on the next scroll, driven by the same reversible progress as the title.
function panels(S){
 const {four,five,six}=S;
 if(four<.12||six>=.72){gallery.style.visibility='hidden';return}
 gallery.style.visibility='visible';
 const w=innerWidth,h=innerHeight,tall=w/h<.93;
 const fan=ease(.02,.95,five),exchange=ease(.17,.62,five);
 const pairW=min((tall?.426:.372)*w,h*.431);
 const pairStep=pairW+min(w*.044,h*.066);
 const manyW=tall?min(.418*w,.282*h):min(.211*w,.369*h);
 const manyH=manyW*(tall?.704:.75);
 const manyStep=manyW+min(w*.024,h*.036);
 const compact=five>.425;
 if(caption.dataset.compact!==String(compact)){
   caption.innerHTML=compact?'Single-arm Franka FR3':'<span>Real robots</span><small>Single-arm Franka FR3</small>';
   caption.dataset.compact=String(compact);
 }
 const toCube=ease(.024,.547,six);
 function place(el,i,x,y,W,H,visibility){
   let transform='translate3d('+(x-W*.5)+'px,'+(y-H*.5)+'px,0)';
   if(toCube>0&&anchor){
     const v=anchor[i],k=toCube,half=mix(W*.5,0,k),tallHalf=mix(H*.5,0,k);
     const ax=half+k*v[4],ay=k*v[5],bx=k*v[6],by=tallHalf+k*v[7];
     const xx=mix(x,v[0],k)-ax-bx,yy=mix(y,v[1],k)-ay-by;
     transform='matrix('+[2*ax/W,2*ay/W,2*bx/H,2*by/H,xx,yy]+')';
   }
   el.style.width=W+'px';el.style.height=H+'px';el.style.transform=transform;
   el.style.opacity=visibility*(1-ease(.389,.588,six));
   const oldLabel=el===simFrame||(i===2&&!compact);
   const labelFade=oldLabel?1-ease(.035,.29,five):ease(.63,.94,five);
   el.querySelector('figcaption').style.opacity=labelFade*(1-ease(0,.128,six));
   if(el===figures[1])el.querySelector('.tag').style.opacity=1-ease(0,.1,six);
 }
 for(let i=0;i<4;i++){
   const outer=i===0||i===3,sign=i<2?-1:1;
   const feed=outer?ease(.07,.76,five):ease(.2,.61,four);
   const pop=outer?ease(.18,.86,five):ease(.4,.87,four);
   const finalX=(tall?sign*.5:i-1.5)*manyStep;
   const finalY=tall?h*.642+(outer?.5:-.5)*(manyH+min(.069*h,.146*w)):.652*h;
   const x=w*.5+mix(sign*pairStep*.5,finalX,fan);
   const y=mix(.63*h,finalY,fan)+(1-pop)*h*.027-(outer?0:.033*h)*sin(fan*PI);
   const scale=outer?.72+.28*pop:.91+.09*pop;
   const W=(outer?manyW:mix(pairW,manyW,fan))*scale;
   const H=(outer?manyH:mix(pairW*.75,manyH,fan))*scale;
   if(!(tall&&outer))branch(S,x,y-H*.5,feed,i);
   if(i===1){
     place(simFrame,i,x,y,W,H,pop*(1-exchange));
     place(figures[i],i,x,y,W,H,pop*exchange);
   }else place(figures[i],i,x,y,W,H,pop);
 }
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
const titles=['The cube','The transfer problem','Diverse environments','Seven simulators, one policy','Generalization','Real robots'];
const chapters=titles.map((name,i)=>{
 const el=document.createElement('button');
 el.setAttribute('aria-label',name);
 el.onclick=()=>move(i);
 $('#steps').appendChild(el);return el;
});
// A stop is a stable scene. Both the wheel and automatic tour use this timeline.
const stops=[0,1.81,3.59,6.39,8.87,10.52,13.57];
const holds=[3.45,2.65,2.16,3.22,4.06,5.65];
const offsets=stops.map((s,i)=>s+holds.slice(0,i).reduce((x,y)=>x+y,0));
const arrow='<svg viewBox="0 0 24 24"><path d="M4 12h16M13 5l7 7-7 7"/></svg>';
const circle='<svg viewBox="0 0 24 24"><rect x="5" y="1.2" rx="7" width="14" height="21.6" stroke-width="1.5"/><path d="M12 6.1v3"/></svg>';
const glyphPlay='<svg viewBox="0 0 24 24"><path d="M6 3.5v17L20 12Z"/></svg>';
const glyphPause='<svg viewBox="0 0 24 24"><path d="M8 5v14m8-14v14" stroke-width="3"/></svg>';
const play=$('#play'),scrollBtn=$('#scrollPrompt'),prev=$('#prev'),next=$('#next');
let destination=0,playhead=0,time=0,elapsed=0,tour=params.has('autoplay'),previousKey='',paused=false;
function timeline(t){
 let s=0;while(s<6&&t>=offsets[s]+holds[s])s++;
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
 const n=min(5,destination);
 $('#index').textContent='0'+(n+1);
 chapters.forEach((el,i)=>{if(i===n)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current')});
 prev.disabled=destination===0;
 play.innerHTML=tour?glyphPause+'Pause':glyphPlay+(paused?'Resume':'Play intro');
 next.innerHTML=arrow;
 next.setAttribute('aria-label',n===5?'Enter website':'Next scene');
 scrollBtn.innerHTML=n===5?'Enter website '+arrow:circle+(n===0?'Scroll to explore':'Scroll to continue');
 scrollBtn.style.visibility=tour?'hidden':'visible';
}
// The two middle views keep playing as the last pair joins them.
let prefetched=false;
function project(s){
 if(!prefetched&&s>=stops[2]){
   prefetched=true;
   for(const v of clips.slice(1)){v.preload='auto';v.load()}
 }
 const galleryStart=mix(stops[3],stops[4],.35);
 const expand=mix(stops[4],stops[5],.14);
 const landing=mix(stops[5],stops[6],.56);
 const active=[
   (s===0&&real.currentTime<3.2)||(s>=expand&&s<landing),
   s>=galleryStart&&s<mix(stops[4],stops[5],.65),
   s>=galleryStart&&s<landing,
   s>=expand&&s<landing,
   s>=expand&&s<landing
 ];
 if(s>0&&s<expand&&destination!==0&&real.readyState>=1&&!real.seeking&&abs(real.currentTime-3.2)>.04)real.currentTime=3.2;
 clips.forEach((v,j)=>{
   const running=active[j]&&!paused&&!document.hidden;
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
 let i=0;while(i<6&&s>=stops[i+1])i++;
 const step=i===6?6:i+clamp((s-stops[i])/(stops[i+1]-stops[i]));
 const [one,two,three,four,five,six]=[0,1,2,3,4,5].map(k=>clamp(step-k));
 const release=ease(.0,.46,three),coil=ease(.25,.95,three),small=ease(.01,.615,four);
 const aspect=w/h,portrait=aspect<=1.1,phone=aspect<.93;
 const side=portrait?0:.394+.014*sin(one*PI);
 const initialY=portrait?-.253:0;
 const grid=phone?ease(.04,.9,five):0;
 const span=mix(min(w*(portrait?.654:.556),h*.958),min(w*(phone?.52:.327),h*(.395-.075*grid)),small);
 const loop=[w/2,h*mix(portrait?.594:.578,phone?.346-.041*grid:.313,small)];
 const center=[side*(1-release),mix(initialY,1-loop[1]*2/h,release)];
 const sky=[center[0],mix(center[1],-.018,small)];
 const flash=glint(one-.5)+glint(two-.54)+.4*glint(three-.32)+.22*glint(three-.78)+.46*glint(four-.474);
 const S={time:t,step,aspect,center,sky,lens:1/3.72,portrait,one,two,three,four,five,six,release,coil,flash,intro:s===0?age:1,span,loop};
 const alpha=[1-ease(.025,.37,one),ease(.46,.89,one)*(1-ease(.06,.39,two)),ease(.44,.91,two)*(1-ease(.015,.285,three)),ease(.65,.982,three)*(1-ease(.006,.26,four)),ease(.315,.675,four)*(1-ease(.02,.441,five)),ease(.49,.928,five)*(1-ease(.024,.252,six))];
 copies.forEach((el,j)=>display(el,alpha[j],(1-alpha[j])*(step>j?-18:21)));
 speedBadge.style.opacity=1-ease(0,.211,one);
 $('nav').style.opacity=$('footer').style.opacity=1-ease(.0,.215,six);
 handoff(S);
 if(movie.readyState>=2&&six<.78){
   const frame=Math.floor(movie.currentTime*18+.008);
   if(lastFrame!==frame){upload(movie);lastFrame=frame}
 }
 if(one<.378&&real.readyState>=2&&abs(real.currentTime-currentFace)>.005){
   bind(4,twistTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,real);
   currentFace=real.currentTime;
 }
 if(six<.77){
   atmosphere(S);
   if(three<1||!poses[3])assemble(S);
   if(three<.468)solids(S);
   mosaic(S);
 }
 panels(S);
 traceBrand(S);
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
 if(i<0||i>6||finished)return;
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
 else autoplay(max(0,offsets[destination]+min(0,playhead-stops[destination])));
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
 else if(e.key==='End')move(5);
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
 const dt=last?min(.096,(now-last)*.001):0;last=now;
 if(!paused&&!document.hidden){
   time+=dt;
   if(tour){
     elapsed+=dt;
     [destination,playhead]=timeline(elapsed);
     age=max(0,elapsed-offsets[destination]);
   }else{
     const d=stops[destination]-playhead;
     age=d===0?age+dt:0;
     const speed=abs(d)>3.17?2.12:1;
     playhead=abs(d)<=dt*speed?stops[destination]:playhead+Math.sign(d)*dt*speed;
   }
 }
 project(playhead);paint(playhead,time);
 if(playhead===stops[6]){retire();return}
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
