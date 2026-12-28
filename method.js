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

  function dagpo(d,time,stage) {
    const t = time-scenes.dagpo.steps[stage][0];
    if (stage===0) curriculum(d,t);
    if (stage===1) policyRatios(d,t);
    if (stage===2) updateRules(d,t);
  }

  // Both jaws close before the shared load moves. Mirror the arm, not the tray.
  function practiceLift(d,mid,scale,phase,paired) {
    const {c,path,box,oval,gradient} = d;
    const lower = ease(phase,0,.4), grip = ease(phase,.4,.6);
    const rise = 55*ease(phase,.6,1);
    const wrist = 90+45*lower-rise, base = 184-rise;
    const half = paired ? 210 : 131;
    c.save();
    c.translate(mid,214-184*scale);
    c.scale(scale,scale);
    path([[-half-12,194],[half-12,194],[half+12,157],[12-half,157]],'#dad5e7',1,
      gradient(0,157,0,37,'#f7f6fc','#e7e3ef'));
    if (paired) {
      oval(0,185,82,8,'#4229521c');
      const shade = gradient(0,base-42,0,42,'#54c8bd',teal);
      path([[-78,base-8],[-69,base-16],[78,base-16],[69,base-8]],'#62c6bd',1,'#93e0d4');
      path([[69,base-8],[78,base-16],[78,base-7],[69,base+1]],teal,1,teal);
      box(-78,base-8,147,10,2,teal);
      for (const side of [-1,1]) {
        const x = side*46;
        box(x-14,base-39,28,30,3,shade);
        box(x-14,base-40,28,5,2,'#95ede0');
        c.save();
        c.translate(x,0);
        c.scale(-side,1);
        c.translate(-177,0);
        arm(d,177,wrist);
        gripper(d,177,wrist,26-11*grip);
        c.restore();
      }
    } else {
      oval(80,185,31,6,'#4229521c');
      c.translate(-127,0);
      arm(d,207,wrist);
      cube(d,207,base,36);
      gripper(d,207,wrist,28-10*grip);
    }
    c.restore();
  }

  function curriculum(d,t) {
    const {c,w,path,text} = d;
    const compact = w<500;
    const expand = ease(t,2.6,3.6);
    const y = 56, halfArrow = Math.min(52,w*.065);
    const start = w/2-halfArrow, end = w/2+halfArrow;
    path([[start,y],[end,y]],line,1.6);
    if (expand) {
      const x = mix(start,end,expand);
      path([[start,y],[x,y],[x-6,y-5],[x,y],[x-6,y+5]],teal,2);
    }
    for (const paired of [false,true]) {
      const mid = w*(paired ? .75 : .25);
      const scale = paired ? Math.min(.76,w*.46/454) : Math.min(.84,w*.42/286);
      c.save();
      c.globalAlpha = paired ? .38+.62*expand : 1;
      text(paired ? 'Stage 2 · Updates 66–200' : 'Stage 1 · Updates 1–65',
        mid,24,w<420 ? 11.5 : 14,muted,560);
      text(paired ? '7 simulators' : '5 simulators',mid,y,compact ? 18 : 22,paired ? teal : plum,670);
      practiceLift(d,mid,scale,paired ? (t-3.45)/2.9 : (t-.12)/2.45,paired);
      text(paired ? 'Frontier sampling' : 'Uniform sampling',mid,256,compact ? 14 : 16,ink,610);
      c.restore();
    }
  }

  function policyRatios(d,t) {
    const {c,w,box,oval,path,text,gradient} = d;
    const compact = w<540;
    const xs = [.16*w,.5*w,.84*w], y = 68;
    const radius = compact ? 30 : 33;
    const colors = [muted,teal,plum];
    const labels = compact ? ['Behavior','Snapshot','Live'] : ['Behavior policy','Frozen snapshot','Live policy'];
    const when = ['At generation','At update start','During update'];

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
      const color = colors[i+1], progress = ease(t,.25+i*.8,1.15+i*.8);
      path([[a,y],[b,y]],line,1.5);
      if (progress) {
        const tip = mix(a,b,progress);
        path([[a,y],[tip,y]],gradient(a,y,b-a,0,color+'52',color),2.5);
        path([[tip-6,y-5],[tip,y],[tip-6,y+5]],color,2.2);
      }
    }
    xs.forEach((x,i)=>{
      const color = colors[i];
      const reveal = i ? ease(t,i*.8-.25,i*.8+.25) : 1;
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
      const age = t-1.95-i*2.05;
      const reveal = ease(age,0,.48);
      if (!reveal) return;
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

      // The snapshot supplies the numerator on the left and denominator on the right.
      [i+1,i].forEach((id,row)=>{
        const p = ease(age,.12+row*.22,1.18+row*.22);
        if (!p) return;
        c.save();
        c.globalAlpha = Math.min(1,p*3);
        policy(id,mix(xs[id],x,p),mix(y,204+(row ? 18 : -19),p),27);
        c.restore();
      });
      c.save();
      c.globalAlpha = ease(age,1.34,1.82);
      text(i ? 'Clip the update ratio' : 'Scale the advantage',mid,259,compact ? 13 : 15,ink,550);
      c.restore();
    });
  }

  // These are the two analytical transfer functions, not measured training curves.
  function updateRules(d,t) {
    const {c,w,path,text,box,oval} = d;
    const compact = w<540, font = compact ? 12 : 13;
    const top = 78, floor = 212;
    path([[w/2,18],[w/2,268]],line);
    [teal,plum].forEach((color,i)=>{
      const start = w*i/2, mid = start+w/4;
      const left = start+(compact ? 39 : 49), right = start+w/2-(compact ? 14 : 26);
      const x = v=>mix(left,right,i ? (v-.6)/.88 : v/5.7);
      const y = v=>mix(floor,top,i ? (v-.6)/.88 : v/2.6);
      const progress = ease(t,.25+i*2.85,3.45+i*2.85);
      const cursor = mix(left,right,progress);
      text(i ? 'Asymmetric clip' : 'IcePop + TIS',
        mid,25,compact ? 15 : 18,color,660);
      text(i ? 'Clipped ratio' : 'Token weight',left,59,font,muted,550,'left');
      text(i ? 'Update ratio r' : 'Lag ratio w',mid,264,compact ? 14 : 15,color,620);
      if (i) {
        box(x(.8),top,x(1.28)-x(.8),floor-top,0,plum+'0c');
      } else {
        // IcePop rejects either tail. Endpoints themselves remain in the trust band.
        box(left,top,x(.2)-left,floor-top,0,coral+'15');
        box(x(5),top,right-x(5),floor-top,0,coral+'15');
      }
      const xticks = i ? [.8,1,1.28] : [.2,2,5];
      const yticks = i ? [.8,1,1.28] : [0,1,2];
      const label = v=>i && v!==1 ? v.toFixed(2) : String(v);
      for (const v of yticks) {
        path([[left,y(v)],[right,y(v)]],line);
        text(label(v),left-7,y(v),font,muted,530,'right');
      }
      path([[left,top],[left,floor],[right,floor]],'#beb7cd',1.2);
      c.save();
      c.setLineDash([3,4]);
      for (const v of xticks) {
        path([[x(v),top],[x(v),floor]],color+'48',1.2);
        text(label(v),x(v),floor+17,font,ink,550);
      }
      c.restore();
      if (!i) {
        // Point into the excluded bands without covering their open and closed endpoints.
        function masked(target,dir,cy) {
          const tail = target+dir*16;
          path([[tail,cy],[target,cy],[target+dir*5,cy-3.5],[target,cy],[target+dir*5,cy+3.5]],coral,1.5);
          text('Masked',tail+dir*5,cy,font,coral,640,dir>0?'left':'right');
        }
        masked(x(.1),1,top+14);
        masked(x(5.35),-1,compact ? y(1.5) : top+14);
      }
      const marker = (v,value,open=false)=>oval(x(v),y(value),4,4,open?'white':color,color,1.6);
      c.save();
      c.beginPath();
      c.rect(left-6,top-6,cursor-left+6,floor-top+12);
      c.clip();
      if (i) {
        // This is the clipped term. The objective also retains the raw ratio.
        path([[left,y(.8)],[x(.8),y(.8)],[x(1.28),y(1.28)],[right,y(1.28)]],color,3);
        marker(.8,.8);
        marker(1.28,1.28);
      } else {
        path([[left,floor],[x(.2),floor]],coral,3);
        path([[x(.2),y(.2)],[x(2),y(2)],[x(5),y(2)]],color,3);
        path([[x(5),floor],[right,floor]],coral,3);
        marker(.2,0,true);
        marker(.2,.2);
        marker(2,2);
        marker(5,2);
        marker(5,0,true);
      }
      c.restore();
      if (progress>0 && progress<1) {
        const v = i ? mix(.6,1.48,progress) : 5.7*progress;
        const value = i ? Math.max(.8,Math.min(v,1.28)) : v<.2 || v>5 ? 0 : Math.min(v,2);
        oval(cursor,y(value),9,9,color+'24');
        oval(cursor,y(value),5,5,color,'white',1.5);
      }
    });
  }


  // Stage 2 limits from the paper. The last field is one possible allocation, not run data.
  const pools = [
    ['LIBERO',       '#70358d', 20,43,43],
    ['Meta-World',   '#a765bc',  6,12,12],
    ['ManiSkill 3',  '#5664bf',  4,10,10],
    ['RoboTwin 2.0', '#377eb0', 20,47,32],
    ['ArkPaint',    '#13837f',  4, 8, 6],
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

  // Eight trial outcomes form one group in the training batch.
  const exampleRewards = [0,1,1,0,1,0,0,1];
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
    dagpo: { draw:dagpo, duration:24, poster:7.2, steps:[
      [0, 'Curriculum', 'At update 66, we add RoboTwin 2.0 and RoboDojo and sample skills with intermediate success rates more often.'],
      [7.6, 'Two ratios', 'DAGPO scores the same token in the same context under all three policies. Both ratios use the frozen snapshot.'],
      [15.6, 'Update', 'DAGPO masks tokens with extreme lag ratios and caps the remaining weights at 2. It clips the update ratio separately.']
    ]},
    batch: { draw:batch, duration:13.4, steps:[
      [0, 'Collect', 'Each square is a group of eight attempts at one task.'],
      [3.2, 'Reserve', 'In Stage 2, the minimum quotas reserve 66 of the 128 group slots across seven simulators.'],
      [7.8, 'Fill', 'The next 62 groups enter in arrival order, skipping simulators that have reached their cap.']
    ]}
  };

  function setup(figure) {
    const {draw,duration,steps,poster = duration-1} = scenes[figure.dataset.scene];
    const canvas = figure.querySelector('canvas');
    const loop = figure.querySelector('.harness-loop');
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
    const direct = loop && location.hash === '#rua-harness' && !reduced && !navigator.connection?.saveData;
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
        beats.forEach((b,i)=>{
          // The last feedback step returns to the Observe control.
          if (i===index % beats.length) b.setAttribute('aria-current','step');
          else b.removeAttribute('aria-current');
          if (!loop) b.style.setProperty('--played',i<index ? 1 : 0);
        });
      }
      if (!loop) beats[index].style.setProperty('--played',(time-start)/(end(index)-start));
      view.c.clearRect(0,0,view.w,288);
      draw(view,time,index);
    }
    function tick(now) {
      if (last !== undefined) time += Math.min((now-last)/1000,.1);
      last = now;
      if (loop && time>=duration) {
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
        if (loop && !reduced) {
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
