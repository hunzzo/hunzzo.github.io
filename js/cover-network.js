// Each fibre is a 3D curve. The opening view uses the composition of the
// original drawing as a reference plane. Its rays carry independent depths.
(() => {
 const mount=document.querySelector('.cover-network');
 if(!mount)return;
 const header=mount.parentElement,track=header.parentElement;
 const travel=track.nextElementSibling?.tagName === 'MAIN' ? .96 : .64;
 const still=matchMedia('(prefers-reduced-motion: reduce)');
 const surface=()=>mount.appendChild(document.createElement('canvas'));
 let sky=surface(),light=surface().getContext('2d');
 const {sin,cos,PI,exp,hypot,min,max,abs,pow,sqrt}=Math;
 let w,h,H,u,density,seed,nodes,edges,motes,signals,time=0,next=0,index=0,visible=true,raf=0,prev=0;
 let progress=0,goal=0,move=0,truck=0,lift=0,pan=0,tilt=0,dirty=true,settled=false;
 const depth=[.68,1.33,1.04,.79,1.59,.87,1.87,.91,.77,1.35,1.51,1.91,2.09,1.67,.84,2.34,2.72];
 const clamp=x=>Math.max(0,Math.min(1,x));
 function camera(t){
   const motion=t*(1.09-.09*t);
   move=.59*motion;
   truck=w*(.116*motion+.018*sin(t*PI));
   lift=h*(.107*motion-.018*sin(t*PI));
   pan=w*.047*motion; tilt=h*.024*motion;
   header.style.setProperty('--rise',(-h*.16*t)+'px');
   dirty=true;
 }
 function project([x,y,z]){
   const d=z-move,scale=z/max(.055,d);
   return [w*.5+pan+((x-w*.5)*z-truck)/max(.055,d),
           h*.32+tilt+((y-h*.32)*z-lift)/max(.055,d),
           scale,clamp((d-.105)/.25)];
 }
 // GPU and software rendering use the same perspective, coordinates and lens.
 const palette=new Map();
 function rgb(c){
   if(!palette.has(c))palette.set(c,c.split(',').map(Number).map(v=>v/255));
   return palette.get(c);
 }
 function makeGPU(){
   const gl=sky.getContext('webgl2',{alpha:false,antialias:true,depth:false,stencil:false,preserveDrawingBuffer:true});
   if(!gl)return null;
   const program=gl.createProgram();
   function shader(type,src){
     const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
     if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
     gl.attachShader(program,s);gl.deleteShader(s);
   }
   shader(gl.VERTEX_SHADER,`#version 300 es
   layout(location=0) in vec3 world;
   layout(location=1) in vec4 tint;
   layout(location=2) in float diameter;
   uniform vec3 camera;
   uniform vec2 lens, view;
   uniform float dpi;
   out vec4 shade;
   void main(){
     float d=world.z-camera.z;
     vec2 p=world.xy-camera.xy+lens*d;
     gl_Position=vec4(vec2(2.,-2.)*p/view,0.,max(d,.01));
     float scale=world.z/max(d,.09);
     float haze=smoothstep(.105,.355,d);
     gl_PointSize=clamp(diameter*scale*dpi,1.,384.);
     shade=vec4(tint.rgb,tint.a*haze*(diameter>0.?min(1.,diameter*dpi*scale):min(1.48,sqrt(scale))));
   }`);
   shader(gl.FRAGMENT_SHADER,`#version 300 es
   precision highp float;
   in vec4 shade;
   uniform int mode;
   out vec4 frag;
   void main(){
     float weight=1.;
     if(mode!=0){
       vec2 q=gl_PointCoord*2.-1.;
       float radius=dot(q,q);
       if(radius>1.)discard;
       weight=mode==2?exp(-4.1*sqrt(radius))*(1.-radius):1.-smoothstep(.25,1.,radius);
     }
     frag=vec4(shade.rgb*shade.a*weight,1.);
   }`);
   gl.linkProgram(program);
   if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
   const uni=name=>gl.getUniformLocation(program,name);
   const cam=uni('camera'),lens=uni('lens'),view=uni('view'),dpi=uni('dpi'),mode=uni('mode');
   const buffer=gl.createBuffer(),indices=gl.createBuffer();
   let n=0,offset=0,sizes=[];
   return {
    upload(vertices,ranges){
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
      for(const [i,size,bytes] of [[0,3,0],[1,4,12],[2,1,28]]){
        gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,32,bytes);
      }
      const ids=new Uint32Array(ranges[0]+ranges[1].length);
      let cursor=0,j=0;
      for(const end of ranges[1]){
        while(j<end)ids[cursor++]=j++;
        ids[cursor++]=0xffffffff;
      }
      n=ids.length;offset=ranges[0];sizes=ranges.slice(2);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ids,gl.STATIC_DRAW);
    },
    paint(){
      if(gl.isContextLost())return;
      gl.viewport(0,0,sky.width,sky.height);
      gl.clearColor(.01,.019,.043,1);gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
      gl.uniform2f(view,w,h);gl.uniform2f(lens,pan,tilt-h*.18);
      gl.uniform3f(cam,truck,lift,move);gl.uniform1f(dpi,density);
      gl.uniform1i(mode,0);gl.drawElements(gl.LINE_STRIP,n,gl.UNSIGNED_INT,0);
      gl.uniform1i(mode,1);gl.drawArrays(gl.POINTS,offset,sizes[0]);
      gl.uniform1i(mode,2);gl.drawArrays(gl.POINTS,offset+sizes[0],sizes[1]);
    }
   };
 }
 let gpu=null;
 try{gpu=makeGPU()}catch(err){console.warn('Using software projection',err)}
 let fallback;
 if(!gpu){const old=sky;sky=document.createElement('canvas');old.replaceWith(sky);fallback=sky.getContext('2d')}
 else{
   sky.addEventListener('webglcontextlost',event=>{event.preventDefault()});
   sky.addEventListener('webglcontextrestored',()=>{gpu=makeGPU();build()});
 }
 const bed={};
 let paths=[],points=[],clouds=[];
 function upload(){
   if(!gpu)return;
   const ends=[];let n=0;
   for(const [p] of paths){n+=p.length;ends.push(n)}
   const data=new Float32Array((n+points.length+clouds.length)*8);
   let i=0;
   const push=([x,y,z],c,a,size)=>{
     data[i++]=(x-w*.5)*z;data[i++]=(y-h*.32)*z;data[i++]=z;
     data[i++]=c[0];data[i++]=c[1];data[i++]=c[2];data[i++]=a;data[i++]=size;
   };
   for(const [p,c,a,width] of paths){
     const pigment=rgb(c),weight=a*min(2.2,width*density);
     for(const q of p)push(q,pigment,weight,0);
   }
   for(const list of [points,clouds])for(const [p,c,a,size] of list)push(p,rgb(c),a,size*2);
   gpu.upload(data,[n,ends,points.length,clouds.length]);
   paths=[];points=[];clouds=[];
 }
 function renderBase(){
   dirty=false;
   if(gpu){gpu.paint();return}
   const ctx=fallback;
   ctx.clearRect(0,0,w,h);
   for(let j=0;j<paths.length;j+=settled?1:3){
     const [p,c,a,l]=paths[j],first=project(p[0]);
     ctx.beginPath();ctx.moveTo(first[0],first[1]);
     for(let i=settled?1:3;i<p.length;i+=settled?1:3){
       const q=project(p[i]);ctx.lineTo(q[0],q[1]);
     }
     ctx.strokeStyle=color(c,a*first[3]*(settled?1:2.4));
     ctx.lineWidth=l*min(1.5,first[2]);ctx.stroke();
   }
   for(let j=0;j<points.length;j+=settled?1:4){
     const [p,c,a,size]=points[j],[x,y,s,f]=project(p);
     if(x>0&&x<w&&y>0&&y<h)speck(ctx,x,y,size*min(2,s),c,a*f);
   }
   for(const [p,c,a,size] of clouds){
     const [x,y,s,f]=project(p);halo(ctx,x,y,size*min(s,2),c,a*f);
   }
 }
 const r=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 const sym=()=>r()*2-1,gauss=()=>sym()+sym()+sym(),mix=(a,b,t)=>a+(b-a)*t;
 const color=(c,a)=>'rgba('+c+','+min(1,a)+')';
 const blue='74,122,255',lav='156,123,255',ice='115,217,255',white='222,246,255',gold='255,155,92',orchid='220,121,249';
 function halo(ctx,x,y,size,c,amount,ratio=1,angle=0){
   if(ctx===bed){clouds.push([[x,y,1.6],c,amount,size]);return}
   if(size<.01||amount<.001)return;
   ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(size,size*ratio);
   const gr=ctx.createRadialGradient(0,0,0,0,0,1);
   for(const [stop,b] of [[0,1],[.12,.73],[.32,.36],[.62,.09],[1,0]])gr.addColorStop(stop,color(c,b*amount));
   ctx.fillStyle=gr;ctx.fillRect(-1,-1,2,2);ctx.restore();
 }
 function speck(ctx,x,y,radius,c,a){
   ctx.fillStyle=color(c,a);
   if(radius<.84){ctx.fillRect(x-radius,y-radius,2*radius,2*radius);return}
   ctx.beginPath();ctx.arc(x,y,radius,0,PI*2);ctx.fill();
 }
 function stroke(ctx,p,c,a,width,start=0,end=p.length-1){
   if(ctx===bed){
     const path=start===0&&end===p.length-1?p:p.slice(start,end+1);
     paths.push([path,c,a,width]);return;
   }
   ctx.beginPath();ctx.moveTo(p[start][0],p[start][1]);
   for(let i=start+1;i<=end;i++)ctx.lineTo(p[i][0],p[i][1]);
   ctx.strokeStyle=color(c,a);ctx.lineWidth=width;ctx.stroke();
 }
 // Interpolated knots keep neighbouring filaments in the same curved bundle.
 function curve(knots,samples=96){
   const out=[],l=knots.length-1;
   for(let i=0;i<=samples;i++){
     const t=i/samples*l,k=min(l-1,Math.floor(t)),s=t-k;
     out.push([0,1,2].map(d=>{
       const a=knots[max(0,k-1)][d],b=knots[k][d],c=knots[k+1][d],e=knots[min(l,k+2)][d];
       return b+.5*s*((c-a)+s*((2*a-5*b+4*c-e)+s*(3*b-3*c+e-a)));
     }));
   }
   return out;
 }
 function strand(p,width,loose=1){
   const phase=r()*6.28,twist=1+r()*1.65,rise=sym(),sway=sym(),x0=sym(),y0=sym();
   let x=0,y=0;
   return p.map(([a,b,z],i)=>{
     const t=i/(p.length-1),fade=pow(max(0,sin(t*PI)),.72),theta=t*PI*twist+phase;
     x=.86*x+sym();y=.86*y+sym();
     const amp=width*(.024+fade);
     return [a+amp*(.48*cos(theta)+.42*x0+.34*rise*sin(2*theta)+x*.026*loose),
             b+amp*(.56*sin(theta)+.54*y0+.29*sway*cos(theta*1.7)+y*.03*loose),z+amp*(.8*sin(theta*1.37)+.44*sway)/(h*1.45)];
   });
 }
 function hair(p,c,a,width,branch){
   if(branch<1||p.length<9)return;
   const k=Math.floor(r()*(p.length-5)),q=p[k],end=p[k+3];
   let angle=Math.atan2(end[1]-q[1],end[0]-q[0])+sym()*.94;
   const path=[q],len=width*(.46+r());
   let bend=sym()*.10;
   for(let i=0;i<19;i++){
     angle+=bend+sym()*.21;
     path.push([path[i][0]+cos(angle)*len/19,path[i][1]+sin(angle)*len/19,q[2]+(i+1)*bend*.019]);
   }
   stroke(bed,path,c,a,(.2+branch*.11)*u);
   if(r()<.68)points.push([path[19],c,a*2.9,u*(.24+.68*r())]);
   if(branch>1){hair(path,c,a*.83,len*.58,branch-1);hair(path,c,a*.67,len*.68,branch-1)}
 }
 function weave(p,weight,tint,focus){
   let dist=0;
   for(let i=1;i<p.length;i++)dist+=hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);
   const spread=min(dist*.21,u*64)*(.8+.2*weight);
   const colors=[tint,tint,ice,blue,lav,white];
   const base=focus?1:.29;
   for(let j=0;j<4;j++){
     const core=j===0?p:strand(p,spread*(.19+.3*j));
     if(!j){
       stroke(bed,core,tint,.024*base*weight,26*u);
       stroke(bed,core,blue,.057*base*weight,10*u);
     }
     const count=Math.ceil((focus?24:10)*weight*(j===0?1.6:.68));
     for(let n=0;n<count;n++){
       const c=colors[Math.floor(r()*colors.length)];
       const strength=base*(j===0?1:.58)*(.026+.24*pow(r(),3));
       const path=strand(core,spread*(.045+.87*pow(r(),2.6)),1.25);
       stroke(bed,path,c,strength,(.28+r()*.63)*u);
       if(n%4===0)hair(path,c,.20*base,min(dist*.18,85*u),3);
       if(n%2===0){
         const k=Math.floor(r()*76);
         stroke(bed,path,c,strength*1.5,.54*u,k,k+3+Math.floor(r()*16));
       }
       for(let l=0;l<(focus?10:3);l++){
         const [x,y,z]=path[Math.floor(r()*path.length)],s=.18+pow(r(),4)*.8;
         const off=pow(r(),3)*10*u;
         points.push([[x+off*gauss(),y+off*gauss(),z],c,base*(.1+r()*.56),s*u]);
       }
     }
   }
   return dist;
 }
 function build(){
   const rect=mount.getBoundingClientRect();
   if(!rect.width||!rect.height)return;
   w=rect.width;h=rect.height;H=h*.61;
   u=min(1.8,max(.62,sqrt(w*h/1180000)));
   density=min(2,max(1.2,window.devicePixelRatio),sqrt(4600000/(w*h)));
   paths=[];points=[];clouds=[];
   sky.width=Math.round(w*density);sky.height=Math.round(h*density);
   for(const ctx of [fallback,light].filter(Boolean)){
     const cv=ctx.canvas;
     cv.width=Math.round(w*density);cv.height=Math.round(h*density);
     ctx.setTransform(density,0,0,density,0,0);
     ctx.globalCompositeOperation='lighter';ctx.lineJoin='round';ctx.lineCap='round';
   }
   seed=19347;edges=[];signals=[];motes=[];time=index=next=0;
   const narrow=w<h*1.04;
   const map=(x,y,z=1.6)=>[x*w,y*H,z];
   const coords=narrow?[
     [.335,.51,1.16],[.79,.29,.91],[.71,.80,.76],[.065,.97,.66],[.11,.095,.47],[.51,-.11,.55],
     [1.16,.62,.86],[.93,1.23,.5],[-.19,.42,.86],[-.2,1.47,.53],[1.18,-.14,.58],
     [.08,.63,.25],[.50,.21,.34],[.45,.89,.25],[.82,.56,.38]]:
    [[.407,.49,1.22],[.735,.30,.94],[.842,.815,.70],[.115,.975,.71],[.113,.145,.53],[.522,-.12,.55],
     [1.095,.54,.84],[1.02,1.37,.51],[-.113,.54,.84],[-.1,1.48,.53],[1.13,-.16,.58],
     [.224,.63,.28],[.58,.176,.31],[.575,.80,.34],[.9,.43,.36]];
   // Distant junctions align behind the nearer branches in the opening view.
   coords.push(narrow?[.39,.52,.32]:[.43,.515,.32],narrow?[.61,.645,.27]:[.61,.61,.27]);
   nodes=coords.map(([x,y,s],id)=>({p:map(x,y,depth[id]),s,id,links:[],c:[ice,lav,ice,lav,lav,blue,ice,lav,ice,lav,blue,ice,lav,ice,blue,lav,ice][id]}));
   for(let i=0;i<120;i++){
     const x=r()*w,y=r()*H*1.4;
     clouds.push([[x,y,1.85],i%3?blue:lav,.017,(20+165*r())*u]);
     // Keep the rest of the seeded field stable when omitting fog layers.
     r();r();r();
   }
   for(let i=0;i<40;i++){
     const a=map(r()*1.3-.15,r()*1.4-.23),b=map(r()*1.4-.2,r()*1.6-.23);
     const path=curve([a,[mix(a[0],b[0],.5)+sym()*95*u,mix(a[1],b[1],.5)+sym()*125*u,1.54+sin(i)*.62],b],56);
     for(let j=0;j<8;j++)stroke(bed,strand(path,100*u),i%4?blue:lav,.015+r()*.024,(.4+r()*1.4)*u);
   }
   for(let i=0;i<8000;i++){
     const x=r()*w,y=r()*h,c=r()<.5?ice:lav;
     const z=.56+1.9*((i*0.61803399)%1),radius=(.12+pow(r(),4)*.78)*u;
     points.push([[x,y,z],c,.06+r()*.31,radius]);
     if(i%16===0)halo(bed,x,y,(1+pow(r(),2)*17)*u,c,r()*.105);
     if(i%32===0)motes.push([x,y,r()*6.28,c,r(),z]);
   }
   function link(a,b,amount,dx,dy,second=0){
     const A=nodes[a],B=nodes[b],P=A.p,Q=B.p;
     const offset=(t,x,y)=>[mix(P[0],Q[0],t)+x*min(w,1.7*H),mix(P[1],Q[1],t)+y*H,mix(P[2],Q[2],t)+.14*sin(7*a+3*b+t*5)];
     const p=curve([P,offset(.27,dx,dy),offset(.68,dx*.32+second,dy*.34+second*.66),Q]);
     const dist=weave(p,amount,A.c,amount>.43);
     const e={a,b,p,amount,span: .29+1.45*dist/min(w,h*1.5)};
     edges.push(e);A.links.push(e);B.links.push(e);
   }
   link(8,11,.37,.01,.18);link(3,11,.46,-.01,-.08);
   link(11,4,.32,-.016,.015);link(11,0,.56,-.01,.074);
   link(4,12,.38,.07,-.12);link(12,5,.31,-.05,-.02);link(12,1,.52,.015,.09);
   link(0,12,.32,.045,-.01);link(1,14,.44,.012,.12);
   link(14,6,.39,.04,-.09);link(14,2,.57,-.025,-.05);
   link(3,13,.39,.04,-.14);link(0,13,.48,.02,.08);
   link(2,13,.48,-.023,-.044);link(1,13,.32,-.031,.002);
   link(4,5,.58,.03,-.125);link(5,1,.97,.018,.09,.012);
   link(4,8,.84,-.04,-.026);link(4,0,1,.034,.135,-.02);
   link(3,8,.78,-.037,.01);link(3,9,.88,.018,.07);
   link(7,2,.81,-.042,-.023);link(6,2,1,-.015,.112);
   link(1,6,.98,.06,.065,-.005);link(1,10,1,.053,-.03,.035);
   link(0,8,1.2,-.028,-.083,.041);link(0,5,1,-.019,-.034,-.05);
   link(0,3,1.24,-.014,.14,.026);link(0,2,.81,.04,.045,-.015);
   link(0,1,1.25,.016,-.107,-.012);
   link(15,11,.45,.022,.052);link(15,12,.46,.015,-.075);
   link(15,16,.74,.019,-.038);link(16,1,.5,-.03,-.018);
   link(16,13,.44,.02,0);link(16,14,.46,.017,.041);
   for(const {p:[x,y,z],s,c} of nodes){
     const S=u*s;
     clouds.push([[x,y,z],c,.27,146*S],[[x,y,z],blue,.23,63*S]);
     for(let i=0;i<55*s;i++){
       const theta=r()*6.28,len=(16+pow(r(),2)*105)*S;
       const X=cos(theta)*len,Y=sin(theta)*len;
       const p=curve([[x+gauss()*S*4,y+gauss()*S*4,z],[x+.26*X+gauss()*S*6,y+.26*Y+gauss()*S*7,z+.012*sin(theta)],[x+X,y+Y,z+.073*sin(theta*3)]],32);
       stroke(bed,strand(p,7*S),c,.06+r()*.21,u*.49);
       if(i%3===0)hair(p,c,.29,18*S,2);
     }
     for(let j=0;j<400*s;j++){
       const off=(3+pow(r(),2)*47)*S;
       const q=[x+gauss()*off,y+gauss()*off*.65,z+.02*(off/S/30)*sin(j)],rad=u*(.2+r()*.69);
       points.push([q,r()<.75?c:white,.23+r()*.5,rad]);
     }
     clouds.push([[x,y,z],c,.53,27*S],[[x,y,z],white,.51,11*S]);
   }
   // Use genuine depth on the far side of the foreground junction.
   // Fine, distant branches emerge through the gaps as the camera travels.
   for(const [a,b,offset] of [[11,12,.07],[12,13,-.06],[13,6,-.13],[4,13,.13],[12,6,.03]]){
     const A=nodes[a].p,B=nodes[b].p;
     const p=curve([A,[mix(A[0],B[0],.48)+w*offset,mix(A[1],B[1],.49)+H*offset,2.14],B],96);
     weave(p,.55,lav,true);
   }
   upload();readScroll();progress=goal;camera(progress);settled=true;
   // The network advances while the cover is visible.
   if(!still.matches){trigger(0,-.65)}
   draw();
 }
 function trigger(source,at=time){
   const arrival=nodes.map(()=>Infinity),pending=new Set(nodes.map(n=>n.id));
   arrival[source]=0;
   while(pending.size){
     let v=-1;
     for(const i of pending)if(v===-1||arrival[i]<arrival[v])v=i;
     pending.delete(v);
     for(const e of nodes[v].links){
       const to=v===e.a?e.b:e.a;
       arrival[to]=min(arrival[to],arrival[v]+e.span);
     }
   }
   const ways=edges.map(e=>{
     const {a,b,span}=e,reverse=arrival[a]>arrival[b];
     return {e,reverse,start:min(arrival[a],arrival[b]),strength:abs(arrival[a]-arrival[b])>.96*span?1:.38};
   });
   const shared=max(...arrival.filter((_,i)=>{
     const [x,y]=nodes[i].p;return x>0&&x<w&&y>0&&y<h*.7;
   }))+.57;
   signals.push({at,arrival,ways,shared});
   next=at+max(5.6,shared+2.15);
   if(signals.length>3)signals.shift();
 }
 function draw(){
   if(dirty){
     renderBase();
     for(const n of nodes)n.screen=project(n.p);
     for(const e of edges)e.screen=e.p.map(project);
   }
   light.clearRect(0,0,w,h);
   if(still.matches)return;
   for(const [x0,y0,t,c,k,z] of motes){
     const [x,y,scale,fade]=project([x0,y0,z]);if(!fade||x<0||x>w||y<0||y>h)continue;
     const X=x+sin(time*.32+t)*14*u,Y=y+cos(time*.43+t)*11*u;
     const a=(.45+.41*sin(time*(.5+k)+5*t))*fade;
     speck(light,X,Y,(.3+k*k)*u*min(scale,2.8),c,a);
     if(k>.66)halo(light,X,Y,k*8*u,c,a*.27);
   }
   signals=signals.filter(s=>time-s.at<9);
   for(const s of signals){
     const age=time-s.at;
     // A shared, slow afterglow follows the individual arrivals.
     const resonance=exp(-(((age-s.shared)/.63)**2));
     if(resonance>.008){
       for(const {screen:p,amount} of edges){
         stroke(light,p,orchid,.094*resonance*amount,12*u);
         stroke(light,p,gold,.45*resonance*amount,1.45*u);
       }
       for(const {screen:[x,y,scale,fade],s:power} of nodes){
         if(!fade)continue;
         const p=[x,y],span=(.65+power*.65)*u*min(2,scale)*fade;
         halo(light,...p,136*span,orchid,.47*resonance,.8);
         halo(light,...p,76*span,gold,.77*resonance,.72,-.32);
         halo(light,...p,32*span,white,.55*resonance);
       }
     }
     for(const n of nodes){
       const elapsed=age-s.arrival[n.id];
       if(elapsed<-.21||elapsed>2.1)continue;
       const [x,y,scale,fade]=n.screen;
       const f=exp(-abs(elapsed)* (elapsed<0?13:2.5))*fade,q=n.s*u*min(2.1,scale);
       halo(light,x,y,205*q,n.c,.47*f,.82);
       halo(light,x,y,86*q,gold,.58*f,.54,-.46);
       halo(light,x,y,38*q,white,.9*f);
     }
     for(const {e,reverse,start,strength} of s.ways){
       const t=(age-start)/e.span;
       if(t<0||t>1.34)continue;
       const p=e.screen,reach=(p.length-1),at=z=>Math.round(min(1,max(0,reverse?1-z:z))*reach);
       const gain=strength*min(1,e.amount)*p[at(t)][3]*(1-max(0,t-1)/.34);
       const pos=min(1,max(0,reverse?1-t:t))*reach,floor=Math.floor(pos);
       const [x,y]=p[floor].map((q,i)=>mix(q,p[min(reach,floor+1)][i],pos-floor));
       for(let j=0;j<5;j++){
         const i=at(t-.056*j),l=at(t-.056*(j+1)),v=gain*(1-j/5);
         stroke(light,p,ice,v*.12,9*u,min(i,l),max(i,l));
         stroke(light,p,j?ice:white,.87*v,1.5*u,min(i,l),max(i,l));
       }
       if(t<1){
         halo(light,x,y,48*u,blue,.63*gain);
         halo(light,x,y,13*u,white,.92*gain);
         speck(light,x,y,1.7*u,white,gain);
       }
     }
   }
 }
 function readScroll(){
   if(!h)return;
   const top=track.getBoundingClientRect().top;
   goal=still.matches?0:clamp(-top/(h*travel));
 }
 function frame(now){
   raf=0;
   if(!visible||document.hidden||still.matches)return;
   const delta=now-prev,changing=progress!==goal;
   if(changing||delta>=1000/42){
     time+=min(.085,delta/1000);prev=now;
     if(changing){
       progress=mix(progress,goal,1-exp(-delta/56));
       if(abs(progress-goal)<.0007)progress=goal;
       settled=progress===goal;
       camera(progress);
     }
     if(time>=next)trigger([1,3,2,4,0][index++%5]);
     draw();
   }
   raf=requestAnimationFrame(frame);
 }
 function play(){if(!raf&&visible&&!document.hidden&&!still.matches)raf=requestAnimationFrame(frame)}
 header.addEventListener('click',ev=>{
   if(still.matches||ev.target.closest('a')||!nodes)return;
   const rect=mount.getBoundingClientRect(),x=ev.clientX-rect.left,y=ev.clientY-rect.top;
   const distance=n=>hypot(n.screen[0]-x,n.screen[1]-y);
   const candidates=nodes.filter(({screen:[a,b,,fade]})=>fade&&a>0&&a<w&&b>0&&b<h);
   if(!candidates.length)return;
   const hit=candidates.reduce((a,b)=>distance(a)<distance(b)?a:b);
   signals=[];trigger(hit.id);draw();
 });
 let timer;
 new ResizeObserver(()=>{if(abs(mount.clientWidth-w)>.9||abs(mount.clientHeight-h)>.9){clearTimeout(timer);timer=setTimeout(build,110)}}).observe(mount);
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;readScroll();play()}).observe(mount);
 document.addEventListener('visibilitychange',play);
 window.addEventListener('scroll',readScroll,{passive:true});
 still.addEventListener('change',()=>{build();play()});
 build();play();
})();
