// A single clock per illustration drives the geometry, captions and step controls.
(() => {
  'use strict';
  const plum = '#660874', ink = '#251b36', muted = '#635973';
  const teal = '#087e78', coral = '#bd4a2a', line = '#dfd9e9';
  const clamp = value => Math.max(0, Math.min(1, value));
  const mix = (a, b, t) => a + (b - a) * t;
  function ease(t, a, b) {
    const x = clamp((t - a) / (b - a));
    return x * x * (3 - 2 * x);
  }

  // Use a fixed height in drawing units. Extra space on wide screens goes between objects.
  function drawing(canvas) {
    const c = canvas.getContext('2d');
    const scale = canvas.clientHeight / 288;
    const w = canvas.clientWidth / scale;
    const density = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(canvas.clientWidth * density);
    canvas.height = Math.round(canvas.clientHeight * density);
    c.setTransform(canvas.width / w, 0, 0, canvas.height / 288, 0, 0);
    c.lineJoin = c.lineCap = 'round';
    function finish(fill, stroke, thick = 1) {
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = thick; c.stroke(); }
    }
    function path(points, stroke, thick = 1, fill) {
      c.beginPath();
      for (const [x,y] of points) c.lineTo(x,y);
      if (fill) c.closePath();
      finish(fill,stroke,thick);
    }
    function box(x,y,width,height,r,fill,stroke,thick) {
      c.beginPath();
      c.roundRect(x,y,width,height,r);
      finish(fill,stroke,thick);
    }
    function oval(x,y,rx,ry,fill,stroke,thick) {
      c.beginPath();
      c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
      finish(fill,stroke,thick);
    }
    function text(value,x,y,size = 15,color = ink,weight = 550,align = 'center') {
      c.font = weight + ' ' + size * Math.max(1,.88/scale) + 'px Inter, sans-serif';
      c.fillStyle = color;
      c.textAlign = align;
      c.textBaseline = 'middle';
      c.fillText(value,x,y);
    }
    function gradient(x,y,dx,dy,...colors) {
      const g = c.createLinearGradient(x,y,x+dx,y+dy);
      colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
      return g;
    }
    return {c,w,path,box,oval,text,gradient};
  }

  // The block and both jaws share a projected contact plane. The cube only moves after closure.
  function cube(d,x,y,size,blue = false) {
    const {c,path,box,gradient} = d;
    c.save();
    c.translate(x,y);
    c.scale(size/36,size/36);
    const top = blue ? '#b1d6fc' : '#ff9e85';
    const side = blue ? '#4572bc' : '#b72c38';
    const front = blue ? ['#77b1ef','#547cd0'] : ['#ff745e','#e44343'];
    path([[-22,-32],[-12,-40],[22,-40],[12,-32]],top,1,top);
    path([[12,-32],[22,-40],[22,-6],[12,2]],side,1,side);
    box(-22,-32,34,34,1.1,gradient(0,-32,0,32,...front));
    path([[-21,-32],[12,-32],[21,-39]],'#ffffff80',1.2);
    c.restore();
  }

  function gripper(d,x,y,gap) {
    const {c,box,gradient,path} = d;
    c.save();
    c.translate(x,y);
    const steel = gradient(-26,0,52,0,'#aba8c1','#fbfbff','#e4e3f3','#aca9c9');
    box(-13,-29,26,25,5,steel,'#9189aa');
    box(-14,-17,28,5,1.5,plum);
    box(-33,-9,66,14,4,gradient(0,-9,0,14,'#68667f','#27243d'),'#29233b');
    box(-24,-6,48,4,2,'#17172b');
    for (const side of [-1,1]) {
      c.save();
      c.scale(side,1);
      box(gap,-4,10,12,2,'#d0cfe1','#635a7c');
      path([[gap+2,7],[gap+8,7],[gap+8,22],[gap+5,34],[gap,34],[gap,16]],'#312d46',1,'#464362');
      box(gap-1,19,3,15,1,'#232035');
      box(gap+2,9,2,15,1,'#847e9c');
      c.restore();
    }
    c.restore();
  }

  // Two-link inverse kinematics in the arm's vertical plane, solved from the wrist target.
  function arm(d,x,y) {
    const {c,path,box,oval,gradient} = d;
    const sx = 50, sy = 117, wy = y-25;
    const dx = x-sx, dy = wy-sy, span = Math.hypot(dx,dy);
    const offset = Math.sqrt(94*94 - span*span/4);
    const ex = sx+dx/2+dy*offset/span, ey = sy+dy/2-dx*offset/span;
    const shell = gradient(18,0,67,0,'#958baa','#faf9ff','#dfdeef','#817d9a');
    oval(50,174,54,10,'#49376b12');
    box(15,157,70,14,5,'#423955');
    oval(50,169,35,8,'#473958');
    oval(50,157,35,9,'#a49db7');
    box(22,129,56,30,5,shell);
    oval(50,157,28,6,shell);
    oval(50,129,28,7,'#e4e1f0');
    box(26,121,48,10,4,'#453553');
    function link(ax,ay,bx,by,r) {
      const len = Math.hypot(bx-ax,by-ay);
      c.save();
      c.translate(ax,ay);
      c.rotate(Math.atan2(by-ay,bx-ax));
      box(0,-r,len,2*r,r,gradient(0,-r,0,2*r,'#9691ad','#fafbff','#e5e3f2','#bab5d2'),'#9189a8');
      path([[18,-r*.36],[len-20,-r*.36]],'#fff',2);
      path([[23,r*.66],[len-24,r*.66]],'#9d98b6',1);
      c.restore();
    }
    function joint(px,py,r) {
      oval(px,py,r,r,'#faf9ff','#a29ab8',1.4);
      oval(px,py,r*.77,r*.77,gradient(px,py-r,0,r*2,'#817491','#211f38'));
      oval(px,py,r*.5,r*.5,'#514061','#ded9ec',1);
      oval(px,py,r*.26,r*.26,'#eae2f7');
    }
    link(sx,sy,ex,ey,16);
    link(ex,ey,x,wy,13);
    joint(sx,sy,21);
    joint(ex,ey,17);
    joint(x,wy,13);
  }

  function focus(d,x,y,size,amount) {
    const {c,path} = d;
    c.save();
    c.globalAlpha *= amount;
    for (const a of [-1,1]) for (const b of [-1,1]) {
      path([[x+a*size*.58,y+b*size],[x+a*size,y+b*size],[x+a*size,y+b*size*.58]],teal,2.5);
    }
    c.restore();
  }

  function grasp(d,t) {
    const {c,w,path,box,oval,text,gradient} = d;
    const lock = ease(t,.4,1.95), measure = ease(t,2.65,4.3);
    const reach = ease(t,5.8,6.95), lower = ease(t,7.1,8.1);
    const close = ease(t,8.25,9.05), lift = ease(t,9.25,10.55);
    const camera = .195*w, cw = Math.min(.32*w,208), cx = camera+.15*cw;
    const scale = Math.min(1,w*.54/289);
    const left = w*.695-136*scale, top = 216-184*scale;
    text('Camera input',camera,26,15,ink,620);
    text('Robot coordinates',w*.70,26,15,ink,620);

    // Simulated RGB-D crop. The near and far faces become a small colored point cloud.
    c.save();
    box(camera-cw/2,51,cw,158,12,gradient(0,51,0,158,'#e8ecfa','#f4f2fb'),'#d4ccdf');
    c.clip();
    for (let i=-6;i<=6;i++) {
      path([[camera+i*25,51],[camera+i*25,209]],'#d8d9e9',.8);
      path([[0,130+i*25],[w,130+i*25]],'#d8d9e9',.8);
    }
    oval(camera-.22*cw,105,23,5,'#374b7925');
    cube(d,camera-.22*cw,102,32,true);
    oval(cx,169,30,7,'#47253f27');
    cube(d,cx,167,41);
    const scan = mix(53,212,ease(t,.1,2.3));
    box(camera-cw/2,scan-44,cw,44,0,gradient(0,scan-44,0,44,'#14aca000','#14aca042'));
    path([[camera-cw/2,scan],[camera+cw/2,scan]],'#169f99',2);
    focus(d,cx,145,33+14*(1-lock),lock);
    if (measure) {
      c.globalAlpha = measure;
      for (let i=-3;i<=3;i++) for (let j=-3;j<=3;j++) {
        oval(cx+6*i,145+6*j,1.4,1.4,'#fff9fa');
      }
    }
    c.restore();

    c.save();
    c.translate(left,top);
    c.scale(scale,scale);
    const surface = [[-10,199],[223,199],[287,149],[54,149]];
    path(surface,'#d6d2e6',1,'#edebf6');
    for (let i=1;i<9;i++) path([[-10+26*i,199],[54+26*i,149]],'#d6d2e6');
    for (let i=1;i<5;i++) path([[-10+12.8*i,199-10*i],[223+12.8*i,199-10*i]],'#d6d2e6');
    c.save();
    c.globalAlpha = measure;
    c.setLineDash([4,4]);
    path([[50,174],[220,174],[207,184],[207,130-40*lift]],teal,1.5);
    c.restore();
    oval(207,186,29+lift*2,6+lift*2,lift>.5?'#42295216':'#4229522d');
    const gx = mix(146,207,reach), gy = 91+44*lower-55*lift;
    arm(d,gx,gy);
    cube(d,207,184-55*lift,36);
    focus(d,207,166,29,ease(t,3.9,4.6)*(1-ease(t,5.75,6.45)));
    gripper(d,gx,gy,30-12*close);
    c.restore();

    // Reproject the selected pixels into the robot's frame before reaching.
    if (t>2.65 && t<5.4) {
      c.save();
      for (let i=0;i<35;i++) {
        const f = clamp((t-2.65-(i%7)*.11)/1.62);
        if (!f || f===1) continue;
        const dx = (i%7-3)*5, dy = (i%5-2)*7;
        const x = mix(cx+dx,left+(207+dx)*scale,f);
        const y = mix(145+dy,top+(166+dy)*scale,f)+Math.sin(f*Math.PI)*44;
        c.globalAlpha = .9*Math.sin(f*Math.PI);
        const color = i%3 ? teal : plum;
        path([[x-13,y-4*Math.cos(f*Math.PI)],[x,y]],color+'66',2.2);
        oval(x,y,2.5,2.5,color);
      }
      c.restore();
    }

    if (t<5.8) {
      text(t<2.65?'RGB + depth':'Red cube',camera,253,15,teal,600);
      if (t<2.65) {
        text('Lift the red cube',w*.70,253,16,plum,600);
      } else {
        const x = left+207*scale, span = 22*scale*ease(t,3.9,4.6);
        if (span>0) {
          path([[x-span,235],[x+span,235]],teal,1.6);
          for (const dx of [-span,span]) path([[x+dx,231],[x+dx,239]],teal,1.6);
        }
        text(t<4.3?'Locating in 3D':'4 cm wide',x,255,15,teal,600);
      }
    } else {
      const active = t<7.1 ? 0 : t<8.25 ? 1 : t<9.25 ? 2 : 3;
      ['Approach','Lower','Close','Lift'].forEach((s,i)=>{
        const x = (i+.5)*w/4;
        if (i) {
          const ax = x-w/8+5;
          path([[ax-6,252],[ax+5,252],[ax+1,248],[ax+5,252],[ax+1,256]],'#9786ab',1.7);
        }
        text(s,x,252,14,i<=active ? plum : muted,i===active?720:500);
        if (i===active) box(x-15,266,30,3,1.5,plum);
      });
    }
  }

  function attempt(d,x,y,hit,t) {
    const {c,path,oval} = d;
    const check = ease(t,.18,.8)*(1-ease(t,1.8,2.3));
    const down = ease(t,1.65,2.45), shut = ease(t,2.56,3.14);
    const up = ease(t,3.24,4.28);
    c.save();
    c.translate(x,y);
    c.scale(.77,.77);
    const target = hit ? 0 : -29;
    const grip = hit ? 21*(1-ease(t,.78,1.64)) : 29;
    path([[-54,59],[54,59]],'#cfc6d8',2);
    oval(target,56,25,4,'#27134512');
    cube(d,target,56-(hit?42*up:0),32);
    if (hit) focus(d,0,40,24,check);
    gripper(d,grip,-29+39*down-42*up,25-(hit?9:23)*shut);
    c.restore();
  }

  const exampleRewards = [0,1,1,0,1,0,0,1];
  function credit(d,t) {
    const {c,w,box,oval,path,text} = d;
    const compact = w<510;
    const compare = t>=4.45, feedback = ease(t,8.55,10.25);
    const advance = Math.min(36,w*.052);
    text(compact?'Example':'8 example trials',w*.15,30,14,muted,550);
    exampleRewards.forEach((score,i)=>{
      const x = w*.49+(i-3.5)*advance;
      const shown = t>4.48+i*.14;
      const r = Math.min(13,advance*.44);
      oval(x,30,r,r,shown ? (score ? '#d8f3ed':'#fae9e5') : '#f1edf5');
      if (shown && i<2) oval(x,30,r,r,null,score?teal:coral,1.5);
      text(shown?score:'·',x,31,13,shown?(score ? teal:coral):'#b5aabd',630);
    });
    text(t>5.6?'Mean  0.5':'Mean  –',w*.85,30,15,t>5.6?plum:muted,630);
    path([[16,57],[w-16,57]],line);
    path([[16,168],[w-16,168]],line);

    // Two of the eight attempts. Each receives one advantage, shared by the whole sequence.
    for (const hit of [false,true]) {
      const y = hit ? 224 : 112;
      const start = .238*w, look = .34*w, act = .575*w, end = .853*w;
      const color = hit ? teal : coral;
      attempt(d,.122*w,y,hit,t);
      path([[start,y-6],[end-32,y-6]],'#ddd6e8',2);
      const cursor = mix(hit ? look : start,act,ease(t,1.15,2.25));
      if (t<4.55) {
        const xx = mix(cursor,end-32,ease(t,3.15,4.55));
        path([[start,y-6],[xx,y-6]],'#b29cc4',2);
        oval(xx,y-6,5,5,plum);
      }
      const back = mix(end-32,hit ? look : act,feedback);
      if (feedback) {
        path([[end-32,y-6],[back,y-6]],color+'28',10);
        path([[end-32,y-6],[back,y-6]],color,2.5);
        if (feedback<1) path([[back+8,y-12],[back,y-6],[back+8,y]],color,2.5);
      }
      function decision(x,isLook) {
        const active = isLook ? t<1.6 : t>1.6 && t<4.45;
        const credited = back<=x+.2;
        const hue = credited ? color : isLook ? teal : plum;
        if (active || credited) oval(x,y-6,27,27,hue+'14');
        oval(x,y-6,21,21,credited ? hue : 'white',hue,1.6);
        const stroke = credited ? 'white' : hue;
        if (isLook) {
          c.beginPath();
          c.moveTo(x-13,y-6);
          c.quadraticCurveTo(x,y-22,x+13,y-6);
          c.quadraticCurveTo(x,y+10,x-13,y-6);
          c.strokeStyle=stroke; c.lineWidth=2; c.stroke();
          oval(x,y-6,4,4,stroke);
        } else {
          path([[x,y-16],[x,y-10],[x-9,y-10],[x-9,y+3],[x-5,y+3]],stroke,2.6);
          path([[x,y-10],[x+9,y-10],[x+9,y+3],[x+5,y+3]],stroke,2.6);
        }
        text(isLook?'Measure':'Grasp',x,y+32,14,credited ? hue:ink,570);
      }
      if (hit) decision(look,true);
      decision(act,false);
      const delta = t>=7.85;
      const value = hit ? 1 : 0;
      const score = t>=8.7 ? (hit?'+0.5':'−0.5') : delta ? value+' − 0.5' : compare ? value : '–';
      box(end-34,y-26,68,40,12,compare?color+'14':'#f1edf6');
      text(score,end,y-5,delta && t<8.7 ? 14 : 20,compare?color:muted,680);
      text(delta?'vs. mean':compare?(hit?'Lift':'Miss'):'Reward',end,y+32,14,muted);
    }
  }

  // Stage 2 limits from the paper. The last field is one possible allocation, not run data.
  const pools = [
    ['LIBERO',       '#70358d', 20,43,43],
    ['Meta-World',   '#a765bc',  6,12,12],
    ['ManiSkill 3',  '#5664bf',  4,10,10],
    ['RoboTwin 2.0', '#377eb0', 20,47,32],
    ['RoboPaint',    '#13837f',  4, 8, 6],
    ['RoboLab-120',  '#cb7331', 10,34,20],
    ['RoboDojo',     '#bc4d62',  2,14, 5]
  ];
  // Interleave sources in each pass to illustrate parallel arrivals.
  function arrivals(extra,start,end) {
    return pools.flatMap(([, ,min,cap,count],row)=>{
      const n = extra ? Math.min(count,cap)-min : min;
      const finish = extra && count===cap ? end-1.4 : end;
      return Array.from({length:n},(_,i)=>({ row, at:mix(start,finish,(i+.5)/n) }));
    }).sort((a,b)=>a.at-b.at);
  }
  const batchSlots = [...arrivals(false,3.2,6.25), ...arrivals(true,7.8,10.9)];

  // The same eight rewards from the previous scene fold into the first batch slot.
  function showGroup(d,t,mid,pitch) {
    const {c,box,oval,text} = d;
    const fold = ease(t,.95,2.35), place = ease(t,2.95,batchSlots[0].at+.58);
    const x = mid-7.5*pitch*place, y = 164-3.5*pitch*place;
    const size = mix(63,pitch*.78,place);
    c.save();
    c.globalAlpha = fold;
    box(x-size/2,y-size/2,size,size,size*.2,pools[batchSlots[0].row][1]);
    c.globalAlpha = 1-place;
    text('8 attempts',mid,76,17,plum,650);
    text('1 group',mid,246,17,plum,650);
    exampleRewards.forEach((score,i)=>{
      const px = x+(i%4-1.5)*mix(Math.min(42,pitch*3.8),11,fold)*(1-place);
      const py = y+(Math.floor(i/4)-.5)*mix(46,13,fold)*(1-place);
      const r = mix(14,4,fold)*(1-place);
      oval(px,py,r,r,fold>.7 ? '#ffffff' : score ? '#d8f3ed' : '#fae9e5');
      if (fold<.44) text(score,px,py+1,14,score?teal:coral,630);
    });
    c.restore();
  }

  function batch(d,t) {
    const {c,w,box,oval,path,text} = d;
    const compact = w<530;
    const margin = compact ? 12 : 22;
    const left = margin+(compact ? 121 : 117);
    const gate = .535*w, mid = w*.775;
    const pitch = Math.min(16,w*.024);
    const yOf = row=>67+row*31;
    const counts = pools.map(()=>0);
    const flying = [];
    let total = 0;
    text('Stage 2 example',margin,28,15,ink,620,'left');
    text('Training batch',mid,28,15,ink,620);
    path([[margin,46],[w-margin,46]],line);
    path([[gate,57],[gate,263]],'#ded6e9',2);
    const reveal = ease(t,3,3.5);
    c.globalAlpha = reveal;
    if (reveal) batchSlots.forEach(({row,at},i)=>{
      const x = mid + (i%16-7.5)*pitch, y = 164+(Math.floor(i/16)-3.5)*pitch;
      const color = pools[row][1];
      const f = ease(t,at,at+.58);
      const size = pitch*.78;
      if (f===1) { total++; counts[row]++; }
      box(x-size/2,y-size/2,size,size,size*.2,f===1 ? color : '#e8e4f0');
      if (i && f>0 && f<1) flying.push({x,y,row,color,f});
    });
    c.globalAlpha = 1;
    pools.forEach(([name,color,min,max],row)=>{
      const y = yOf(row);
      const full = counts[row]===max;
      const stop = compact ? gate-10 : gate-76;
      oval(margin+4,y,4,4,color);
      text(name,margin+16,y,compact?12:14,ink,550,'left');
      path([[left,y],[stop,y]],line,1.5);
      const speed = 1.22-row*.156;
      const n = row<2 ? 3 : row<5 ? 2 : 1;
      for (let j=0;j<n;j++) {
        const f = (t*speed/n+j/n)%1;
        const x = full ? stop-j*12 : mix(left,stop,f);
        c.globalAlpha = full ? .4 : Math.min(1,f*6,(1-f)*6);
        box(x-4,y-4,8,8,2,color);
      }
      c.globalAlpha = 1;
      if (!compact) {
        text(t<3.2 ? min+'–'+max : counts[row]+' / '+max,gate-38,y,13,full ? plum : muted,full?700:550);
      }
      if (full) {
        box(gate-8,y-8,16,16,5,color);
        for (const dx of [-3.5,1.5]) box(gate+dx,y-4,2,8,1,'white');
      } else oval(gate,y,5,5,counts[row]>=min ? color:'white',color,1.5);
    });
    if (!compact) text(t<3.2?'Min–max':'Used / cap',gate-38,28,13,muted);
    for (const {x,y,row,color,f} of flying) {
      const px = mix(gate,x,f);
      const sy = Math.max(yOf(row),102);
      const py = mix(yOf(row),sy,1-(1-f)**6)+(y-sy)*f*f;
      path([[px-7,py-7*f*(y-sy)/(x-gate)],[px,py]],color+'60',3);
      oval(px,py,4,4,color);
    }
    c.globalAlpha = reveal;
    text(total+' / 128',mid,74,compact?22:26,plum,690);
    const state = total===128?'Ready to train':t<7.8?'Reserved slots':'Filling open slots';
    text(state,mid,250,compact?13:15,total===128 ? teal : muted,600);
    c.globalAlpha = 1;
    if (!total) showGroup(d,t,mid,pitch);
  }

  const scenes = {
    grasp: { draw:grasp, duration:12.6, steps:[
      [0, 'Locate', 'The camera finds the red cube and ignores the blue one.'],
      [2.65, 'Measure', 'Depth gives the cube’s size and position relative to the robot.'],
      [5.8, 'Grasp', 'The robot executes all four moves in one command.']
    ]},
    credit: { draw:credit, duration:12.3, steps:[
      [0, 'Try', 'One attempt goes straight for the cube. The other measures first.'],
      [4.45, 'Compare', 'The miss scores 0 and the lift scores 1. The average is 0.5.'],
      [7.85, 'Learn', 'The lift earns credit for both the measurement and the grasp.']
    ]},
    batch: { draw:batch, duration:13.4, steps:[
      [0, 'Collect', 'Each square is a group of eight attempts at one task.'],
      [3.2, 'Reserve', 'The first 66 slots guarantee every simulator a place.'],
      [7.8, 'Fill', 'Fill 62 more slots in arrival order. Skip simulators at their cap.']
    ]}
  };

  function setup(figure) {
    const {draw,duration,steps} = scenes[figure.dataset.scene];
    const canvas = figure.querySelector('canvas');
    const name = figure.getAttribute('aria-label');
    figure.insertAdjacentHTML('beforeend',
      '<figcaption>'+steps.map(([,,text])=>'<span>'+text+'</span>').join('')+'</figcaption>' +
      '<div class="method-controls">' +
      '<button class="round"></button>' +
      steps.map(([,label])=>'<button class="beat">'+label+'</button>').join('') +
      '</div>');
    const caption = figure.querySelector('figcaption');
    const toggle = figure.querySelector('.round');
    const beats = figure.querySelectorAll('.beat');
    const end = index=>steps[index+1]?.[0] ?? duration;
    let view, current = -1, visible = false, playing = !calm;
    let time = calm ? duration-1 : 0, frame, last;
    // A still frame previews the outcome. Play begins with the selected step, then resumes normally.
    let playFrom = calm ? 0 : null;

    function paint() {
      if (!view) return;
      const index = steps.findLastIndex(([start])=>time>=start);
      const start = steps[index][0];
      if (current!==index) {
        current = index;
        if (playing && !reduced) caption.animate(
          [{opacity:.45,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],
          {duration:300,easing:'ease-out'}
        );
        beats.forEach((b,i)=>{
          caption.children[i].style.visibility = i===index ? 'visible' : 'hidden';
          if (i===index) b.setAttribute('aria-current','step');
          else b.removeAttribute('aria-current');
          b.style.setProperty('--played',i<index ? 1 : 0);
        });
      }
      beats[index].style.setProperty('--played',(time-start)/(end(index)-start));
      view.c.clearRect(0,0,view.w,288);
      draw(view,time);
    }
    function tick(now) {
      if (last !== undefined) time = (time+Math.min((now-last)/1000,.1))%duration;
      last = now;
      paint();
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      if (visible && playing && !document.hidden && !document.querySelector('dialog[open]')) {
        last = undefined;
        frame = requestAnimationFrame(tick);
      }
    }
    function setPlaying(value) {
      playing = value;
      toggle.innerHTML = icon(playing?'pause':'play');
      toggle.setAttribute('aria-label',(playing?'Pause ':'Play ')+name);
      sync();
    }
    toggle.onclick = ()=>{
      if (!playing && playFrom !== null) {
        time = playFrom;
        playFrom = null;
        paint();
      }
      setPlaying(!playing);
    };
    beats.forEach((beat,index)=>{
      beat.onclick = ()=>{
        // A paused step shows its outcome, so the sequence also works without motion.
        time = playing ? steps[index][0] : end(index)-.35;
        playFrom = playing ? null : steps[index][0];
        paint();
      };
    });
    setPlaying(playing);
    new ResizeObserver(()=>{
      view = drawing(canvas);
      paint();
    }).observe(canvas);
    new IntersectionObserver(([entry])=>{
      visible = entry.intersectionRatio>=.6;
      sync();
    },{threshold:.6}).observe(figure);
    document.addEventListener('visibilitychange',sync);
    const observer = new MutationObserver(sync);
    document.querySelectorAll('dialog').forEach(el=>observer.observe(el,{attributeFilter:['open']}));
    document.fonts.ready.then(paint);
  }
  document.querySelectorAll('.method-demo').forEach(setup);
})();
