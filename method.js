// A single clock per illustration drives the geometry, captions and step controls.
(() => {
  'use strict';
  const plum = '#660874', ink = '#251b36', muted = '#635973';
  const teal = '#087e78', line = '#dfd9e9';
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

  // Use the layout of the three focusable controls for both wide and narrow screens.
  function loopBounds(canvas, nodes) {
    const unit = 288 / canvas.clientHeight;
    return [...nodes].map(node => ({
      x: (node.offsetLeft + node.offsetWidth / 2) * unit,
      y: node.offsetTop * unit,
      half: node.offsetWidth * unit / 2,
      art: node.querySelector('b').offsetTop * unit
    }));
  }

  function harness(d, time, stage) {
    const {c, path, oval, text} = d;
    const [observe, locate, act] = d.nodes;
    const feedback = stage === 3;

    // The signal leaves a node only after its operation finishes.
    function arrow(a, bend, b, step, start, end) {
      const color = step === 2 ? teal : plum;
      const active = step === stage || (step === 2 && feedback);
      const stroke = active ? color : step === 2 ? '#76afa9' : '#c1acc9';
      c.beginPath();
      c.moveTo(...a);
      c.quadraticCurveTo(...bend,...b);
      c.lineWidth = 1.6;
      c.strokeStyle = stroke;
      c.stroke();
      c.save();
      c.translate(...b);
      c.rotate(Math.atan2(b[1]-bend[1],b[0]-bend[0]));
      path([[-7,-4],[0,0],[-7,4]],stroke,1.8);
      c.restore();
      const t = ease(time,start,end);
      if (t <= 0 || t >= 1) return;
      const [x,y] = a.map((v,i)=>mix(mix(v,bend[i],t),mix(bend[i],b[i],t),t));
      oval(x,y,8,8,color+'20');
      oval(x,y,4,4,color,'white',1.3);
    }
    const top = observe.y + observe.art * .92;
    const bottom = act.y + act.art * .85;
    const dx = observe.half + 6;
    const side = act.x - .2*act.half;
    const bend = mix(side,observe.x-dx,.32);
    const rise = mix(top,act.y-7,.34);
    arrow([observe.x+dx,top],[d.w-bend,rise],[d.w-side,locate.y-7],0,2.85,4.2);
    arrow([locate.x-locate.half-6,bottom],[observe.x,bottom],[act.x+act.half+6,bottom],1,7.4,8.8);
    arrow([side,act.y-7],[bend,rise],[observe.x-dx,top],2,14,15.5);
    text('Feedback',bend-5,rise-7,d.w<300 ? 10 : d.w<420 ? 11 : 13,teal,600,'right');

    function scene(node, halfWidth, draw) {
      c.save();
      c.translate(node.x,node.y+node.art*.54);
      const scale = Math.min(node.art/111,node.half/halfWidth);
      c.scale(scale,scale);
      draw();
      c.restore();
    }

    // Observe and Act use the same gripper pose. Only the jaws move during closure.
    function grasp(approach, lower, grip, lift) {
      oval(0,40,31-8*lift,4,'#3724471c');
      cube(d,0,38-21*lift,24);
      gripper(d,-44*(1-approach),-26+29*lower-22*lift,24-9*grip);
    }

    // A query leaves the agent, then a new camera view comes back. The arm stays still.
    scene(observe,122,()=>{
      const {box, gradient} = d;
      const response = feedback ? 1 : ease(time,1.65,2.85);
      const color = feedback ? teal : plum;
      path([[-82,-26],[-82,-36]],plum,3);
      oval(-82,-37,4,4,teal);
      box(-112,-17,60,16,6,'#ad87be');
      box(-108,-27,52,38,12,gradient(-108,-27,42,38,'#9049a7',plum));
      box(-102,-20,40,23,8,'#fff');
      for (const x of [-90,-74]) oval(x+1.8*response,-9,3.1,5.3,plum);
      text('Agent',-82,30,19,ink,640);

      text('Query',-9,-25,17,plum,610);
      path([[-44,-6],[25,-6],[18,-12],[25,-6],[18,0]],plum,2.3);
      path([[25,16],[-44,16],[-37,10],[-44,16],[-37,22]],teal,2.3);
      const query = ease(time,.18,1.3);
      if (query>0 && query<1) oval(mix(-44,25,query),-6,6,6,plum,'white',1.5);
      if (response>0 && response<1) oval(mix(25,-44,response),16,6,6,teal,'white',1.5);

      c.translate(74,-1);
      for (const x of [-1,1]) for (const y of [-1,1]) {
        path([[x*23,y*43],[x*37,y*43],[x*37,y*29]],color,2.6);
      }
      c.save();
      c.scale(.78,.78);
      const held = feedback ? 1 : 0;
      grasp(1,held,held,held);
      c.restore();
      if (stage===0) {
        const scan = ease(time,1,1.96);
        c.globalAlpha = Math.sin(Math.PI*scan);
        path([[-35,mix(-36,36,scan)],[35,mix(-36,36,scan)]],teal,2.5);
      }
      if (feedback) {
        oval(29,31,13,13,teal,'white',2);
        path([[23,31],[28,36],[36,26]],'white',3);
      }
    });

    // Each source is a training simulator. They share a tool interface, not a depth sensor.
    scene(locate,114,()=>{
      const {box} = d;
      pools.forEach(([,color],i)=>{
        const y = (i-3)*13.5;
        const start = 4.2+i*.23;
        const t = ease(time,start,start+1.45);
        box(-100,y-4.8,14,9.6,2.6,color);
        c.beginPath();
        c.moveTo(-82,y);
        c.bezierCurveTo(-47,y,-43,0,-10,0);
        c.strokeStyle = color+'9e';
        c.lineWidth = 1.8;
        c.stroke();
        if (t>0 && t<1) {
          const x = -82 + 105*t - 93*t*t + 60*t*t*t;
          oval(x,y*(1-t*t*(3-2*t)),4.8,4.8,color,'white',1.3);
        }
      });
      const pulse = stage===1 ? Math.sin(Math.PI*ease(time,5.5,7.55)) : 0;
      path([[-10,0],[20,0],[14,-5],[20,0],[14,5]],plum,2.7);
      oval(-10,0,10+6*pulse,10+6*pulse,'#6608741a');
      oval(-10,0,6,6,plum,'white',1.6);
      c.translate(61,3);
      cube(d,0,16,30);
      const axes = [[32,15,'x',plum],[-32,15,'y',teal],[0,-35,'z','#4562b5']];
      for (const [x,y,label,color] of axes) {
        path([[0,0],[x,y]],color,2.3);
        oval(x,y,2.6,2.6,color);
        text(label,x+Math.sign(x)*9,y-(x ? -3 : 10),15,color,650);
      }
      oval(0,0,3.8,3.8,ink,'white',1.8);
    });

    scene(act,90,()=>{
      const move = stage < 2 ? 4 : (time-8.8)/1.3;
      const progress = i=>ease(move,i+.05,i+.85);
      const lift = progress(3);
      grasp(progress(0),progress(1),progress(2),lift);
      if (move>=3) {
        const y = 6-21*lift;
        path([[49,y+30],[49,y],[42,y+7],[49,y],[56,y+7]],plum,2.6);
      }
      const step = Math.min(3,Math.floor(move));
      if (step!==d.move) {
        d.move = step;
        d.moves.forEach((label,i)=>{
          if (i===step) label.setAttribute('aria-current','step');
          else label.removeAttribute('aria-current');
        });
      }
    });
  }

  // Keep a still of the previous diagram only for the brief dissolve between views.
  function diagram(d,draw,t) {
    const {c,w} = d;
    if (d.lastDraw!==draw) {
      if (d.lastDraw && !reduced && t<.32) {
        const still = document.createElement('canvas');
        still.width = c.canvas.width;
        still.height = c.canvas.height;
        const ctx = still.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0,0,still.width,still.height);
        ctx.drawImage(c.canvas,0,0);
        d.still = still;
      }
      d.lastDraw = draw;
    }
    c.clearRect(0,0,w,288);
    c.save();
    draw(d,t);
    c.restore();
    if (d.still && t<.32) {
      c.save();
      c.globalAlpha = 1-ease(t,0,.32);
      c.drawImage(d.still,0,0,w,288);
      c.restore();
    } else d.still = null;
  }

  // RUA-Infra keeps this exact scene and pose throughout the policy update.
  function practiceLift(d,mid,scale,phase) {
    const {c,path,oval,gradient} = d;
    const lower = ease(phase,0,.4), grip = ease(phase,.4,.6);
    const rise = 55*ease(phase,.6,1);
    const wrist = 90+45*lower-rise, base = 184-rise;
    c.save();
    c.translate(mid,214-184*scale);
    c.scale(scale,scale);
    path([[-143,194],[119,194],[143,157],[-119,157]],'#dad5e7',1,
      gradient(0,157,0,37,'#f7f6fc','#e7e3ef'));
    oval(80,185,31,6,'#4229521c');
    c.translate(-127,0);
    arm(d,207,wrist);
    cube(d,207,base,36);
    gripper(d,207,wrist,28-10*grip);
    c.restore();
  }

  // Reuse the seven scene thumbnails already loaded by the opening sequence.
  const simulators = Array.from(document.querySelectorAll('#intro .sim-scenes figure'),figure=>({
    image: figure.querySelector('img'),
    name: figure.querySelector('figcaption').textContent.trim(),
    added: figure.classList.contains('second-stage')
  })).sort((a,b)=>Number(a.added)-Number(b.added));

  function curriculum(d,t) {
    const {c,w,path,text,box,oval} = d;
    const compact = w<580;
    const expand = ease(t,2.2,3.35);
    const y = 50, halfArrow = Math.min(46,w*.06);
    const start = w/2-halfArrow, end = w/2+halfArrow;
    path([[start,y],[end,y]],line,1.6);
    if (expand) {
      const x = mix(start,end,expand);
      path([[start,y],[x,y],[x-6,y-5],[x,y],[x-6,y+5]],teal,2);
    }

    simulators.forEach(({image,name,added},i)=>{
      const secondRow = compact && i>=4;
      const cols = compact ? (secondRow?3:4) : 7;
      const pitch = (w-18)/cols;
      const x = 9+pitch*((secondRow?i-4:i)+.5);
      const cy = compact ? (secondRow?148:85) : 119;
      const width = compact ? 57 : Math.min(91,pitch-13);
      const height = compact ? 33 : 56;
      const show = added ? ease(t,2.75+.65*(i-5),3.6+.65*(i-5)) : 1;
      const color = added?teal:plum;
      c.save();
      c.translate(x,cy);
      if (show<1) {
        c.setLineDash([4,4]);
        box(-width/2,-height/2,width,height,8,'#faf8fc','#c6b8cc',1.4);
        c.setLineDash([]);
        path([[-6,0],[6,0]],'#ad9eb9',1.8);
        path([[0,-6],[0,6]],'#ad9eb9',1.8);
      }
      if (show) {
        c.save();
        c.globalAlpha = show;
        const zoom = .82+.18*show;
        c.scale(zoom,zoom);
        box(-width/2-2,-height/2-2,width+4,height+4,9,'white',color+(added?'':'64'),added?2:1.2);
        c.save();
        c.beginPath();
        c.roundRect(-width/2,-height/2,width,height,7);
        c.clip();
        if (image.naturalWidth) {
          const s = Math.max(width/image.naturalWidth,height/image.naturalHeight);
          const iw = image.naturalWidth*s, ih = image.naturalHeight*s;
          c.drawImage(image,-iw/2,-ih/2,iw,ih);
        } else {
          text(name.slice(0,2),0,0,14,color,620);
        }
        c.restore();
        if (added) {
          const cx = width/2-1, top = 1-height/2;
          oval(cx,top,8,8,teal,'white',1.6);
          path([[cx-3.5,top],[cx+3.5,top]],'white',1.6);
          path([[cx,top-3.5],[cx,top+3.5]],'white',1.6);
        }
        c.restore();
      }
      c.globalAlpha = .32+.68*show;
      text(name,0,height/2+(compact?13:19),compact?11.8:12.3,added?teal:ink,added?650:530);
      c.restore();
    });

    for (const second of [false,true]) {
      const mid = w*(second ? .75 : .25), color = second ? teal : plum;
      c.save();
      c.globalAlpha = second ? .4+.6*expand : 1;
      text(second ? 'Stage 2 · Updates 66–200' : 'Stage 1 · Updates 1–65',
        mid,21,w<420 ? 11.5 : 14,muted,560);
      text(second ? '7 simulators' : '5 simulators',mid,y,compact ? 18 : 22,color,670);
      // Relative weights before the additional backoff for repeated all-zero groups.
      const emphasize = second ? ease(t,3.4,5.5) : 0;
      const pitch = Math.min(80,w*.145);
      text(second ? 'Frontier sampling' : 'Uniform sampling',mid,215,compact?14:16,ink,610);
      [['<10%',.45],['10–85%',1],['>85%',.15]].forEach(([name,weight],i)=>{
        const x = mid+(i-1)*pitch;
        const height = 15*mix(1,weight,emphasize);
        box(x-pitch*.43,247-height,pitch*.86,height,1.5,color);
        text(name,x,263,compact?12:14,ink,550);
      });
      c.restore();
    }
  }

  // Example: a single rollout pauses twice as other trials supply complete batches.
  const lagIntroSeconds = 5.25;
  function trialTimeline(d,t) {
    const {w,c,box,text,oval,path} = d;
    const small = w<510, pad = small?14:24;
    const xs = [.145*w,.5*w,.855*w], y = 91;
    const stops = [(xs[0]+xs[1])/2,(xs[1]+xs[2])/2];
    const updates = [ease(t,1.04,1.66),ease(t,2.55,3.17)];
    const finish = ease(t,3.17,4.08);
    const cursor = mix(xs[0],stops[0],ease(t,.14,1.04))+
      (stops[1]-stops[0])*ease(t,1.66,2.55)+(xs[2]-stops[1])*finish;
    text('One trial, two policy updates',pad,23,small?16:19,ink,650,'left');
    text('Example',w-pad,23,small?12:14,muted,550,'right');
    path([[xs[0],y],[xs[2],y]],line,5);
    path([[xs[0],y],[cursor,y]],plum,5);

    // The sample at the start still belongs to v1 when the trial finishes on v3.
    text('Token sampled',xs[0],60,small?12:14,ink,570);
    text('Trial ends',xs[2],60,small?12:14,finish===1?teal:muted,570);
    oval(xs[0],y,7,7,'white',plum,3);
    oval(cursor,y,12,12,plum+'18');
    oval(cursor,y,6,6,finish===1?teal:plum,'white',2);
    stops.forEach((x,i)=>{
      const p = updates[i];
      const tone = p>0 ? teal : '#b9adbf';
      path([[x,y+15],[x,113]],tone,1.4);
      text('Update',x,128,small?12:14,p>0?teal:muted,600);
      oval(x,y,11,11,'white',tone,1.5);
      if (p===1) {
        path([[x-5,y],[x-1,y+4],[x+6,y-4]],teal,2);
      } else {
        for (const offset of [-4,1]) box(x+offset,y-4.5,3,9,1,tone);
        c.beginPath();
        c.arc(x,y,15,-Math.PI/2,2*Math.PI*p-Math.PI/2);
        c.lineWidth = 2;
        c.strokeStyle = teal;
        c.stroke();
      }
    });

    const half = Math.min(63,w*.125);
    xs.forEach((x,i)=>{
      const tone = i===0?muted:teal;
      const progress = i===0 ? 1 : updates[i-1];
      c.save();
      c.globalAlpha = .26+.74*progress;
      if (i) {
        const end = x-half-7;
        path([[xs[i-1]+half+7,174],[end,174],[end-5,169],[end,174],[end-5,179]],tone,1.7);
      }
      box(x-half,154,half*2,40,10,tone+'0f',tone+'65',1.2);
      text('Policy v'+(i+1),x,174,small?14:16,tone,630);
      c.restore();
    });
    c.save();
    c.globalAlpha = ease(t,3.12,3.93);
    path([[xs[0],207],[xs[0],220],[xs[2],220],[xs[2],207]],teal,1.6);
    path([[w/2,220],[w/2,230]],teal,1.6);
    text('Policy lag',w/2,252,small?17:20,teal,650);
    c.restore();
  }

  function policyRatios(d,t) {
    const {c,w,box,oval,path,text,gradient} = d;
    const compact = w<540;
    const xs = [.16*w,.5*w,.84*w], y = 68;
    const radius = compact ? 30 : 33;
    const colors = [muted,teal,plum];
    const labels = compact ? ['Behavior','Snapshot','Live'] : ['Behavior policy','Frozen snapshot','Live policy'];
    const when = ['Sampled · v1','Update start · v3','During update'];

    // Use the exact same glyphs on the timeline and in the two fractions.
    function policy(i,x,cy,size) {
      const sub = ['behav','recomp','θ'][i];
      c.save();
      c.fillStyle = colors[i];
      c.textAlign = 'left';
      c.textBaseline = 'alphabetic';
      c.font = 'italic '+size+'px "Times New Roman", serif';
      const base = c.measureText('π').width;
      const suffix = (i===2 ? 'italic ' : '')+(size*.56)+'px "Times New Roman", serif';
      c.font = suffix;
      const left = x-(base+c.measureText(sub).width)/2;
      c.fillText(sub,left+base,cy+size*.41);
      c.font = 'italic '+size+'px "Times New Roman", serif';
      c.fillText('π',left,cy+size*.19);
      c.restore();
    }

    for (let i=0;i<2;i++) {
      const a = xs[i]+radius+5, b = xs[i+1]-radius-5;
      const color = colors[i+1], progress = ease(t,.2+i*1.35,1.5+i*1.35);
      path([[a,y],[b,y]],line,1.5);
      if (w>=490) text(i?'This update':'Prior updates',(a+b)/2,y-19,12,color,570);
      if (i===0) {
        // The rollout can outlast multiple learner updates before the snapshot.
        for (const f of [.33,.67]) {
          const x = mix(a,b,f);
          path([[x,y-5],[x,y+5]],progress>f?teal:line,1.4);
        }
      }
      if (progress) {
        const tip = mix(a,b,progress);
        path([[a,y],[tip,y]],gradient(a,y,b-a,0,color+'52',color),2.5);
        path([[tip-6,y-5],[tip,y],[tip-6,y+5]],color,2.2);
      }
    }
    xs.forEach((x,i)=>{
      const color = colors[i];
      const reveal = i ? ease(t,i*1.35-.15,i*1.35+.28) : 1;
      c.save();
      c.globalAlpha = .18+.82*reveal;
      text(labels[i],x,18,compact ? 14 : 15,color,640);
      text(when[i],x,121,compact ? 12 : 14,muted,530);
      oval(x,y,radius+4,radius+4,color+'0b');
      oval(x,y,radius,radius,gradient(x,y-radius,0,2*radius,'white',color+'16'),color+'72',1.4);
      policy(i,x,y,compact ? 21 : 23);
      if (i===1) {
        const cx = x+radius*.72, cy = y+radius*.72;
        oval(cx,cy,14,14,teal,'white',2);
        c.beginPath();
        c.arc(cx,cy-2,4,Math.PI,0);
        c.lineWidth = 2;
        c.strokeStyle = 'white';
        c.stroke();
        box(cx-6,cy-2,12,9,2,'white');
        oval(cx,cy+2,1.5,1.5,teal);
      }
      c.restore();
    });

    path([[w/2,147],[w/2,270]],line);
    [teal,plum].forEach((color,i)=>{
      const age = t-1.5-i*1.65;
      const reveal = .2+.8*ease(age,0,.48);
      const mid = w*(i ? .75 : .25), half = 38;
      c.save();
      c.globalAlpha = reveal;
      text(i ? 'Update ratio' : 'Lag ratio',mid,151,compact ? 16 : 18,color,650);
      c.fillStyle = color;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = 'italic 26px "Times New Roman", serif';
      const lhs = i ? 'r(θ) =' : 'w =';
      const x = mid + (c.measureText(lhs).width+9)/2;
      c.fillText(lhs,mid-half-4.5,204);
      path([[x-half,204],[x+half,204]],color,1.5);
      c.restore();

      // Reveal the two terms in place so no moving symbol crosses a label.
      [i+1,i].forEach((id,row)=>{
        const p = ease(age,.12+row*.22,.87+row*.22);
        c.save();
        c.globalAlpha = .16+.84*p;
        policy(id,x,204+(row ? 18 : -19)+4*(1-p),27);
        c.restore();
      });
      c.save();
      c.globalAlpha = ease(age,.96,1.48);
      text(i ? 'Limits the update' : 'Weights the token',mid,259,compact ? 13 : 15,ink,550);
      c.restore();
    });
  }

  // Stage 2: simulator, scene color, min/max groups per 128 (Table 8), mean share in % (Appendix B).
  const pools = [
    ['LIBERO',       '#70358d', 20,43,32.3],
    ['Meta-World',   '#a765bc',  6,12, 8.5],
    ['ManiSkill 3',  '#5664bf',  4,10, 6.8],
    ['RoboTwin 2.0', '#377eb0', 20,47,34.0],
    ['ArkPaint',     '#13837f',  4, 8, 5.9],
    ['RoboLab-120',  '#cb7331', 10,34, 7.8],
    ['RoboDojo',     '#bc4d62',  2,14, 4.6]
  ];

  // A schematic arrival order, not a measured baseline. In this example the cap leaves
  // 21 more places for RoboTwin and RoboDojo. Never interpolate these counts into run data.
  const arrivalExample = [64,12,10,15,6,20,1];
  const quotaExample =   [43,12,10,32,6,20,5];
  function batch(d,t) {
    const {c,w,text,box,path,oval} = d;
    const small = w<510, margin = small?12:23;
    const left = margin+(small?112:135), right = w-margin-(small?63:77);
    const x = percent=>mix(left,right,percent/50);
    const share = groups=>100*groups/128;
    const limits = ease(t,1.84,2.35), adjust = ease(t,2.42,3.65);
    const measured = t>=4.85;
    const reveal = measured ? ease(t,4.85,5.22) : 1-ease(t,4.53,4.85);
    const title = measured?'Mean batch share':t<2?'Without quotas':'With DAGPO quotas';
    text(title,margin,20,small?17:19,ink,670,'left');
    text(measured?'Stage 2 · Measured':'Illustration',w-margin,20,small?12:14,
      measured?teal:'#956019',610,'right');

    // All seven rows use one axis. Numbers appear only for the measured shares.
    const range = (a,b,y,h)=>{
      box(a,y-h,b-a,2*h,2,'#cceee9');
      for (const pos of [a,b]) path([[pos,y-h],[pos,y+h]],teal,1.45);
    };
    if (limits) {
      c.save();
      c.globalAlpha = limits;
      range(margin,margin+19,47,5);
      text(small?'Quotas':'Quota range',margin+26,47,small?11:12,teal,600,'left');
      c.restore();
    }
    for (let tick=0;tick<=50;tick+=10) {
      path([[x(tick),59],[x(tick),243]],tick?'#ebe6ef':'#d0c5d6');
      if (measured) text(tick+'%',x(tick),47,small?10.5:12,muted,520);
    }
    pools.forEach(([name,,min,cap,mean],i)=>{
      const y = 71+i*27;
      const before = arrivalExample[i], after = quotaExample[i];
      const changed = before!==after;
      const color = measured||changed?plum:'#b3a5be';
      const value = measured ? mean : share(mix(before,after,adjust))*ease(t,.06,1.05);
      text(name,margin,y,small?12.5:14.5,ink,measured||changed?590:500,'left');
      c.save();
      c.globalAlpha = limits;
      range(x(share(min)),x(share(cap)),y,8);
      c.globalAlpha = reveal;
      const tip = x(value);
      if (!measured && adjust && before>cap) {
        // Retain the original extent long enough to see how much the cap removes.
        c.save();
        c.setLineDash([3,4]);
        path([[tip,y],[x(share(before)),y]],'#b19bb7',2);
        c.restore();
      }
      box(left,y-3.5,tip-left,7,3.5,color);
      if (measured) {
        oval(tip,y,4.4,4.4,plum,'white',1.15);
        text(mean.toFixed(1)+'%',w-margin,y,small?13:15,plum,670,'right');
      } else if (changed) {
        const faster = before>cap;
        const label = t<2 ? (faster?'Faster':'Slower') : (faster?'Capped':'↑ More');
        c.globalAlpha *= t<2 ? 1-limits : ease(t,2.55,3.5);
        text(label,w-margin,y,small?12:13,t<2?muted:teal,610,'right');
      }
      c.restore();
    });
    const note = measured?'100% of steady-state updates met all 7 quotas':
      t<2?'Fast arrivals can crowd out slower simulators':'Each simulator gets a minimum share and a cap';
    text(note,w/2,266,small?12.5:15,measured?teal:ink,610);
  }

  // The robot and the shared GPU timeline run on the same clock. Its pose holds during the update.
  function keepScene(d,t) {
    const {c,w,text,oval,path,box} = d;
    const small = w<530;
    const phase = t<2.4 ? 0 : t<5.2 ? 1 : 2;
    const armPhase = .6*ease(t,.24,2.4)+.4*ease(t,5.2,7.45);
    const split = w*.49, mid = split/2, x = split+w*.085;
    text('Simulation GPUs',mid,26,small?15:17,ink,640);
    text('Shared RL GPUs',(split+w)/2,26,small?15:17,ink,640);
    path([[split,16],[split,268]],line);
    practiceLift(d,mid,Math.min(.92,w*.45/290),armPhase);
    const state = ['Grasp','Pose held','Lift'][phase];
    const color = phase===1 ? plum : teal;
    text(state,mid,251,17,color,620);
    const ys = [77,153,229], times = [0,2.4,5.2,7.55];
    const progress = ease(t,times[phase],times[phase+1]);
    path([[x,ys[0]],[x,ys[2]]],line,2);
    path([[x,ys[0]],[x,ys[phase]]],teal,2);
    ['Inference','Policy update','Inference'].forEach((label,i)=>{
      const y = ys[i], current = phase===i;
      const tone = phase<i?'#b4aabd':phase>i?teal:color;
      if (current) {
        box(x-27,y-28,w-x+10,56,10,color+'0d');
        c.beginPath();
        c.arc(x,y,19,-Math.PI/2,(2*progress-.5)*Math.PI);
        c.strokeStyle = color;
        c.lineWidth = 2;
        c.stroke();
      }
      oval(x,y,14,14,phase>=i?tone:'white',tone,1.4);
      const fg = phase>=i?'white':tone;
      if (i<phase) path([[x-6,y],[x-2,y+4],[x+6,y-5]],fg,2.3);
      else if (i===1) {
        c.save();
        c.translate(x,y);
        c.rotate(phase===1?progress*2*Math.PI:0);
        c.beginPath();
        c.arc(0,0,6,0,1.7*Math.PI);
        c.strokeStyle = fg;
        c.lineWidth = 1.8;
        c.stroke();
        path([[-1,-6],[4,-5],[3,-10]],fg,1.8);
        c.restore();
      } else path([[x-3,y-6],[x+6,y],[x-3,y+6]],fg,1,fg);
      text(label,x+29,y,small?14:17,current?tone:muted,current?680:540,'left');
    });
  }

  // Illustrative worker timings. New groups can use slots released by several earlier groups.
  function reuseSlots(d,t) {
    const {c,w,text,path,box,oval} = d;
    const small = w<500, pad = small?16:26;
    const left = pad+26, right = w-pad-7, cursor = .04+.96*ease(t,0,7);
    const x = f=>mix(left,right,f);
    const reuse = .57;
    const released = [.29,1.14,.41,.35,1.08,.81,.2,1.17];
    text(small?'8 slots':'8 simulator slots',pad,26,small?15:17,ink,640,'left');
    [small?'Original':'Original trial',small?'Reused':'New trial'].forEach((label,i)=>{
      const x0 = w*(i ? .80 : .54);
      box(x0-15,21,10,10,3,i?teal:plum);
      text(label,x0,26,13,muted,560,'left');
    });
    const top = 60, pitch = 23;
    released.forEach((end,i)=>{
      const y = top+i*pitch;
      text(String(i+1),pad+4,y,12,muted);
      box(left,y-5,right-left,10,4,'#edeaf1');
      box(left,y-5,x(Math.min(end,cursor))-left,10,4,plum);
      if (cursor<end) return;
      oval(x(end),y,5.5,5.5,'white',plum,2);
      if (end<reuse && cursor>reuse) box(x(reuse),y-5,x(cursor)-x(reuse),10,4,teal);
    });
    if (cursor>=reuse) {
      c.save();
      c.setLineDash([3,4]);
      path([[x(reuse),45],[x(reuse),236]],teal,1.4);
      c.restore();
    }
    path([[x(cursor),45],[x(cursor),236]],'#77688d',1.2);
    const status = cursor<.2?'Trials run together':cursor<reuse?'Completed trials release slots':'New trials start in free slots';
    text(status,w/2,259,small?14:16,cursor<reuse?plum:teal,620);
  }

  // Example ready buffers. Launches stop above the buffer threshold, not at the batch cap.
  function dispatch(d,t) {
    const {c,w,text,box,path,oval} = d;
    const small = w<530;
    const hub = .136*w, mid = .518*w, end = .834*w;
    const r = small?23:28, a = hub+r, b = mid-(small?56:75);
    const split = mix(a,b,.42), y = 152;
    const threshold = Math.ceil(1.3*pools[0][3]);
    const need = pools[6][2];
    const fast = Math.min(threshold,threshold-5+Math.floor(t/.59));
    const slow = t<3.5 ? 0 : t<7 ? 1 : need;
    const paused = fast>=threshold;
    const font = small?13:15;
    text('New trials',hub,25,font,ink,630);
    text(small?'Median time':'Median trial time',mid,25,font,ink,630);
    text('Ready groups',end,25,font,ink,630);
    path([[15,45],[w-15,45]],line);
    path([[a,y],[split,y]],plum,2);
    for (const [i,row] of [0,6].entries()) {
      const cy = i?207:95, stop = !i && paused;
      const color = stop ? '#9990a4' : i?teal:plum;
      const count = i ? slow : fast, target = i ? need : threshold;
      // A fork sends work to both pools. The slow branch keeps moving after the fast one closes.
      const bend = Math.min(14,(b-split)/2);
      const direction = i?1:-1;
      c.beginPath();
      c.moveTo(split,y);
      c.lineTo(split,cy-direction*bend);
      c.quadraticCurveTo(split,cy,split+bend,cy);
      c.lineTo(b,cy);
      c.strokeStyle = stop ? line : color+'8a';
      c.lineWidth = 2;
      c.stroke();
      if (stop) {
        oval(b,cy,10,10,'#eae5ee');
        for (const dx of [-4,1]) box(b+dx,cy-4.5,3,9,1,muted);
      } else {
        path([[b-6,cy-5],[b,cy],[b-6,cy+5]],color,2);
        const p = (t/(i?1.5:.93))%1;
        const px = mix(split,b,ease(p,.57,1));
        const py = mix(y,cy,ease(p,0,.58));
        oval(px,py,5,5,color,'white',1.4);
      }
      text(pools[row][0],mid,cy-11,small?16:18,ink,660);
      text(i?'946.8 s':'46.4 s',mid,cy+14,font,muted,550);
      const columns = i?need:14, pitch = i?18:Math.min(8,.02*w);
      const size = pitch*.75;
      for(let k=0;k<target;k++) {
        const cx = end+(k%columns-(columns-1)/2)*pitch;
        const yy = cy-13+(i?0:Math.floor(k/columns)-1.5)*pitch;
        box(cx-size/2,yy-size/2,size,size,1.5,k<count?color:'#e6e0eb');
      }
      const status = i ? (count<need?'Priority':'Minimum met') : stop?'On hold':'Filling';
      text(status,end,cy+18,small?12:14,stop?muted:color,640);
    }
    box(hub-r,y-r,2*r,2*r,10,'#f5ebf8','#d4b8db');
    for (const dy of [-11,0,11]) {
      path([[hub-13,y+dy],[hub+13,y+dy]],plum,1.7);
      oval(hub+(dy===0?7:-5),y+dy,3.8,3.8,plum);
    }
    const status = !paused?'Both simulators receive trials':slow<need?'New trials go to RoboDojo':'RoboDojo reaches its minimum';
    text(status,w/2,266,small?14:16,paused?teal:plum,620);
  }

  const scenes = {
    harness: { draw:harness, duration:18.5, poster:0, steps:[
      [0, 'Observe', '<strong>Agent query</strong> &nbsp;“Show me the block.”<br>The camera returns a fresh image while the arm stays still.'],
      [4.2, 'Locate', '<span class="harness-legend">'+pools.map(([name,color])=>
        '<span style="--sim:'+color+'">'+name+'</span>').join('')+'</span>'],
      [8.8, 'Act', '<span class="harness-moves">'+['Approach','Descend','Grasp','Lift'].map(move=>
        '<span>'+move+'</span>').join('<i aria-hidden="true"></i>')+'</span>'+
        '<span class="harness-guard"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 21h20Z M12 9v5 M12 17v.2"/></svg>'+
        'A blocked arm stops the sequence. Normal contact with the block lets the gripper continue lifting.</span>'],
      [15.5, 'Observe', '<strong>Grasp check</strong><br>The new view and the gap between the fingers help the agent detect a missed grasp.']
    ]},
    dagpo: { duration:28.8, poster:11.7, steps:[
      [0, 'Two ratios', 'Other trials can fill a batch before a long trial ends. A frozen snapshot separates earlier policy drift from the current update.',trialTimeline,
        'A token sampled under policy v1 is ready for training under v3. For that token, the lag ratio compares the frozen snapshot with the sampling policy. The update ratio compares the live policy with the same snapshot.'],
      [12.5, 'Batch balance', 'In Stage 2, DAGPO reserves 66 of 128 group slots. The remaining 62 fill in arrival order up to each simulator’s cap.',batch,
        'Illustration followed by measured Stage 2 mean shares. '+pools.map(([name,,,,mean])=>name+' '+mean.toFixed(1)+'%').join(', ')+'. All steady-state updates met all seven quotas.'],
      [20.9, 'Curriculum', 'Stage 2 adds RoboTwin 2.0 and RoboDojo. Skills with a recent success rate of 10–85% get full sampling weight.',curriculum,
        'Updates 1–65 sample uniformly across tasks within LIBERO, ArkPaint, Meta-World, RoboLab-120 and ManiSkill 3. Updates 66–200 retain all five and add RoboTwin 2.0 and RoboDojo. Sampling favors skills with intermediate success rates.']
    ]},
    infra: { duration:24.8, poster:4.2, steps:[
      [0, 'GPU sharing', 'The arm holds its pose while the policy updates. Inference resumes from the same scene and the arm lifts the block.',keepScene,
        'The simulation stays on separate GPUs while the shared GPU pool switches from inference to training and back.'],
      [8.5, 'Slot reuse', 'In this example, four slots from this group join four freed by other groups to run eight new trials.',reuseSlots,
        'Each horizontal lane is one simulator slot. Green segments show new work starting before all eight original trials finish.'],
      [16.4, 'Scheduling', 'In this example, LIBERO has enough results in reserve. The scheduler pauses new launches there and prioritizes RoboDojo.',dispatch,
        'The median trial lasts 46.4 seconds in LIBERO and 946.8 seconds in RoboDojo. Trials already running continue when new launches pause.']
    ]}
  };

  function setup(figure) {
    const {draw,duration,steps,poster = duration-1} = scenes[figure.dataset.scene];
    const canvas = figure.querySelector('canvas');
    const loop = figure.querySelector('.harness-loop');
    const article = figure.closest('article');
    const features = loop ? [] : article.querySelectorAll('.method-features > div');
    const name = figure.getAttribute('aria-label');
    const toggleHTML = '<button type="button" class="round"></button>';
    const controls = loop ? '' : '<div class="method-controls">' + toggleHTML +
      steps.map(([,label])=>'<button class="beat">'+label+'</button>').join('') + '</div>';
    figure.insertAdjacentHTML('beforeend',
      '<figcaption>'+steps.map(([,,text])=>'<span>'+text+'</span>').join('')+
      (loop ? toggleHTML : '')+'</figcaption>'+controls);
    const caption = figure.querySelector('figcaption');
    const toggle = figure.querySelector('.round');
    const beats = figure.querySelectorAll('.beat, .harness-node');
    const end = index=>steps[index+1]?.[0] ?? duration;
    // A direct link to the walkthrough plays it once. Normal reading keeps the site's motion setting.
    const direct = location.hash === '#'+article.id && !reduced && !navigator.connection?.saveData;
    let view, current = -1, visible = false, playing = !calm || direct;
    let time = playing ? 0 : poster, frame, last;
    let playFrom = playing ? null : 0;

    function paint() {
      if (!view) return;
      const index = steps.findLastIndex(([start])=>time>=start);
      const start = steps[index][0];
      if (current!==index) {
        current = index;
        if (playing && !reduced) caption.children[index].animate(
          [{opacity:.45,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],
          {duration:300,easing:'ease-out'}
        );
        steps.forEach((_,i)=>{ caption.children[i].style.visibility = i===index ? 'visible' : 'hidden'; });
        features.forEach((feature,i)=>feature.classList.toggle('in-view',i===index));
        if (!loop) canvas.setAttribute('aria-label',steps[index][4]);
        beats.forEach((b,i)=>{
          // The last feedback step returns to the Observe control.
          if (i===index % beats.length) b.setAttribute('aria-current','step');
          else b.removeAttribute('aria-current');
          if (!loop) b.style.setProperty('--played',i<index ? 1 : 0);
        });
      }
      if (!loop) beats[index].style.setProperty('--played',(time-start)/(end(index)-start));
      if (loop) {
        view.c.clearRect(0,0,view.w,288);
        draw(view,time,index);
      } else {
        const t = time-start;
        // One chapter follows the same token from the long trial to the two ratios.
        if (steps[index][3]===trialTimeline && t>=lagIntroSeconds) diagram(view,policyRatios,t-lagIntroSeconds);
        else diagram(view,steps[index][3],t);
      }
    }
    function tick(now) {
      if (last !== undefined) time += Math.min((now-last)/1000,.1);
      last = now;
      if ((loop || direct) && time>=duration) {
        time = duration;
        paint();
        playFrom = 0;
        setPlaying(false);
        return;
      }
      time %= duration;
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
    function seek(t) {
      time = t;
      paint();
    }
    function setPlaying(value) {
      playing = value;
      toggle.innerHTML = icon(playing?'pause':'play');
      toggle.setAttribute('aria-label',(playing?'Pause ':'Play ')+name);
      sync();
    }
    toggle.onclick = ()=>{
      if (!playing && playFrom !== null) {
        seek(playFrom);
        playFrom = null;
      }
      setPlaying(!playing);
    };
    beats.forEach((beat,index)=>{
      beat.onclick = ()=>{
        if (!reduced) {
          playFrom = null;
          seek(steps[index][0]);
          if (!playing) setPlaying(true);
          return;
        }
        // A paused step shows its outcome, so the sequence also works without motion.
        seek(playing ? steps[index][0] : end(index)-.35);
        playFrom = playing ? null : steps[index][0];
      };
    });
    setPlaying(playing);
    function resize() {
      view = drawing(canvas);
      if (loop) {
        view.nodes = loopBounds(canvas,beats);
        view.moves = caption.querySelectorAll('.harness-moves span');
      }
      paint();
    }
    new ResizeObserver(resize).observe(canvas);
    const threshold = loop ? .35 : .6;
    new IntersectionObserver(([entry])=>{
      visible = entry.intersectionRatio>=threshold;
      sync();
    },{threshold}).observe(figure);
    document.addEventListener('visibilitychange',sync);
    const observer = new MutationObserver(sync);
    document.querySelectorAll('dialog').forEach(el=>observer.observe(el,{attributeFilter:['open']}));
    document.fonts.ready.then(resize);
  }
  document.querySelectorAll('.method-demo').forEach(setup);
})();
