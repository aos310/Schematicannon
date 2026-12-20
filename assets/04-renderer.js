























(function (global) {
  'use strict';

  var VS = [
    'attribute vec3 aPos;', 'attribute vec3 aTint;', 'attribute vec2 aUV;',
    'uniform mat4 uMVP;', 'uniform float uLift;',
    'uniform float uExplode;', 'uniform float uCenterY;',
    'varying vec3 vTint;', 'varying vec2 vUV;',
    'void main(){',
    '  vec3 P = aPos + vec3(0.0, uLift, 0.0);',
    '  P.y += uExplode * floor(aPos.y + uCenterY);',
    '  gl_Position = uMVP * vec4(P, 1.0);',
    '  vTint = aTint;', '  vUV = aUV;',
    '}'
  ].join('\n');
  




  var FS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'varying vec3 vTint;', 'varying vec2 vUV;',
    'uniform sampler2D uTex;', 'uniform float uPass;',
    'void main(){',
    '  vec4 t = texture2D(uTex, vUV);',
    '  float bl = vTint.r < 0.0 ? 1.0 : 0.0;',
    '  vec3 col = abs(vTint);',
    '  if (uPass < 0.5) {',
    '    if (bl > 0.5) discard;',
    







    '    float th = vTint.b < 0.0 ? 0.08 : 0.42;',
    '    if (t.a < th) discard;',
    '    gl_FragColor = vec4(t.rgb * col, 1.0);',
    '  } else {',
    '    if (bl < 0.5) discard;',
    '    float a = t.a * 0.78;',
    '    if (a < 0.03) discard;',
    '    gl_FragColor = vec4(t.rgb * col, a);',
    '  }',
    '}'
  ].join('\n');

  var FD = [
    { n:[ 1, 0, 0], v:[[1,0,0],[1,1,0],[1,1,1],[1,0,1]], t:[[0,1],[0,0],[1,0],[1,1]] },
    { n:[-1, 0, 0], v:[[0,0,1],[0,1,1],[0,1,0],[0,0,0]], t:[[0,1],[0,0],[1,0],[1,1]] },
    { n:[ 0, 1, 0], v:[[0,1,0],[0,1,1],[1,1,1],[1,1,0]], t:[[0,0],[0,1],[1,1],[1,0]] },
    { n:[ 0,-1, 0], v:[[0,0,1],[0,0,0],[1,0,0],[1,0,1]], t:[[0,1],[0,0],[1,0],[1,1]] },
    { n:[ 0, 0, 1], v:[[1,0,1],[1,1,1],[0,1,1],[0,0,1]], t:[[1,1],[1,0],[0,0],[0,1]] },
    { n:[ 0, 0,-1], v:[[0,0,0],[0,1,0],[1,1,0],[1,0,0]], t:[[0,1],[0,0],[1,0],[1,1]] }
  ];
  var NB = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  var TRI = [0,1,2, 0,2,3];
  var FLOATS = 8;    
  var WHITE_TINT=[1,1,1];

  













  function dustGeom(props,pw,TILES){
    var w=(TILES&&TILES.__white__)||[0.0024414,0.0024414,0.0170898,0.0170898];
    var du=TILES&&TILES['lite_dust_'+pw];
    function bar(a,b,c,d,e,f){
      var el=[a,b,c,d,e,f];
      for(var k=0;k<6;k++)el.push([w[0],w[1],w[2],w[3],-1,0]);
      return el;
    }
    function pv(k){return String((props&&props[k])||'none');}
    var els=[bar(6,0.4,6,10,1.6,10)];            
    if(pv('north')!=='none')els.push(bar(6,0.4,0,10,1.6,6));
    if(pv('south')!=='none')els.push(bar(6,0.4,10,10,1.6,16));
    if(pv('west') !=='none')els.push(bar(0,0.4,6,6,1.6,10));
    if(pv('east') !=='none')els.push(bar(10,0.4,6,16,1.6,10));
    if(du){
      

      var el=[3,1.8,3,13,1.8,13, 0,0,[du[0],du[1],du[2],du[3],-1,0],0,0,0];
      el[12]={digit:1};                           
      els.push(el);
    }
    return els;
  }

  










  var ATTACH_BLK=/^(glow_lichen|sculk_vein)$/;
   
  var ATTACH_DEFS=[
    ['north',5,4,[0,0,-0.02, 16,16,-0.02]],
    ['south',4,5,[0,0,16.02, 16,16,16.02]],
    ['west', 1,0,[-0.02,0,0, -0.02,16,16]],
    ['east', 0,1,[16.02,0,0, 16.02,16,16]],
    ['up',   2,3,[0,16.02,0, 16,16.02,16]],
    ['down', 3,2,[0,-0.02,0, 16,-0.02,16]]
  ];
  function attachGeom(bn,props,TILES){
    var u=(TILES&&TILES[bn])||(TILES&&TILES.glow_lichen);
    if(!u)return null;
    var P=props||{},any=false,els=[],k,f;
    for(k=0;k<ATTACH_DEFS.length;k++){
      var d=ATTACH_DEFS[k],v=P[d[0]];
      if(!(v==='true'||v===true||v==='1'))continue;
      any=true;
      var e=d[3].slice();
      for(f=0;f<6;f++)e.push((f===d[1]||f===d[2])?[u[0],u[1],u[2],u[3],-1,0]:0);
      els.push(e);
    }
    

    if(!any){
      for(k=0;k<ATTACH_DEFS.length;k++){
        var d2=ATTACH_DEFS[k],e2=d2[3].slice();
        for(f=0;f<6;f++)e2.push((f===d2[1]||f===d2[2])?[u[0],u[1],u[2],u[3],-1,0]:0);
        els.push(e2);
      }
    }
    return els;
  }
  

  function isBlend(bn){
    if(/^(water|lava|bubble_column|slime_block|honey_block|ice|frosted_ice|blue_ice|nether_portal|end_portal|end_gateway)$/.test(bn))return true;
    return bn.indexOf('glass')>=0;   
  }
   
  var BGS = [
     
    {n:'void',   bg:[0.020,0.020,0.020,1], grid:[0.20,0.52,0.48], base:[0.14,0.38,0.34]},
    {n:'graphite',bg:[0.090,0.100,0.122,1],grid:[0.38,0.42,0.48], base:[0.28,0.32,0.40]},
    {n:'cloud',  bg:[0.945,0.957,0.975,1], grid:[0.42,0.48,0.56], base:[0.30,0.40,0.56]},
    {n:'sky',    bg:[0.827,0.898,0.969,1], grid:[0.36,0.50,0.66], base:[0.24,0.42,0.60]}
  ];

  function verifyFaces() {
    for (var f=0; f<FD.length; f++) {
      var p=FD[f].v,a=p[0],b=p[1],c=p[2],n=FD[f].n;
      var u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
      var cx=u[1]*v[2]-u[2]*v[1],cy=u[2]*v[0]-u[0]*v[2],cz=u[0]*v[1]-u[1]*v[0];
      if (cx!==n[0]||cy!==n[1]||cz!==n[2]) { console.warn('[拾木空间] 面绕序异常，已关闭背面剔除',f); return false; }
    }
    return true;
  }

  function perspective(fovy,aspect,near,far){
    var f=1/Math.tan(fovy/2),nf=1/(near-far);
    return new Float32Array([f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0]);
  }
  function lookAt(eye,center,up){
    var zx=eye[0]-center[0],zy=eye[1]-center[1],zz=eye[2]-center[2];
    var zl=Math.hypot(zx,zy,zz)||1;zx/=zl;zy/=zl;zz/=zl;
    var xx=up[1]*zz-up[2]*zy,xy=up[2]*zx-up[0]*zz,xz=up[0]*zy-up[1]*zx;
    var xl=Math.hypot(xx,xy,xz)||1;xx/=xl;xy/=xl;xz/=xl;
    var yx=zy*xz-zz*xy,yy=zz*xx-zx*xz,yz=zx*xy-zy*xx;
    return new Float32Array([xx,yx,zx,0, xy,yy,zy,0, xz,yz,zz,0,
      -(xx*eye[0]+xy*eye[1]+xz*eye[2]),-(yx*eye[0]+yy*eye[1]+yz*eye[2]),
      -(zx*eye[0]+zy*eye[1]+zz*eye[2]),1]);
  }
  function mul(a,b){
    var o=new Float32Array(16);
    for(var c=0;c<4;c++)for(var r=0;r<4;r++)
      o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];
    return o;
  }
  function compile(gl,type,src){
    var s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error('着色器编译失败: '+gl.getShaderInfoLog(s));
    return s;
  }

  function Buf(cap){this.a=new Float32Array(cap||65536);this.n=0;}
  Buf.prototype._grow=function(extra){
    var need=this.n+extra,cap=this.a.length;
    while(cap<need)cap*=2;
    var b=new Float32Array(cap);b.set(this.a.subarray(0,this.n));this.a=b;
  };
  Buf.prototype.v=function(px,py,pz, r,g,bl, u,vv){
    if(this.n+FLOATS>this.a.length)this._grow(FLOATS);
    var a=this.a,n=this.n;
    a[n]=px;a[n+1]=py;a[n+2]=pz;a[n+3]=r;a[n+4]=g;a[n+5]=bl;a[n+6]=u;a[n+7]=vv;
    this.n=n+FLOATS;
  };
  Buf.prototype.count=function(){return this.n/FLOATS;};
  Buf.prototype.view=function(){return this.a.subarray(0,this.n);};

   
  function Renderer(canvas){
    this.canvas=canvas;
    this.gl=canvas.getContext('webgl',{antialias:true,alpha:true,preserveDrawingBuffer:true,premultipliedAlpha:false})
           ||canvas.getContext('experimental-webgl',{antialias:true,preserveDrawingBuffer:true});
    if(!this.gl)throw new Error('当前浏览器不支持 WebGL，请改用 Chrome / Edge / Firefox');
    var gl=this.gl,prog=gl.createProgram();
    gl.attachShader(prog,compile(gl,gl.VERTEX_SHADER,VS));
    gl.attachShader(prog,compile(gl,gl.FRAGMENT_SHADER,FS));
    gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error('着色器链接失败: '+gl.getProgramInfoLog(prog));
    this.prog=prog;
    this.loc={
      aPos:gl.getAttribLocation(prog,'aPos'),aTint:gl.getAttribLocation(prog,'aTint'),
      aUV:gl.getAttribLocation(prog,'aUV'),
      uMVP:gl.getUniformLocation(prog,'uMVP'),uTex:gl.getUniformLocation(prog,'uTex'),
      uLift:gl.getUniformLocation(prog,'uLift'),
      uExplode:gl.getUniformLocation(prog,'uExplode'),uCenterY:gl.getUniformLocation(prog,'uCenterY'),
      uPass:gl.getUniformLocation(prog,'uPass')
    };
    this.useCull=verifyFaces();
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);
    if(this.useCull){gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);gl.frontFace(gl.CCW);}
    else gl.disable(gl.CULL_FACE);

    this.buf=gl.createBuffer();this.abuf=gl.createBuffer();this.sliceBuf=gl.createBuffer();
    this.ovBuf=gl.createBuffer();this.ovABuf=gl.createBuffer();
    this.gridBuf=gl.createBuffer();this.boxBuf=gl.createBuffer();this.baseBuf=gl.createBuffer();
    this.overlayBuf=gl.createBuffer();this.selBuf=gl.createBuffer();
     
    this.selGlowBuf=gl.createBuffer();
    this.gpuOCap=0;this.gpuACap=0;
    this.gridCount=0;this.boxCount=0;this.baseCount=0;this.selCount=0;this.overlayCount=0;
    this.selGlowCount=0;
    this.totalVerts=0;this.alphaVerts=0;this.sliceVerts=0;
    this.ovCount=0;this.ovACount=0;
    this.builtO=0;this.builtA=0;this.building=false;
    this.layerEnd=[];this.layerAEnd=[];this.layerStart=[];this.layerAStart=[];
    this.yaw=0.72;this.pitch=0.52;this.dist=60;this.target=[0,0,0];
    this._drawRaf=0;this._drawDirty=false;
    this.autoRotate=false;this.showGrid=true;this.showBox=true;this.dark=false;
    this.bgIndex=0;    
    this.model=null;this.geoms=null;this.full=null;this.tints=null;this.entries=null;
    this.fluidH=null;this.fluidKind=null;this.fluidLevel=null;
    this.entryIndex=null;this.voxRangeO=null;this.voxRangeA=null;
    this.overrides=null;this.skipO=null;this.skipA=null;this.selected=null;
    this.onPick=null;this.onTapMiss=null;
    // v80：全局输入锁。解析/加载/替换/变换等重操作期间禁止旋转/缩放/平移/选中，
    // 避免用户误操作打断分块构建，导致"替换一半卡死"。
    this.inputLocked=false;this._resetInput=null;
    this.maxLayer=0;this.curLayer=0;this.singleLayer=false;this.sliceMode=0;
    this.lift=2;this.centerY=0;
    this.explode=0;this.readOnly=false;
    this.layerGap=0;this._preLayerView=null;this._curLayerOff=0;this._curModel=0;
    this.visFilter=null;
    this.blend=null;this.aoEnabled=false;this.aoBlocks=0;
    this.shadowEnabled=false;this._curDir=0;    
    this.tex=null;this.texReady=false;this.noTexture=false;this._buildToken=0;
    this._applyToken=0;   // v80：替换操作的帧批次令牌
    // v81：分块"加载构建阶段"——可见分块全部构建完成后才 onDone，进度条反映真实进度。
    this._loadMode=false;this._loadOnDone=null;this._loadOnProgress=null;
    this._mCache=null;
    this._bindEvents();
    if(global.ResizeObserver){
      try{
        var mo=this,ro=new ResizeObserver(function(){mo._measure();mo.requestDraw();});
        ro.observe(canvas);this._ro=ro;
      }catch(e){}
    }
  }

   
  // v77：原来每帧 draw 都调用 getBoundingClientRect()，会强制浏览器同步布局
  // （layout thrashing）——高刷拖动时尤其明显。改为缓存尺寸：由 ResizeObserver
  // 在尺寸真正变化时更新，draw 里只读取缓存值，避免每帧触发布局。
  Renderer.prototype._measure=function(){
    var c=this.canvas,r=c.getBoundingClientRect();
    var w=r.width||c.clientWidth||1,h=r.height||c.clientHeight||1;
    this._mCache={w:w,h:h,left:r.left,top:r.top,aspect:w/Math.max(1,h)};
  };
  Renderer.prototype._metrics=function(){
    if(!this._mCache)this._measure();
    return this._mCache;
  };
  Renderer.prototype._whiteRect=function(){
    var G=global.MCGEO;
    if(G&&G.white)return G.white;
    return [0.5,0.5,0.5,0.5];
  };

  Renderer.prototype.loadTexture=function(url,onDone,onErr){
    var self=this,gl=this.gl;
    function whiteFallback(reason){
      var t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      self.tex=t;self.texReady=true;self.noTexture=true;self.draw();
      if(onErr)onErr(new Error(reason));
    }
    if(!url){whiteFallback('未提供贴图');return;}
    var img=new Image();
    img.onload=function(){
      try{
        var t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        self.tex=t;self.texReady=true;self.noTexture=false;self.draw();
        if(onDone)onDone();
      }catch(e){whiteFallback(e.message);}
    };
    img.onerror=function(){whiteFallback('贴图加载失败');};
    img.src=url;
  };

   
  

  Renderer.prototype._prepare=function(model,from){
    var G=global.MCGEO,B=global.Blocks,W=this._whiteRect(),n=model.palette.length;
    var LB=global.LITE_BLOCKS,TILES=LB&&LB.tiles,TR=LB&&LB.trans;
     
    

    var AIR=/^(air|cave_air|void_air|barrier|light|structure_void|moving_piston)$/;
    var inc=(from|0)>0&&this.geoms&&this.geoms.length>=n;
    var geoms,full,tints,BLEND,SEE,fH,fK,fL;
    if(inc){
      geoms=this.geoms;full=this.full;tints=this.tints;BLEND=this.blend;
      SEE=this.seeThrough;fH=this.fluidH;fK=this.fluidKind;fL=this.fluidLevel;
    }else{
      geoms=new Array(n);full=new Uint8Array(n);tints=new Array(n);
      BLEND=new Uint8Array(n);
    }
    


    if(!inc){SEE=new Uint8Array(n);
      fH=new Float32Array(n);fK=new Uint8Array(n);fL=new Uint8Array(n);}
    var fb=[0,0,0,16,16,16];
    for(var q=0;q<6;q++)fb.push([W[0],W[1],W[2],W[3],q,0]);
    

    function texUV(bn){
      if(!TILES)return null;
      var c=[bn+'_side',bn,bn+'_top',bn+'_bottom'];
      

      var stem=bn.replace(/_(stairs|slab|wall|fence|fence_gate|pressure_plate|button|door|trapdoor|pane|bars)$/,'');
      if(stem!==bn)c.push(stem+'_side',stem+'_top',stem,stem+'_bottom');
      for(var i=0;i<c.length;i++)if(TILES[c[i]])
        return {u:TILES[c[i]],a:(TR&&TR[c[i]])?1:0};
      return null;
    }
    function texBox(t){
      var e=[0,0,0,16,16,16];
      for(var k=0;k<6;k++)e.push([t.u[0],t.u[1],t.u[2],t.u[3],k,t.a]);
      return e;
    }
    var p0=inc?(from|0):0;
    for(var p=p0;p<n;p++){
      var s=String(model.palette[p]||''),base=s,br=s.indexOf('[');
      if(br>=0)base=s.substring(0,br);
      var bare=base;
      if(bare.indexOf(':')>=0)bare=bare.split(':').pop();
      if(bare.indexOf('/')>=0)bare=bare.split('/').pop();
      BLEND[p]=isBlend(bare)?1:0;
      SEE[p]=/(^|_)leaves$/.test(bare)?1:0;
      var props=model.props?model.props[p]:null;
      


      var plus=s.indexOf('+');
      if(plus>=0){
        var hostFull=s.substring(0,plus),deco=s.substring(plus+1);
        var bd=deco;if(bd.indexOf(':')>=0)bd=bd.split(':').pop();
        var bh=hostFull;if(bh.indexOf(':')>=0)bh=bh.split(':').pop();
        if(bh.indexOf('/')>=0)bh=bh.split('/').pop();
        var hostEls=[];
        if(!AIR.test(bh)){
          var hg=G?G.resolve(hostFull,props):null;
          if(hg&&hg.elements&&hg.elements.length)hostEls=hg.elements;
          else{var ht=texUV(bh);hostEls=ht?[texBox(ht)]:[fb];}
        }
        var dg=ATTACH_BLK.test(bd)?attachGeom(bd,props,TILES):null;
        geoms[p]=hostEls.concat(dg||[]);
        full[p]=0;BLEND[p]=0;SEE[p]=0;tints[p]=[1,1,1];
        continue;
      }
       
      if(ATTACH_BLK.test(bare)){
        var ag=attachGeom(bare,props,TILES);
        if(ag){geoms[p]=ag;full[p]=0;BLEND[p]=0;SEE[p]=1;tints[p]=[1,1,1];continue;}
      }
      var g=G?G.resolve(base,props):null;
      if(g&&g.elements&&g.elements.length){
        geoms[p]=g.elements;full[p]=g.full?1:0;
        if(g.fluid){
          fH[p]=g.fluid.h;fK[p]=g.fluid.kind;fL[p]=g.fluid.level;
           
          var t=g.fluid.level/15;
          if(g.fluid.kind===1)tints[p]=[0.80+0.20*t,0.90+0.10*t,1.0];
          else tints[p]=[1.0,0.72+0.22*t,0.42+0.20*t];
        }else if(bare==='redstone_wire'){
          


          var pw=parseInt((props&&props.power!==undefined)?props.power:0,10);
          if(!(pw>=0))pw=0;if(pw>15)pw=15;
          var f=pw/15,rr=f*0.6+0.4;if(pw===0)rr=0.3;
          var gg=Math.max(0,Math.min(1,f*f*0.7-0.5));
          var bb=Math.max(0,Math.min(1,f*f*0.6-0.7));
          tints[p]=[rr,gg,bb];
           
          geoms[p]=dustGeom(props,pw,TILES);
          full[p]=0;
        }else tints[p]=[1,1,1];
      }else{
        var bn=base;if(bn.indexOf(':')>=0)bn=bn.split(':').pop();
        if(bn.indexOf('/')>=0)bn=bn.split('/').pop();
        if(AIR.test(bn)){geoms[p]=null;full[p]=0;tints[p]=[1,1,1];continue;}
        var t=texUV(bn);
        if(t){geoms[p]=[texBox(t)];full[p]=1;tints[p]=[1,1,1];}
        else{
           
          geoms[p]=[fb];full[p]=1;
          var rgb=(B&&B.colorOf)?B.colorOf(bn):[170,170,170];
          tints[p]=[rgb[0]/255,rgb[1]/255,rgb[2]/255];
        }
      }
    }
    this.geoms=geoms;this.full=full;this.tints=tints;this.blend=BLEND;
    this.seeThrough=SEE;
    this.fluidH=fH;this.fluidKind=fK;this.fluidLevel=fL;
  };

   
  function atBoundary(e,dir){
    switch(dir){
      case 0:return e[3]>=15.99; case 1:return e[0]<=0.01;
      case 2:return e[4]>=15.99; case 3:return e[1]<=0.01;
      case 4:return e[5]>=15.99; case 5:return e[2]<=0.01;
    }
    return false;
  }

   
  Renderer.prototype.setVisibleFilter=function(f){this.visFilter=f||null;};
  Renderer.prototype._visible=function(x,y,z,key){
    var f=this.visFilter;
    if(!f||f.mode==='all')return true;
    if(f.mode==='hidden')return !(f.keys&&f.keys.has(key));
    if(f.mode==='only')return !!(f.keys&&f.keys.has(key));
    if(f.mode==='layer')return y===f.layer;
    if(f.mode==='toLayer')return y<=f.layer;
    return true;
  };

  Renderer.prototype._has=function(m,x,y,z){
    var s=m.size;
    if(x<0||y<0||z<0||x>=s[0]||y>=s[1]||z>=s[2])return -1;
    



    var V=this._vox;
    if(V)return V[(y*s[2]+z)*s[0]+x]-1;
    var v=m.voxels.get((y*s[2]+z)*s[0]+x);
    return v===undefined?-1:v;
  };
  


  


  var AO_SCRATCH=new Float32Array(4);
  Renderer.prototype._aoQuad=function(m,x,y,z,dir,fi){
    var self=this,full=this.full,SEE=this.seeThrough,BL=this.blend,n=NB[dir];
    var ui,vi;
    if(dir<2){ui=1;vi=2;}           
    else if(dir<4){ui=0;vi=2;}      
    else{ui=0;vi=1;}                
    var F=FD[fi].v,out=AO_SCRATCH,nx=n[0],ny=n[1],nz=n[2];
    function solid(ax,ay,az){
      var p=self._has(m,x+ax,y+ay,z+az);
      return p>=0&&full[p]===1&&!(BL&&BL[p])&&!(SEE&&SEE[p]);
    }
    for(var i=0;i<4;i++){
      var c=F[i],su=c[ui]?1:-1,sv=c[vi]?1:-1;
      var u0=ui===0?su:0,u1=ui===1?su:0,u2=ui===2?su:0;
      var v0=vi===0?sv:0,v1=vi===1?sv:0,v2=vi===2?sv:0;
      var a=solid(nx+u0,ny+u1,nz+u2)?1:0;
      var bb=solid(nx+v0,ny+v1,nz+v2)?1:0;
      var cc=solid(nx+u0+v0,ny+u1+v1,nz+u2+v2)?1:0;
      var occ=(a&&bb)?3:(a+bb+cc);
      out[i]=1-occ*0.125;                  
    }
    return out;
  };
  

  var SHADE=[0.78,0.78,1.0,0.58,0.88,0.88];
  Renderer.prototype._emitFace=function(B,el,fi,fd,x,y,z,tint,cx,cy,cz){
    var F=FD[fi],u0=fd[0],v0=fd[1],u1=fd[2],v1=fd[3];
    var sh=this.shadowEnabled?SHADE[this._curDir]:1;
    



    var X=el[12],Q=X&&X.q?X.q[fi]:null,UVF=(X&&X.of)?FD[X.of[fi]]:F;
    

    var off=this._curLayerOff;
    for(var t=0;t<6;t++){
      var vi=TRI[t],c=F.v[vi],tc=UVF.t[vi],ao=this._curAO,ak=ao?ao[vi]:1;
       
      var sg=this._curBlend?-1:1;
      

      var ms=this._curModel?-1:1;
      var px,py,pz;
      if(Q){px=Q[vi][0]/16;py=Q[vi][1]/16;pz=Q[vi][2]/16;}
      else{px=(el[0]+c[0]*(el[3]-el[0]))/16;
           py=(this._curFH&&c[1]>=1)?this._curFH[(c[0]<<1)|c[2]]:(el[1]+c[1]*(el[4]-el[1]))/16;
           pz=(el[2]+c[2]*(el[5]-el[2]))/16;}
      B.v(x+px-cx, y+off+py-cy, z+pz-cz,
          tint[0]*ak*sg*sh,tint[1]*ak*sh,tint[2]*ak*sh*ms,
          tc[0]?u1:u0, tc[1]?v1:v0);
    }
  };
  Renderer.prototype._emitVoxel=function(OB,AB,x,y,z,pid,cx,cy,cz){
    if(pid<0||pid===undefined)return;
    var m=this.model,key=(y*m.size[2]+z)*m.size[0]+x;
    if(!this._visible(x,y,z,key))return;
    var els=this.geoms[pid],tint=this.tints[pid];
    if(!els)return;
    this._curBlend=(this.blend&&this.blend[pid])?1:0;
    



    this._curModel=(this.full&&this.full[pid])?0:1;
     
    this._curLayerOff=this.layerGap>0?y*this.layerGap:0;
    var nb,full=this.full,SEE=this.seeThrough,fK=this.fluidKind,fH=this.fluidH,myK=fK[pid];
    this._curFH=null;
    if(myK){
      var fh=[0,0,0,0],self=this;
      function hAt(ax,ay,az){
        var ap=self._has(m,ax,ay,az);
        if(ap<0||fK[ap]!==myK)return 0;
        var up=self._has(m,ax,ay+1,az);
        if(up>=0&&fK[up]===myK)return 16;
        return fH[ap];
      }
      for(var cc=0;cc<4;cc++){
        var ex=(cc&2)?1:0,ez=(cc&1)?1:0,best=0;
        for(var ox=0;ox<2;ox++)for(var oz=0;oz<2;oz++){
          var hh=hAt(x+ex-1+ox,y,z+ez-1+oz);
          if(hh>best)best=hh;
        }
        fh[cc]=best/16;
      }
      this._curFH=fh;
    }
    for(var ei=0;ei<els.length;ei++){
      var el=els[ei];
       
      var eTint=(el[12]&&el[12].digit)?WHITE_TINT:tint;
      for(var f=0;f<6;f++){
        var fd=el[6+f];
        if(!fd)continue;
        





        var dir=f,cull=fd[4];
        

        if(myK){
          var np=self._has(m,x+NB[f][0],y+NB[f][1],z+NB[f][2]);
          if(np>=0&&fK[np]===myK)continue;
        }
        var layerSkip=(this.layerGap>0&&(dir===2||dir===3));
        if(!layerSkip&&cull>=0&&atBoundary(el,cull)){
          nb=this._has(m,x+NB[cull][0],y+NB[cull][1],z+NB[cull][2]);
          if(nb>=0){
            






            var nbSee=SEE?SEE[nb]:0;
            if(full[nb]&&!nbSee){
              var nbBlend=(this.blend&&this.blend[nb])?1:0;
              if(!nbBlend||this._curBlend)continue;
            }
             
            if(nbSee&&SEE&&SEE[pid]&&nb===pid)continue;
             
            if(myK&&fK[nb]===myK&&(dir===0||dir===1||dir===4||dir===5)&&fH[nb]>=fH[pid])continue;
            if(nb===pid&&fd[5])continue;
          }
        }
        var bl=this._curBlend;
         
        this._curDir=dir;    
        this._curAO=(this.aoEnabled&&!fd[5]&&!bl&&atBoundary(el,f))?
          this._aoQuad(m,x,y,z,dir,f):null;
        this._emitFace((fd[5]||bl)?AB:OB,el,f,fd,x,y,z,eTint,cx,cy,cz);
      }
    }
  };


  

















  var CHUNK = 16;
  var CHUNK_MIN_BLOCKS = 100000;    

   
  Renderer.prototype._chunkAt = function(x, y, z) {
    var d = this.chDims;
    return (((y / CHUNK) | 0) * d[0] + ((x / CHUNK) | 0)) * d[2] + ((z / CHUNK) | 0);
  };

  Renderer.prototype._initChunks = function() {
    var m = this.model;
    if (!m) return;
    var sx = m.size[0], sy = m.size[1], sz = m.size[2];
    var nX = Math.ceil(sx / CHUNK), nY = Math.ceil(sy / CHUNK), nZ = Math.ceil(sz / CHUNK);
    this.chDims = [nX, nY, nZ];
    var n = nX * nY * nZ, list = new Array(n), i = 0;
    for (var cy = 0; cy < nY; cy++) for (var cx = 0; cx < nX; cx++) for (var cz = 0; cz < nZ; cz++) {
      list[i] = {
        i: i, cx: cx, cy: cy, cz: cz,
        ox: cx * CHUNK, oy: cy * CHUNK, oz: cz * CHUNK,
        nO: 0, nA: 0, bufO: null, bufA: null,
        dirty: true, empty: false, dist: 0,
        mvp: new Float32Array(16)
      };
      i++;
    }
    this.chunks = list;
    this.chCount = n;
    

    var cells = sx * sy * sz;
    this._vox = null;
    if (cells > 0 && cells <= 1e8) {
      var V = new Uint32Array(cells);
      m.voxels.forEach(function (pid, k) { if (pid >= 0) V[k] = pid + 1; });
      this._vox = V;
    }
    this.chPending = n;
    this.chunked = true;
    this._chunkRaf = 0;
    this.chunkDirty = 0;
    

    this.layerGap = 0;
    this.layerEnd = null; this.layerAEnd = null;
  };

   
  Renderer.prototype._buildChunk = function(ch) {
    var m = this.model, gl = this.gl;
    var sx = m.size[0], sy = m.size[1], sz = m.size[2], vox = m.voxels;
    var OB = new Buf(6144), AB = new Buf(512);
    var ox = ch.ox, oy = ch.oy, oz = ch.oz;
    var x1 = Math.min(ox + CHUNK, sx), y1 = Math.min(oy + CHUNK, sy), z1 = Math.min(oz + CHUNK, sz);
    var V = this._vox;
    for (var y = oy; y < y1; y++) {
      for (var z = oz; z < z1; z++) {
        var row = (y * sz + z) * sx;
        for (var x = ox; x < x1; x++) {
          var pv;
          if (V) {
            pv = V[row + x];
            if (!pv) continue;
          } else {
            pv = vox.get(row + x);
            if (pv === undefined || pv < 0) continue;
            pv += 1;
          }
          this._emitVoxel(OB, AB, x, y, z, pv - 1, ox, oy, oz);
        }
      }
    }
    this._uploadChunk(ch, 'O', OB);
    this._uploadChunk(ch, 'A', AB);
    ch.dirty = false;
    ch.empty = (!ch.nO && !ch.nA);
  };

  Renderer.prototype._uploadChunk = function(ch, which, B) {
    var gl = this.gl;
    var isO = (which === 'O'), nk = isO ? 'nO' : 'nA', bk = isO ? 'bufO' : 'bufA';
    var cnt = B.count();
    ch[nk] = cnt;
    if (!cnt) return;
    var buf = ch[bk];
    if (!buf) { buf = ch[bk] = gl.createBuffer(); }
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, B.view(), gl.STATIC_DRAW);
  };

  



  Renderer.prototype._invalidate = function(x, y, z) {
    if (!this.chunked) return;
    var d = this.chDims, nx = d[0], ny = d[1], nz = d[2];
    var bx = (x / CHUNK) | 0, by = (y / CHUNK) | 0, bz = (z / CHUNK) | 0;
    var lx = x - bx * CHUNK, ly = y - by * CHUNK, lz = z - bz * CHUNK;
    var self = this;
    function mark(ax, ay, az) {
      if (ax < 0 || ay < 0 || az < 0 || ax >= nx || ay >= ny || az >= nz) return;
      var ch = self.chunks[(ay * nx + ax) * nz + az];
      if (ch && !ch.dirty) { ch.dirty = true; ch.empty = false; self.chPending++; }
    }
    mark(bx, by, bz);
    if (lx === 0) mark(bx - 1, by, bz);
    if (lx === CHUNK - 1) mark(bx + 1, by, bz);
    if (ly === 0) mark(bx, by - 1, bz);
    if (ly === CHUNK - 1) mark(bx, by + 1, bz);
    if (lz === 0) mark(bx, by, bz - 1);
    if (lz === CHUNK - 1) mark(bx, by, bz + 1);
  };

   
  Renderer.prototype._invalidateAll = function() {
    if (!this.chunked) return;
    for (var i = 0; i < this.chCount; i++) {
      var ch = this.chunks[i];
      if (!ch.dirty) { ch.dirty = true; this.chPending++; }
      ch.empty = false;
    }
  };

   
  Renderer.prototype._frustum = function(m, out) {
    function pl(a, b, c, d, i) {
      var l = Math.sqrt(a * a + b * b + c * c) || 1;
      out[i * 4] = a / l; out[i * 4 + 1] = b / l; out[i * 4 + 2] = c / l; out[i * 4 + 3] = d / l;
    }
    pl(m[3] + m[0], m[7] + m[4], m[11] + m[8],  m[15] + m[12], 0);   
    pl(m[3] - m[0], m[7] - m[4], m[11] - m[8],  m[15] - m[12], 1);   
    pl(m[3] + m[1], m[7] + m[5], m[11] + m[9],  m[15] + m[13], 2);   
    pl(m[3] - m[1], m[7] - m[5], m[11] - m[9],  m[15] - m[13], 3);   
    pl(m[3] + m[2], m[7] + m[6], m[11] + m[10], m[15] + m[14], 4);   
    pl(m[3] - m[2], m[7] - m[6], m[11] - m[10], m[15] - m[14], 5);   
  };

   
  Renderer.prototype._chunkCull = function(ch, fr, cx, cy, cz) {
    var m = this.model, s = m.size;
    var x0 = ch.ox - cx, y0 = ch.oy - cy, z0 = ch.oz - cz;
    var x1 = Math.min(ch.ox + CHUNK, s[0]) - cx;
    var y1 = Math.min(ch.oy + CHUNK, s[1]) - cy;
    var z1 = Math.min(ch.oz + CHUNK, s[2]) - cz;
    for (var i = 0; i < 6; i++) {
      var a = fr[i * 4], b = fr[i * 4 + 1], c = fr[i * 4 + 2], d = fr[i * 4 + 3];
      var px = a > 0 ? x1 : x0, py = b > 0 ? y1 : y0, pz = c > 0 ? z1 : z0;
      if (a * px + b * py + c * pz + d < 0) return false;
    }
    return true;
  };

   
  Renderer.prototype._chunkMVP = function(out, m, tx, ty, tz) {
    out[0] = m[0]; out[1] = m[1]; out[2] = m[2]; out[3] = m[3];
    out[4] = m[4]; out[5] = m[5]; out[6] = m[6]; out[7] = m[7];
    out[8] = m[8]; out[9] = m[9]; out[10] = m[10]; out[11] = m[11];
    out[12] = m[0] * tx + m[4] * ty + m[8] * tz + m[12];
    out[13] = m[1] * tx + m[5] * ty + m[9] * tz + m[13];
    out[14] = m[2] * tx + m[6] * ty + m[10] * tz + m[14];
    out[15] = m[3] * tx + m[7] * ty + m[11] * tz + m[15];
  };

    // v84：构建顺序按"相机距离"升序，而不是分块索引序（索引序=低层优先）。
    // 旧 bug：加载阶段只建了当时视角可见的分块（大投影 2860 块只建 ~760），
    // 进入创造模式/自由视角后，视锥内的脏块仍按索引序（y 从低到高）构建，
    // 用户飞到高处时看到的顶部区域永远排在最后 → 顶部一大片长期呈空气。
    // v85：加载阶段把全部分块建完才放行（进度条=真实全量进度），加载完成
    // 进创造模式任何位置/高度都是完整的；视锥内按距离优先，先呈现眼前的。
    Renderer.prototype._byDist = function (a, b) { return a.dist - b.dist; };
    Renderer.prototype._drawChunkedScene = function(mvp) {
    var gl = this.gl, self = this, m = this.model;
    var sx = m.size[0], sy = m.size[1], sz = m.size[2];
    var cx = sx / 2, cy = sy / 2, cz = sz / 2;
    var fr = this._fr || (this._fr = new Float32Array(24));
    this._frustum(mvp, fr);
    var eye = this._eye || (this._eye = [0, 0, 0]);
    var cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    eye[0] = this.target[0] + this.dist * cp * Math.sin(this.yaw);
    eye[1] = this.target[1] + this.dist * sp;
    eye[2] = this.target[2] + this.dist * cp * Math.cos(this.yaw);

    var list = this._visList || (this._visList = []);
    list.length = 0;
    var dv = this._dvList || (this._dvList = []); dv.length = 0;
    var off = this._offList || (this._offList = []); off.length = 0;
    // v81：加载构建阶段用更大预算尽快把可见块建完（此时屏幕已锁、用户不操作）。
    // v84：交互期若仍有大量未建块（大投影刚进创造模式），放宽预算加速填充。
    // v85：加载期预算提到 90ms——锁屏期间帧率无所谓，尽快把全部块建完。
    var t0 = performance.now();
    var budget = this._loadMode ? 90 : (this.chPending > this.chCount * 0.25 ? 30 : 13);
    var culled = 0, built = 0, vO = 0, vA = 0, dirtyVis = 0;
    var visTotal = 0, visBuilt = 0;
    for (var i = 0; i < this.chCount; i++) {
      var ch = this.chunks[i];
      var pass = this._chunkCull(ch, fr, cx, cy, cz);
      if (!pass) { culled++; }
      if (this._loadMode && pass) { visTotal++; if (!ch.dirty) visBuilt++; }
      if (ch.empty && !ch.dirty) continue;
      var mx = ch.ox + CHUNK * 0.5 - cx, my = ch.oy + CHUNK * 0.5 - cy, mz = ch.oz + CHUNK * 0.5 - cz;
      var ddx = mx - eye[0], ddy = my - eye[1], ddz = mz - eye[2];
      ch.dist = ddx * ddx + ddy * ddy + ddz * ddz;
      if (ch.dirty) {
        // v78：拖动/缩放时冻结分块几何重建，只旋转已上传的 buffer，保证跟手且不闪。
        // v81：加载阶段不冻结——加载期屏幕已锁，必须全速建完可见块，否则残缺。
        if (this._dragging && !this._loadMode && (ch.bufO || ch.bufA)) {
          if (pass) dirtyVis++;
        } else {
          // v84：先收集后排序构建（视锥内优先、距离优先）。
          if (pass) dv.push(ch); else off.push(ch);
          continue;
        }
      }
      if (!ch.nO && !ch.nA) continue;
      if (pass) { list.push(ch); vO += ch.nO; vA += ch.nA; }
    }
    // v84：按距离升序构建。视锥内优先，之后用剩余预算补建视锥外近处块。
    if (dv.length > 1) dv.sort(this._byDist);
    if (off.length > 1) off.sort(this._byDist);
    var a2, builtVis = 0;
    // v90：加载期构建由 _startLoadBuild（setTimeout 全量构建器）负责，这里不再抢着建，
    // 否则与独立构建器重复。本函数加载期只负责把已建好的块画出来。
    if (!this._loadMode) {
      for (a2 = 0; a2 < dv.length; a2++) {
        if (performance.now() - t0 > budget) break;
        this._buildChunk(dv[a2]); built++; builtVis++;
        if (this.chPending > 0) this.chPending--;
      }
      dirtyVis = dv.length - builtVis;
      // 交互阶段用剩余预算补建视锥外的块，让转身/飞行时不再遇到空洞。
      for (a2 = 0; a2 < off.length; a2++) {
        if (performance.now() - t0 > budget) break;
        this._buildChunk(off[a2]); built++;
        if (this.chPending > 0) this.chPending--;
      }
    }
    // 本帧建好的视锥内块加入绘制列表。
    for (a2 = 0; a2 < builtVis; a2++) {
      var c0 = dv[a2];
      if (!c0.nO && !c0.nA) continue;
      list.push(c0); vO += c0.nO; vA += c0.nA;
    }

    this.chunkDrawn = list.length; this.chunkCulled = culled;
    this.totalVerts = vO; this.alphaVerts = vA;

    var glT = gl.TRIANGLES, loc = this.loc;
     
    gl.uniform1f(loc.uPass, 0);
    list.sort(function (a, b) { return a.dist - b.dist; });
    for (var a = 0; a < list.length; a++) {
      var c1 = list[a];
      if (!c1.nO && !c1.nA) continue;
      this._chunkMVP(c1.mvp, mvp, c1.ox - cx, c1.oy - cy, c1.oz - cz);
      gl.uniformMatrix4fv(loc.uMVP, false, c1.mvp);
      // v81：不透明通道同时绘制 alpha buffer。树叶等 cutout 方块（blend=0 但 fd[5]=1）
      // 的面全部进了 AB，此前只在混合通道绘制，而混合通道 shader 会把 bl<0.5 全部
      // discard → 树叶"能选中却看不见"。与非分块路径（opaque pass 同时画 abuf）对齐；
      // 真正的 blend 方块（tint.r<0）在 opaque 通道由 shader 自动 discard，不受影响。
      if (c1.nO) this._drawBatch(c1.bufO, c1.nO, glT, 0);
      if (c1.nA) this._drawBatch(c1.bufA, c1.nA, glT, 0);
    }
     
    gl.uniform1f(loc.uPass, 1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    for (var b = list.length - 1; b >= 0; b--) {
      var c2 = list[b];
      if (!c2.nA) continue;
      this._chunkMVP(c2.mvp, mvp, c2.ox - cx, c2.oy - cy, c2.oz - cz);
      gl.uniformMatrix4fv(loc.uMVP, false, c2.mvp);
      this._drawBatch(c2.bufA, c2.nA, glT, 0);
    }
    gl.depthMask(true); gl.disable(gl.BLEND);
    gl.uniform1f(loc.uPass, 0);
     
    gl.uniformMatrix4fv(loc.uMVP, false, mvp);

    


    this.chunkDirty = dirtyVis;

    // v85：加载构建阶段——进度条改为真实全量进度（已建块 / 总块数），
    // 全部分块建完（chPending===0）才 onDone。旧版只等"当前视角可见"块建完
    // 就放行，用户进创造模式飞到没建过的区域（尤其顶部）就是一大片空气。
    // 现在加载完成 = 模型 100% 就绪，任何位置/高度都完整。
    if (this._loadMode) {
      var pct = this.chCount ? Math.round((this.chCount - this.chPending) / this.chCount * 100) : 100;
      if (pct > (this._loadReportEvery || 0) || this.chPending === 0) {
        if (this._loadOnProgress && pct < 100) this._loadOnProgress(pct);
        this._loadReportEvery = pct;
      }
      if (this.chPending === 0) {
        this._loadMode = false;
        var done = this._loadOnDone, prog = this._loadOnProgress;
        this._loadOnDone = null; this._loadOnProgress = null;
        if (prog) prog(100);
        if (done) done({verts:this.totalVerts+this.alphaVerts, opaque:this.totalVerts,
                        alpha:this.alphaVerts, faces:0, chunks:this.chCount});
      }
    }

    // v84：只要还有未建块就持续排帧补建（视锥内建完后继续把视锥外的块
    // 按距离补完，用户转身/飞行/进入创造模式时不再遇到"一大片空气"）。
    // 补建完全部块后 pending=0，循环自然停止，不常驻耗电。
    // v90：加载期由 _startLoadBuild 的 setTimeout 构建器驱动，不要再排 rAF 补建帧
    // （rAF 在手机上被节流，正是顶部迟迟不出现的元凶）。
    if (this.chPending > 0 && !this._loadMode && !this._chunkRaf && !this._dragging) {
      var self2 = this;
      this._chunkRaf = requestAnimationFrame(function () {
        self2._chunkRaf = 0;
        if (self2.chunked && self2.model) self2.draw();
      });
    }
  };

   
  Renderer.prototype.setModel=function(model,onProgress,onDone,opts){
    var self=this,token=++this._buildToken,gl=this.gl;
    // v90：取消上一轮可能仍在运行的加载构建器，避免新旧投影交叉构建。
    if(this._loadBuildTimer){clearTimeout(this._loadBuildTimer);this._loadBuildTimer=0;}
    var keepView=!!(opts&&opts.keepView);
    this.model=model;this._prepare(model);this._prepared=model.palette.length;
    this.selected=null;this.selCount=0;this.selGlowCount=0;
    this.overrides=new Map();this.skipO=null;this.skipA=null;
    this.ovCount=0;this.ovACount=0;
    var sx=model.size[0],sy=model.size[1],sz=model.size[2],vox=model.voxels;

    


    this.chunked=false;this.chunks=null;this.chCount=0;this.chPending=0;this._vox=null;
    var solidN=(vox&&typeof vox.size==='number')?vox.size:0;
    var wantChunk=(opts&&opts.chunked===true)||this.forceChunk===true||solidN>=CHUNK_MIN_BLOCKS;
    if(wantChunk){
      this.aoBlocks=solidN;
      this._initChunks();
      this._buildGrid(sx,sy,sz);this._buildBox(sx,sy,sz);this._buildBase(sx,sy,sz);
      this.building=false;this.singleLayer=false;this.sliceMode=0;this.sliceY=-1;
      this.curLayer=sy-1;this.maxLayer=sy-1;
      if(!keepView){
        var sp0=Math.max(sx,sy,sz);
        this.dist=sp0*1.18+6;this.target=[0,this.lift,0];this.yaw=0.72;this.pitch=0.5;
      }
      // v90：加载期改为独立的全量构建器（setTimeout 驱动，不依赖 rAF）。
      // 旧逻辑在 _drawChunkedScene 内每帧只建 90ms 的量，靠 requestAnimationFrame 推进；
      // 手机/后台/软件渲染下 rAF 被节流到秒级 → 几千块要几十分钟，且按视锥距离排序
      // 让顶部块永远排在最后 → 用户进去看到"顶部一大片空气"（珍珠炮问题真正根因）。
      // 新构建器：一批批建完全部 dirty 块（含视锥外/顶部），每批让出事件循环以刷新
      // 进度条与画面，全量完成才 onDone；单块实测 ~1ms，整包 ~3s，与 rAF 节流无关。
      this._loadMode=true;
      this._loadOnDone=onDone||null;
      this._loadOnProgress=onProgress||null;
      this._loadReportEvery=0;
      this.draw();
      this._startLoadBuild();
      return;
    }
    

    var solid=(vox&&typeof vox.size==='number')?vox.size:0;
    this.aoBlocks=solid;
    var cx=sx/2,cy=sy/2,cz=sz/2;
    this.centerY=cy;

    var CH=16,byY=new Array(sy),y,i;
    for(y=0;y<sy;y++)byY[y]=[];
    var entries=[],entryIndex=new Map();
    vox.forEach(function(pid,key){
      var x=key%sx,t=Math.floor(key/sx),z=t%sz,yy=Math.floor(t/sz);
      entryIndex.set(key,entries.length);
      entries.push([x,yy,z,pid,entries.length]);
    });
    for(i=0;i<entries.length;i++)byY[entries[i][1]].push(entries[i]);
    this.entries=entries;this.entryIndex=entryIndex;
    this.voxRangeO=new Uint32Array(entries.length*2);
    this.voxRangeA=new Uint32Array(entries.length*2);
    var chunks=[];
    for(y=0;y<sy;y++){
      var map=new Map(),arr=byY[y];
      for(i=0;i<arr.length;i++){
        var c=arr[i],ck=Math.floor(c[2]/CH)*4096+Math.floor(c[0]/CH);
        if(!map.has(ck))map.set(ck,[]);
        map.get(ck).push(c);
      }
      var ks=Array.from(map.keys()).sort(function(a,b){return a-b;});
      for(var j=0;j<ks.length;j++)chunks.push({y:y,list:map.get(ks[j])});
      chunks.push({y:y,list:null,end:true});
    }
    this._buildGrid(sx,sy,sz);this._buildBox(sx,sy,sz);this._buildBase(sx,sy,sz);

    




    var estV=Math.min(Math.max(entries.length*8,1<<16),1600000);
    var estA=Math.max(1<<14,Math.ceil(estV*0.30));
    var OB=new Buf(estV*FLOATS),AB=new Buf(estA*FLOATS);
    var newO=gl.createBuffer(),newA=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,newO);
    gl.bufferData(gl.ARRAY_BUFFER,estV*FLOATS*4,gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,newA);
    gl.bufferData(gl.ARRAY_BUFFER,estA*FLOATS*4,gl.DYNAMIC_DRAW);
    var layerO=new Array(sy),layerA=new Array(sy);
    var ci=0,BUDGET_MS=16,sentO=0,sentA=0,frames=0;
    var caps={o:estV,a:estA};
    this._dstO=newO;this._dstA=newA;

    function ensure(bufObj,B,key){
      var need=B.count();
      if(need<=caps[key])return false;
      var cap=Math.max(need,Math.ceil(caps[key]*1.8));
      gl.bindBuffer(gl.ARRAY_BUFFER,bufObj);
      gl.bufferData(gl.ARRAY_BUFFER,cap*FLOATS*4,gl.DYNAMIC_DRAW);
      if(B.n>0)gl.bufferSubData(gl.ARRAY_BUFFER,0,B.view());
      caps[key]=cap;return true;
    }
    function upload(){
      if(ensure(newO,OB,'o'))sentO=OB.count();
      if(ensure(newA,AB,'a'))sentA=AB.count();
      if(OB.count()>sentO){
        gl.bindBuffer(gl.ARRAY_BUFFER,newO);
        gl.bufferSubData(gl.ARRAY_BUFFER,sentO*FLOATS*4,OB.view().subarray(sentO*FLOATS,OB.n));
        sentO=OB.count();
      }
      if(AB.count()>sentA){
        gl.bindBuffer(gl.ARRAY_BUFFER,newA);
        gl.bufferSubData(gl.ARRAY_BUFFER,sentA*FLOATS*4,AB.view().subarray(sentA*FLOATS,AB.n));
        sentA=AB.count();
      }
    }
    function step(){
      if(token!==self._buildToken)return;
      var t0=performance.now();
      while(ci<chunks.length){
        var ch=chunks[ci];
        if(ch.end){layerO[ch.y]=OB.count();layerA[ch.y]=AB.count();ci++;continue;}
        var list=ch.list;
        for(var k=0;k<list.length;k++){
          var e2=list[k],x=e2[0],yy=e2[1],z=e2[2],pid=e2[3],idx=e2[4];
          var o0=OB.count(),a0=AB.count();
          self._emitVoxel(OB,AB,x,yy,z,pid,cx,cy,cz);
          self.voxRangeO[idx*2]=o0;self.voxRangeO[idx*2+1]=OB.count()-o0;
          self.voxRangeA[idx*2]=a0;self.voxRangeA[idx*2+1]=AB.count()-a0;
        }
        ci++;
        if(performance.now()-t0>=BUDGET_MS)break;
      }
      upload();
      frames++;
      if(!keepView){
        self.buf=newO;self.abuf=newA;
        self.builtO=OB.count();self.builtA=AB.count();
        

        if((frames&1)===0||ci>=chunks.length)self.draw();
      }
      if(onProgress)onProgress(Math.min(99,Math.round(ci/chunks.length*100)));
      if(ci<chunks.length){requestAnimationFrame(step);return;}
      finish();
    }
    function finish(){
      if(token!==self._buildToken)return;
      var oldO=self.buf,oldA=self.abuf;
      self.buf=newO;self.abuf=newA;
      if(oldO!==newO)gl.deleteBuffer(oldO);
      if(oldA!==newA)gl.deleteBuffer(oldA);
      self._dstO=null;self._dstA=null;
      self.gpuOCap=caps.o;self.gpuACap=caps.a;
      self.totalVerts=OB.count();self.alphaVerts=AB.count();
      self.builtO=self.totalVerts;self.builtA=self.alphaVerts;
      

      self._mainO=OB.view().slice(0,OB.n);
      self._mainA=AB.view().slice(0,AB.n);
      self._resetEdit();
      self.layerEnd=layerO;self.layerAEnd=layerA;
      self.layerStart=new Array(sy);self.layerAStart=new Array(sy);
      for(var yy=0;yy<sy;yy++){
        self.layerStart[yy]=yy?layerO[yy-1]:0;
        self.layerAStart[yy]=yy?layerA[yy-1]:0;
      }
      self.ovCount=0;self.ovACount=0;
      self.overrides=new Map();self.skipO=null;self.skipA=null;
      self.maxLayer=sy-1;self.curLayer=sy-1;
      self.sliceY=-1;self.sliceVerts=0;self.singleLayer=false;self.sliceMode=0;
      self.building=false;
      if(!keepView){
        var span=Math.max(sx,sy,sz);
        self.dist=span*1.18+6;self.target=[0,self.lift,0];self.yaw=0.72;self.pitch=0.5;
      }
      self.draw();
      if(onDone)onDone({
        verts:self.totalVerts+self.alphaVerts,opaque:self.totalVerts,alpha:self.alphaVerts,
        faces:Math.round((self.totalVerts+self.alphaVerts)/6),chunks:chunks.length
      });
    }
    this.building=true;
    if(!keepView){this.totalVerts=0;this.alphaVerts=0;this.builtO=0;this.builtA=0;}
    if(!chunks.length){finish();return;}
    step();
  };

  Renderer.prototype.rebuild=function(onProgress,onDone){
    if(!this.model)return;
    this.setModel(this.model,onProgress,onDone,{keepView:true});
  };
  // v90：加载期全量分块构建器。以 setTimeout 驱动，每批在 ~40ms 预算内连续建块，
  // 不依赖 requestAnimationFrame（后者在手机/后台/软件渲染下会被节流到秒级）。
  // 构建顺序按 chunk 索引（含全部顶部块），全量完成后撤销 _loadMode 并触发 onDone。
  Renderer.prototype._startLoadBuild=function(){
    var self=this,token=this._buildToken;
    if(this._loadBuildTimer){clearTimeout(this._loadBuildTimer);this._loadBuildTimer=0;}
    function step(){
      self._loadBuildTimer=0;
      if(!self._loadMode||token!==self._buildToken||!self.chunks)return;
      var t0=performance.now(),built=0;
      // 从低索引往高索引扫描，把仍 dirty 的块全部建掉（含视锥外/顶部）。
      for(var i=0;i<self.chCount;i++){
        var ch=self.chunks[i];
        if(!ch.dirty)continue;
        self._buildChunk(ch);
        built++;
        if(self.chPending>0)self.chPending--;
        if(performance.now()-t0>=40)break;      // 每批 ~40ms，让出线程刷新 UI
      }
      var pct=self.chCount?Math.round((self.chCount-self.chPending)/self.chCount*100):100;
      if(pct>(self._loadReportEvery||0)||self.chPending===0){
        if(self._loadOnProgress&&pct<100)self._loadOnProgress(pct);
        self._loadReportEvery=pct;
      }
      // v90：仅在整 10% 里程碑重绘一次——draw 在软件渲染下很重，每批都画会拖垮构建。
      // 正常 GPU 前台 draw 很快，这里只是保护低端设备。
      var stamp=Math.floor(pct/10);
      if(stamp!==self._loadLastStamp){self._loadLastStamp=stamp;try{self.draw();}catch(e){}}
      if(self.chPending>0){
        self._loadBuildTimer=setTimeout(step,0);   // 连续下一批，不等 rAF
      }else{
        self._loadMode=false;
        self._loadBuildTimer=0;
        var done=self._loadOnDone,prog=self._loadOnProgress;
        self._loadOnDone=null;self._loadOnProgress=null;
        if(prog)prog(100);
        if(done)done({verts:self.totalVerts+self.alphaVerts,opaque:self.totalVerts,
                      alpha:self.alphaVerts,faces:0,chunks:self.chCount});
      }
    }
    this._loadBuildTimer=setTimeout(step,0);
  };
  // v80：是否还有未重建完的分块。app 层用它决定何时释放输入锁——
  // 必须等脏块全部建完才解锁，否则用户一旋转就会冻结剩余脏块，重现"替换一半卡住"。
  Renderer.prototype.hasPendingChunkBuild=function(){
    if(!this.chunked||!this.chunks)return false;
    for(var i=0;i<this.chCount;i++){if(this.chunks[i].dirty)return true;}
    return false;
  };
  Renderer.prototype.setLift=function(n){
    this.lift=Math.max(0,Math.min(12,n|0));
    if(this.model)this.target[1]=this.lift;
    this.draw();
  };
  Renderer.prototype.setSliceMode=function(m){this.sliceMode=m|0;this.draw();};
  


  Renderer.prototype.setExplode=function(v,onProgress,onDone){
    var g=Math.max(0,Math.min(4,+v||0));
    this.explode=0;                  
    this.layerGap=g;
    var sy=this.model?this.model.size[1]:1;
    var span=this.model?Math.max.apply(null,this.model.size):1;
    if(g>0){
      if(!this._preLayerView)this._preLayerView={t:this.target.slice(),d:this.dist};
      this.target[1]=this.lift+(sy-1)*g*0.5;
      this.dist=Math.max(this._preLayerView.d,span*1.18+6+(sy-1)*g*0.75);
    }else if(this._preLayerView){
      this.target=this._preLayerView.t.slice();this.dist=this._preLayerView.d;
      this._preLayerView=null;
    }
    if(this.model)this.rebuild(onProgress,onDone);
    else{this.draw();if(onDone)onDone(null);}
  };
  Renderer.prototype.setBackground=function(i){
    this.bgIndex=Math.max(0,Math.min(BGS.length-1,i|0));
    if(this.model)this._buildGrid(this.model.size[0],this.model.size[1],this.model.size[2]);
    if(this.model)this._buildBase(this.model.size[0],this.model.size[1],this.model.size[2]);
    this.dark=(this.bgIndex<=1);
    this.draw();
  };
  Renderer.prototype.setView=function(which){
    if(which==='top'){this.yaw=0;this.pitch=1.44;}
    else if(which==='front'){this.yaw=0;this.pitch=0.02;}
    else if(which==='side'){this.yaw=Math.PI/2;this.pitch=0.02;}
    else if(which==='iso'){this.yaw=0.72;this.pitch=0.5;}
    this.draw();
  };

   
  Renderer.prototype.buildSlice=function(y){
    if(!this.model)return;
    var m=this.model,sx=m.size[0],sy=m.size[1],sz=m.size[2];
    var cx=sx/2,cy=sy/2,cz=sz/2,arr=[];
    for(var i=0;i<this.entries.length;i++){
      var e=this.entries[i];if(e[1]!==y||e[3]<0)continue;
      var x=e[0],z=e[2],key=(y*sz+z)*sx+x;
      if(!this._visible(x,y,z,key))continue;
      var els=this.geoms[e[3]],tint=this.tints[e[3]];
      if(!els)continue;
      for(var ei=0;ei<els.length;ei++){
        var el=els[ei];
        for(var f=0;f<6;f++){
          var fd=el[6+f];if(!fd)continue;
          var F=FD[f],u0=fd[0],v0=fd[1],u1=fd[2],v1=fd[3];
          for(var t=0;t<6;t++){
            var vi=TRI[t],c=F.v[vi],tc=F.t[vi];
            arr.push(x+(el[0]+c[0]*(el[3]-el[0]))/16-cx,
                     y+(el[1]+c[1]*(el[4]-el[1]))/16-cy,
                     z+(el[2]+c[2]*(el[5]-el[2]))/16-cz,
                     tint[0]*((this.blend&&this.blend[e[3]])?-1:1),tint[1],tint[2],
                     tc[0]?u1:u0,tc[1]?v1:v0);
          }
        }
      }
    }
    var gl=this.gl;gl.bindBuffer(gl.ARRAY_BUFFER,this.sliceBuf);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.DYNAMIC_DRAW);
    this.sliceVerts=arr.length/FLOATS;this.sliceY=y;
  };

   
  Renderer.prototype._ray=function(px,py){
    var mt=this._metrics(),W=mt.w,H=mt.h,aspect=mt.aspect;
    var cp=Math.cos(this.pitch),sp=Math.sin(this.pitch);
    var cyw=Math.cos(this.yaw),syw=Math.sin(this.yaw);
    var zx=cp*syw,zy=sp,zz=cp*cyw;
    var xl=Math.hypot(zz,zx)||1;
    var xx=zz/xl,xy=0,xz=-zx/xl;
    var yx=zy*xz-zz*xy,yy=zz*xx-zx*xz,yz=zx*xy-zy*xx;
    var eye=[this.target[0]+this.dist*zx,this.target[1]+this.dist*zy,this.target[2]+this.dist*zz];
    var ndcX=2*px/W-1,ndcY=1-2*py/H,tan=Math.tan(0.72/2);
    var ax=ndcX*tan*aspect,ay=ndcY*tan;
    var d=[-zx+xx*ax+yx*ay, -zy+xy*ax+yy*ay, -zz+xz*ax+yz*ay];
    var dl=Math.hypot(d[0],d[1],d[2])||1;d[0]/=dl;d[1]/=dl;d[2]/=dl;
    return {o:eye,d:d};
  };
   
  function rayBox(o,d,lo,hi){
    var tmin=-Infinity,tmax=Infinity;
    for(var a=0;a<3;a++){
      if(Math.abs(d[a])<1e-9){if(o[a]<lo[a]||o[a]>hi[a])return -1;continue;}
      var t1=(lo[a]-o[a])/d[a],t2=(hi[a]-o[a])/d[a];
      if(t1>t2){var tmp=t1;t1=t2;t2=tmp;}
      if(t1>tmin)tmin=t1;
      if(t2<tmax)tmax=t2;
      if(tmin>tmax)return -1;
    }
    if(tmax<0)return -1;
    return tmin>=0?tmin:0;
  }
  

  function rayBoxN(o,d,lo,hi){
    var tmin=-Infinity,tmax=Infinity,axis=-1;
    for(var a=0;a<3;a++){
      if(Math.abs(d[a])<1e-9){if(o[a]<lo[a]||o[a]>hi[a])return null;continue;}
      var t1=(lo[a]-o[a])/d[a],t2=(hi[a]-o[a])/d[a];
      if(t1>t2){var tmp=t1;t1=t2;t2=tmp;}
      if(t1>tmin){tmin=t1;axis=a;}
      if(t2<tmax)tmax=t2;
      if(tmin>tmax)return null;
    }
    if(tmax<0)return null;
    if(tmin<0||axis<0)return {t:0,n:[0,0,0]};
    var nn=[0,0,0];nn[axis]=d[axis]>0?-1:1;
    return {t:tmin,n:nn};
  }
  


  Renderer.prototype.localToWorld=function(x,y,z){
    var m=this.model;if(!m||!m.size)return [x,y,z];
    var s=m.size;
    return [x-s[0]/2, y-s[1]/2, z-s[2]/2];
  };
  Renderer.prototype.worldToLocal=function(x,y,z){
    var m=this.model;if(!m||!m.size)return [x,y,z];
    var s=m.size;
    return [x+s[0]/2, y+s[1]/2, z+s[2]/2];
  };

  

  Renderer.prototype.pick=function(px,py){
    var r=this._ray(px,py);
    return this.pickRay(r.o,r.d);
  };
  Renderer.prototype.pickRay=function(o,d){
    var m=this.model;if(!m||!m.voxels||!m.voxels.size)return null;
    if(this.layerGap>0)return null;                 
    var sx=m.size[0],sy=m.size[1],sz=m.size[2];
    var cx=sx/2,cy=sy/2,cz=sz/2;
    var org=[o[0]+cx,o[1]-this.lift+cy,o[2]+cz];
    var tEnter=rayBox(org,d,[0,0,0],[sx,sy,sz]);
    if(tEnter<0)return null;
    var eps=1e-4,px0=org[0]+d[0]*(tEnter+eps),py0=org[1]+d[1]*(tEnter+eps),pz0=org[2]+d[2]*(tEnter+eps);
    var x=Math.floor(px0),y=Math.floor(py0),z=Math.floor(pz0);
    if(x<0||y<0||z<0||x>=sx||y>=sy||z>=sz){x=Math.max(0,Math.min(sx-1,x));y=Math.max(0,Math.min(sy-1,y));z=Math.max(0,Math.min(sz-1,z));}
    var stepX=d[0]>0?1:-1,stepY=d[1]>0?1:-1,stepZ=d[2]>0?1:-1;
    var invX=Math.abs(d[0])>1e-9?1/Math.abs(d[0]):Infinity;
    var invY=Math.abs(d[1])>1e-9?1/Math.abs(d[1]):Infinity;
    var invZ=Math.abs(d[2])>1e-9?1/Math.abs(d[2]):Infinity;
    var tx=(d[0]>0?(x+1-px0):(px0-x))*invX;
    var ty=(d[1]>0?(y+1-py0):(py0-y))*invY;
    var tz=(d[2]>0?(z+1-pz0):(pz0-z))*invZ;
    var maxSteps=(sx+sy+sz)*3+64;
    for(var s=0;s<maxSteps;s++){
      if(x>=0&&y>=0&&z>=0&&x<sx&&y<sy&&z<sz){
        var key=(y*sz+z)*sx+x,pid=m.voxels.get(key);
        if(pid!==undefined&&pid>=0&&this._visible(x,y,z,key)){
          var els=this.geoms[pid];
          if(els&&els.length){
            var best=-1,bestN=null;
            for(var e=0;e<els.length;e++){
              var el=els[e];
              


              var lo=[x+el[0]/16,y+el[1]/16,z+el[2]/16],
                  hi=[x+el[3]/16,y+el[4]/16,z+el[5]/16];
              for(var a=0;a<3;a++)if(hi[a]-lo[a]<0.03){lo[a]-=0.03;hi[a]+=0.03;}
              var hn2=rayBoxN(org,d,lo,hi);
              if(hn2&&(best<0||hn2.t<best)){best=hn2.t;bestN=hn2.n;}
            }
             
            if(best>=0)return {x:x,y:y,z:z,pid:pid,key:key,t:best,
                               face:bestN||[0,1,0]};
          }
        }
      }
      if(tx<=ty&&tx<=tz){x+=stepX;tx+=invX;if(x<-1||x>sx)break;}
      else if(ty<=tz){y+=stepY;ty+=invY;if(y<-1||y>sy)break;}
      else{z+=stepZ;tz+=invZ;if(z<-1||z>sz)break;}
      if(x<-1||y<-1||z<-1||x>sx||y>sy||z>sz)break;
    }
    return null;
  };
  

  Renderer.prototype.pickAt=function(clientX,clientY,tol){
    var mt=this._metrics(),px=clientX-mt.left,py=clientY-mt.top;
    var center=this.pick(px,py);
    var r=(tol||0);
    if(r<=0)return center;
    var offs=[[-r,0],[r,0],[0,-r],[0,r],[-r,-r],[r,r],[-r,r],[r,-r]];
    var votes=new Map(),self=this;
    if(center)votes.set(center.key,{h:center,n:1});
    for(var i=0;i<offs.length;i++){
      var h=this.pick(px+offs[i][0],py+offs[i][1]);
      if(!h)continue;
      var v=votes.get(h.key);
      if(v)v.n++;else votes.set(h.key,{h:h,n:1});
    }
    var best=null,bestN=0;
    votes.forEach(function(v){if(v.n>bestN){bestN=v.n;best=v.h;}});
     
    


    if(center&&this.full&&this.full[center.pid]!==1)return center;
    if(center&&votes.get(center.key)&&votes.get(center.key).n>=2)return center;
    return best||center;
  };

   
  Renderer.prototype._whiteUV=function(){var u=this._whiteRect();return [(u[0]+u[2])/2,(u[1]+u[3])/2];};
  Renderer.prototype._line=function(a,C,W){
    return [a[0],a[1],a[2],C[0],C[1],C[2],W[0],W[1],
            a[3],a[4],a[5],C[0],C[1],C[2],W[0],W[1]];
  };
  Renderer.prototype._upload=function(buf,arr){
    var gl=this.gl;gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW);
    return arr.length/FLOATS;
  };
  Renderer.prototype._boxLines=function(lo,hi,C,out,pad){
    var p=pad||0,W=this._whiteUV(),m=this.model;
    var cx=m?m.size[0]/2:0,cy=m?m.size[1]/2:0,cz=m?m.size[2]/2:0;
    var V=[[lo[0]-p-cx,lo[1]-p-cy,lo[2]-p-cz],[hi[0]+p-cx,lo[1]-p-cy,lo[2]-p-cz],
           [lo[0]-p-cx,hi[1]+p-cy,lo[2]-p-cz],[hi[0]+p-cx,hi[1]+p-cy,lo[2]-p-cz],
           [lo[0]-p-cx,lo[1]-p-cy,hi[2]+p-cz],[hi[0]+p-cx,lo[1]-p-cy,hi[2]+p-cz],
           [lo[0]-p-cx,hi[1]+p-cy,hi[2]+p-cz],[hi[0]+p-cx,hi[1]+p-cy,hi[2]+p-cz]];
    var E=[[0,1],[0,2],[0,4],[1,3],[1,5],[2,3],[2,6],[3,7],[4,5],[4,6],[5,7],[6,7]];
    for(var j=0;j<E.length;j++){
      var a=V[E[j][0]],b=V[E[j][1]];
      out.push.apply(out,this._line([a[0],a[1],a[2],b[0],b[1],b[2]],C,W));
    }
  };
   
  Renderer.prototype.setOverlay=function(boxes,measure){
    var out=[],i,W=this._whiteUV();
    if(boxes)for(i=0;i<boxes.length;i++){
      var b=boxes[i];this._boxLines([b.lo[0],b.lo[1],b.lo[2]],[b.hi[0],b.hi[1],b.hi[2]],
                                    b.color||[1,0.42,0.12],out,b.pad===undefined?0.02:b.pad);
    }
    if(measure&&measure.a&&measure.b){
      var m=this.model,cx=m?m.size[0]/2:0,cy=m?m.size[1]/2:0,cz=m?m.size[2]/2:0;
      var A=[measure.a[0]-cx,measure.a[1]-cy,measure.a[2]-cz];
      var B=[measure.b[0]-cx,measure.b[1]-cy,measure.b[2]-cz];
      var C=[0.98,0.30,0.55];
      out.push.apply(out,this._line([A[0],A[1],A[2],B[0],B[1],B[2]],C,W));
       
      var P1=[B[0],A[1],A[2]],P2=[B[0],B[1],A[2]];
      out.push.apply(out,this._line([A[0],A[1],A[2],P1[0],P1[1],P1[2]],[0.55,0.75,1],W));
      out.push.apply(out,this._line([P1[0],P1[1],P1[2],P2[0],P2[1],P2[2]],[0.55,0.75,1],W));
      out.push.apply(out,this._line([P2[0],P2[1],P2[2],B[0],B[1],B[2]],[0.55,0.75,1],W));
    }
    this.overlayCount=this._upload(this.overlayBuf,out);
    this.draw();
  };

  

  Renderer.prototype.setSelected=function(hit,noDraw){
    this.selected=hit||null;
    if(!hit){this.selCount=0;this.selGlowCount=0;if(!noDraw)this.draw();return;}
    var self=this,m=this.model,cx=m.size[0]/2,cy=m.size[1]/2,cz=m.size[2]/2;
    


    var GLOW=[-0.60,0.95,0.22];        
    var EDGE=[1.0,1.0,0.86];           
    var HAZE=[0.58,0.92,0.24];         
    var W=this._whiteUV(),arr=[],glow=[];
    var E=[[0,1],[0,2],[0,4],[1,3],[1,5],[2,3],[2,6],[3,7],[4,5],[4,6],[5,7],[6,7]];
    var B=[hit.x,hit.y,hit.z];         

     
    function boxLines(lo,hi,pad,C,out){
      var x0=lo[0]-pad-cx,y0=lo[1]-pad-cy,z0=lo[2]-pad-cz,
          x1=hi[0]+pad-cx,y1=hi[1]+pad-cy,z1=hi[2]+pad-cz;
      var V=[[x0,y0,z0],[x1,y0,z0],[x0,y1,z0],[x1,y1,z0],
             [x0,y0,z1],[x1,y0,z1],[x0,y1,z1],[x1,y1,z1]];
      for(var j=0;j<E.length;j++){
        var p=V[E[j][0]],q=V[E[j][1]];
        out.push.apply(out,self._line([p[0],p[1],p[2],q[0],q[1],q[2]],C,W));
      }
    }
    

    function glowBox(lo,hi,pad){
      var x0=lo[0]-pad-cx,y0=lo[1]-pad-cy,z0=lo[2]-pad-cz,
          x1=hi[0]+pad-cx,y1=hi[1]+pad-cy,z1=hi[2]+pad-cz;
      for(var fi=0;fi<6;fi++){
        var V=FD[fi].v;
        for(var t=0;t<6;t++){
          var c=V[TRI[t]];
          glow.push(c[0]?x1:x0,c[1]?y1:y0,c[2]?z1:z0,
                    GLOW[0],GLOW[1],GLOW[2],W[0],W[1]);
        }
      }
    }
    function oneBox(lo,hi){glowBox(lo,hi,0.014);boxLines(lo,hi,0.02,EDGE,arr);
                           boxLines(lo,hi,0.055,HAZE,arr);}

    var els=this.geoms[hit.pid],nonFull=this.full&&this.full[hit.pid]!==1;
    

    if(nonFull&&els&&els.length&&els.length<=12){
      for(var e=0;e<els.length;e++){
        var el=els[e],lo=[0,0,0],hi=[0,0,0];
        for(var a=0;a<3;a++){
          lo[a]=B[a]+el[a]/16-0.012;hi[a]=B[a]+el[3+a]/16+0.012;
          if(hi[a]-lo[a]<0.03){lo[a]-=0.015;hi[a]+=0.015;}
        }
        oneBox(lo,hi);
      }
    }else{
      var lo2=[B[0]+0.02,B[1]+0.02,B[2]+0.02],
          hi2=[B[0]+0.98,B[1]+0.98,B[2]+0.98];
      if(els&&els.length){
        lo2=[Infinity,Infinity,Infinity];hi2=[-Infinity,-Infinity,-Infinity];
        for(var e2=0;e2<els.length;e2++){
          var el2=els[e2];
          for(var a2=0;a2<3;a2++){
            lo2[a2]=Math.min(lo2[a2],B[a2]+el2[a2]/16);
            hi2[a2]=Math.max(hi2[a2],B[a2]+el2[3+a2]/16);
          }
        }
        for(a2=0;a2<3;a2++){lo2[a2]-=0.02;hi2[a2]+=0.02;}
      }
      oneBox(lo2,hi2);
    }
    this.selCount=this._upload(this.selBuf,arr);
    this.selGlowCount=this._upload(this.selGlowBuf,glow);
    if(!noDraw)this.draw();
  };

   
  









  var EDIT_LIMIT = 4000;       
  var SKIP_LIMIT = 700;        

  Renderer.prototype._resetEdit = function(){
    this._ovN=0; this._ovAN=0;
    this.ovCount=0; this.ovACount=0;
    if(this.ovRange)this.ovRange.clear();
    this.ovSkipO=[]; this.ovSkipA=[];
    this.skipO=[]; this.skipA=[];
    this._skipIndex=new Set();
    this._ovSkipDirty=false;
  };

  Renderer.prototype._editReady = function(){
    if(this._ovCPU)return;
    var gl=this.gl, cap=1<<17;                  
    this._ovCap=cap; this._ovCapA=cap>>2;
    this._ovCPU=new Float32Array(cap*FLOATS);
    this._ovACPU=new Float32Array(this._ovCapA*FLOATS);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.ovBuf);
    gl.bufferData(gl.ARRAY_BUFFER,cap*FLOATS*4,gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.ovABuf);
    gl.bufferData(gl.ARRAY_BUFFER,this._ovCapA*FLOATS*4,gl.DYNAMIC_DRAW);
    this._ovN=0;this._ovAN=0;
    this.ovRange=new Map();
    this.ovSkipO=[];this.ovSkipA=[];
    this.skipO=[];this.skipA=[];
    this._skipIndex=new Set();
    this._ovSkipDirty=false;
  };

   
  Renderer.prototype._ensureOv = function(addO,addA){
    var gl=this.gl;
    if(this._ovN+addO>this._ovCap){
      var cap=Math.max(this._ovN+addO,this._ovCap*2);
      var na=new Float32Array(cap*FLOATS);na.set(this._ovCPU.subarray(0,this._ovN*FLOATS));
      this._ovCPU=na;this._ovCap=cap;
      gl.bindBuffer(gl.ARRAY_BUFFER,this.ovBuf);
      gl.bufferData(gl.ARRAY_BUFFER,cap*FLOATS*4,gl.DYNAMIC_DRAW);
      if(this._ovN)gl.bufferSubData(gl.ARRAY_BUFFER,0,this._ovCPU.subarray(0,this._ovN*FLOATS));
    }
    if(this._ovAN+addA>this._ovCapA){
      var capA=Math.max(this._ovAN+addA,this._ovCapA*2);
      var na2=new Float32Array(capA*FLOATS);na2.set(this._ovACPU.subarray(0,this._ovAN*FLOATS));
      this._ovACPU=na2;this._ovCapA=capA;
      gl.bindBuffer(gl.ARRAY_BUFFER,this.ovABuf);
      gl.bufferData(gl.ARRAY_BUFFER,capA*FLOATS*4,gl.DYNAMIC_DRAW);
      if(this._ovAN)gl.bufferSubData(gl.ARRAY_BUFFER,0,this._ovACPU.subarray(0,this._ovAN*FLOATS));
    }
  };

   
  Renderer.prototype._appendOv = function(OB,AB,o0,a0,key){
    var gl=this.gl,cntO=OB.count()-o0,cntA=AB.count()-a0;
    var startO=this._ovN,startA=this._ovAN;
    if(cntO){
      this._ensureOv(cntO,0);
      var vo=OB.view().subarray(o0*FLOATS,OB.n);
      this._ovCPU.set(vo,startO*FLOATS);
      gl.bindBuffer(gl.ARRAY_BUFFER,this.ovBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER,startO*FLOATS*4,vo);
      this._ovN+=cntO;
    }
    if(cntA){
      this._ensureOv(0,cntA);
      var va=AB.view().subarray(a0*FLOATS,AB.n);
      this._ovACPU.set(va,startA*FLOATS);
      gl.bindBuffer(gl.ARRAY_BUFFER,this.ovABuf);
      gl.bufferSubData(gl.ARRAY_BUFFER,startA*FLOATS*4,va);
      this._ovAN+=cntA;
    }
    this.ovRange.set(key,[startO,cntO,startA,cntA]);
    this.ovCount=this._ovN; this.ovACount=this._ovAN;
  };

   
  Renderer.prototype._flushOvSkip = function(){
    if(!this._ovSkipDirty)return;
    this._ovSkipDirty=false;
    function merge(list){
      if(list.length<2)return list.slice();
      list.sort(function(a,b){return a[0]-b[0];});
      var out=[list[0]];
      for(var i=1;i<list.length;i++){
        var p=out[out.length-1],c=list[i];
        if(c[0]<=p[0]+p[1]-1){
          var e=Math.max(p[0]+p[1],c[0]+c[1]);
          p[1]=e-p[0];
        }else out.push(c);
      }
      return out;
    }
    this.skipO=merge(this.skipO||[]);
    this.skipA=merge(this.skipA||[]);
    this.ovSkipO=merge(this.ovSkipO);
    this.ovSkipA=merge(this.ovSkipA);
  };

  



  Renderer.prototype.editApply = function(changes){
    var m=this.model;
    if(!m||!changes||!changes.length)return {mode:'none',touched:0};
     
    if(this.singleLayer||this.sliceMode===1){
      var r=this.replaceVoxels(changes);
      return {mode:r.mode,touched:changes.length,legacy:true};
    }
    this._editReady();
    var sx=m.size[0],sy=m.size[1],sz=m.size[2];
    var i,c,key,idx;
    for(i=0;i<changes.length;i++){
      c=changes[i];key=(c.y*sz+c.z)*sx+c.x;
      idx=this.entryIndex.get(key);
      if(c.pid<0){
        m.voxels.delete(key);
        if(idx!==undefined)this.entries[idx][3]=-1;
      }else{
        m.voxels.set(key,c.pid);
        if(idx!==undefined)this.entries[idx][3]=c.pid;
        else{
          idx=this.entries.length;
          this.entryIndex.set(key,idx);
          this.entries.push([c.x,c.y,c.z,c.pid,idx]);
           
          if((idx+1)*2>this.voxRangeO.length){
            var cap=idx+2+40000;
            var ro=new Uint32Array(cap*2),ra=new Uint32Array(cap*2);
            ro.set(this.voxRangeO);ra.set(this.voxRangeA);
            this.voxRangeO=ro;this.voxRangeA=ra;
          }
        }
      }
      this.overrides.set(key,1);
    }
    m.count=m.voxels.size;
    if(m.palette.length>this._prepared){
      this._prepare(m,this._prepared);this._prepared=m.palette.length;
    }

     
    var dirty=new Map();
    for(i=0;i<changes.length;i++){
      c=changes[i];dirty.set((c.y*sz+c.z)*sx+c.x,1);
    }
    var snap=Array.from(dirty.keys());
    for(i=0;i<snap.length;i++){
      var kk0=snap[i],t0=Math.floor(kk0/sx),kz0=t0%sz,ky0=Math.floor(t0/sz),kx0=kk0%sx;
      for(var n2=0;n2<6;n2++){
        var nx=kx0+NB[n2][0],ny=ky0+NB[n2][1],nz=kz0+NB[n2][2];
        if(nx<0||ny<0||nz<0||nx>=sx||ny>=sy||nz>=sz)continue;
        var nk=(ny*sz+nz)*sx+nx;
        if(m.voxels.has(nk))dirty.set(nk,1);
      }
    }

    var cx=sx/2,cy=sy/2,cz=sz/2;
    var OB=new Buf(8192),AB=new Buf(2048);
    var keys=Array.from(dirty.keys());
    keys.sort(function(a,b){return a-b;});    
    for(i=0;i<keys.length;i++){
      var kk=keys[i],kk2=Math.floor(kk/sx),kz=kk2%sz,ky=Math.floor(kk2/sz),kx=kk%sx;
      var pid=m.voxels.get(kk);
      var ei=this.entryIndex.get(kk);
       
      if(ei!==undefined&&!this._skipIndex.has(ei)){
        var so=this.voxRangeO[ei*2],co=this.voxRangeO[ei*2+1];
        var sa=this.voxRangeA[ei*2],ca=this.voxRangeA[ei*2+1];
        if(co>0){this.skipO.push([so,co]);this._ovSkipDirty=true;}
        if(ca>0){this.skipA.push([sa,ca]);this._ovSkipDirty=true;}
        this._skipIndex.add(ei);
      }
       
      var old=this.ovRange.get(kk);
      if(old){
        if(old[1]>0){this.ovSkipO.push([old[0],old[1]]);this._ovSkipDirty=true;}
        if(old[3]>0){this.ovSkipA.push([old[2],old[3]]);this._ovSkipDirty=true;}
      }
      var o0=OB.count(),a0=AB.count();
      if(pid!==undefined&&pid>=0)this._emitVoxel(OB,AB,kx,ky,kz,pid,cx,cy,cz);
      this._appendOv(OB,AB,o0,a0,kk);
    }

    if(this.selected){
      var sel=this.selected,npid=m.voxels.get(sel.key);
      if(npid===undefined||npid<0)this.setSelected(null,true);
      else this.setSelected({x:sel.x,y:sel.y,z:sel.z,pid:npid,key:sel.key},true);
    }
    

    var mode='instant';
    var segs=(this.skipO?this.skipO.length:0)+(this.ovSkipO?this.ovSkipO.length:0);
    if(segs>SKIP_LIMIT||this.overrides.size>EDIT_LIMIT){this.compact();mode='compact';}
    this.draw();
    return {mode:mode,touched:changes.length,ov:this.overrides.size};
  };

  



  Renderer.prototype.compact = function(){
    var m=this.model;
    if(!m||!this._mainO)return;
    var gl=this.gl,sx=m.size[0],sy=m.size[1],sz=m.size[2];
    var srcO=this._mainO,srcA=this._mainA;
    var nE=this.entries.length;
    var bucketsO=new Array(sy),bucketsA=new Array(sy);
    for(var y0=0;y0<sy;y0++){bucketsO[y0]=[];bucketsA[y0]=[];}

     
    for(var i=0;i<nE;i++){
      var co=this.voxRangeO[i*2+1],ca=this.voxRangeA[i*2+1];
      if(!co&&!ca)continue;
      var e=this.entries[i];if(!e)continue;
      var ex=e[0],ey=e[1],ez=e[2];
      var key=(ey*sz+ez)*sx+ex;
      if(this.ovRange.has(key))continue;       
      if(!m.voxels.has(key))continue;          
      if(co)bucketsO[ey].push([this.voxRangeO[i*2],co,i,'main']);
      if(ca)bucketsA[ey].push([this.voxRangeA[i*2],ca,i,'main']);
    }
     
    var ovList=[];
    this.ovRange.forEach(function(r,k){ovList.push([k,r[0],r[1],r[2],r[3]]);});
    for(i=0;i<ovList.length;i++){
      var it=ovList[i],k2=it[0];
      if(!m.voxels.has(k2))continue;
      var t=Math.floor(k2/sx),zz=t%sz,yy=Math.floor(t/sz),xx=k2%sx;
      var kk3=(yy*sz+zz)*sx+xx;
      var ei2=this.entryIndex.get(kk3);
      if(it[2]>0)bucketsO[yy].push([it[1],it[2],ei2,'ov']);
      if(it[4]>0)bucketsA[yy].push([it[3],it[4],ei2,'ov']);
    }

    var capO=0,capA=0;
    for(y0=0;y0<sy;y0++){
      for(var j=0;j<bucketsO[y0].length;j++)capO+=bucketsO[y0][j][1];
      for(j=0;j<bucketsA[y0].length;j++)capA+=bucketsA[y0][j][1];
    }
    var dstO=new Float32Array(capO*FLOATS),dstA=new Float32Array(capA*FLOATS);
    var nRO=new Uint32Array(Math.max(nE+16,16)*2),nRA=new Uint32Array(Math.max(nE+16,16)*2);
    var curO=0,curA=0;
    for(y0=0;y0<sy;y0++){
      var bo=bucketsO[y0],ba=bucketsA[y0];
      for(j=0;j<bo.length;j++){
        var q=bo[j],src=(q[3]==='ov')?this._ovCPU:srcO;
        dstO.set(src.subarray(q[0]*FLOATS,(q[0]+q[1])*FLOATS),curO*FLOATS);
        if(q[2]!==undefined&&q[2]!==null&&q[2]>=0){nRO[q[2]*2]=curO;nRO[q[2]*2+1]=q[1];}
        curO+=q[1];
      }
      for(j=0;j<ba.length;j++){
        var p2=ba[j],src2=(p2[3]==='ov')?this._ovACPU:srcA;
        dstA.set(src2.subarray(p2[0]*FLOATS,(p2[0]+p2[1])*FLOATS),curA*FLOATS);
        if(p2[2]!==undefined&&p2[2]!==null&&p2[2]>=0){nRA[p2[2]*2]=curA;nRA[p2[2]*2+1]=p2[1];}
        curA+=p2[1];
      }
      this.layerEnd[y0]=curO; this.layerAEnd[y0]=curA;
      this.layerStart[y0]=y0?this.layerEnd[y0-1]:0;
      this.layerAStart[y0]=y0?this.layerAEnd[y0-1]:0;
    }

    var oldO=this.buf,oldA=this.abuf;
    var nbO=gl.createBuffer(),nbA=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,nbO);
    gl.bufferData(gl.ARRAY_BUFFER,dstO,gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,nbA);
    gl.bufferData(gl.ARRAY_BUFFER,dstA,gl.DYNAMIC_DRAW);
    if(oldO)gl.deleteBuffer(oldO);
    if(oldA)gl.deleteBuffer(oldA);
    this.buf=nbO;this.abuf=nbA;
    this.totalVerts=curO;this.alphaVerts=curA;
    this.builtO=curO;this.builtA=curA;
    this._mainO=dstO;this._mainA=dstA;
    this.voxRangeO=nRO;this.voxRangeA=nRA;
    this.skipO=[];this.skipA=[];
    this.overrides=new Map();
    this._ovN=0;this._ovAN=0;
    this.ovCount=0;this.ovACount=0;
    this.ovRange.clear();
    this.ovSkipO=[];this.ovSkipA=[];
    this._skipIndex=new Set();
    this._ovSkipDirty=false;
  };

  Renderer.prototype.replaceVoxels=function(changes,onProgress,onDone){
    var m=this.model;
    if(!m||!changes||!changes.length)return {mode:'none',touched:0};
     
    if(this.chunked){
      var self=this,sxc=m.size[0],szc=m.size[2];
      // v80：分帧应用大批量修改。"替换全部"可能一次性产生几十万处 changes，
      // 旧版在一个同步循环里全做完 + 逐块 _invalidate，会卡死主线程；
      // 现改为每帧限定时间预算的应用，期间维持输入锁并回报进度。
      // 小改动（如创造模式单块放置）走同步快路径，保证即时响应、不被后续操作取消。
      var N=changes.length,sxc0=sxc,szc0=szc;
      function applyOne(c){
        var k=(c.y*szc0+c.z)*sxc0+c.x;
        if(c.pid<0){m.voxels.delete(k);if(self._vox)self._vox[k]=0;}
        else{m.voxels.set(k,c.pid);if(self._vox)self._vox[k]=c.pid+1;}
        self._invalidate(c.x,c.y,c.z);
      }
      if(N<=1200){
        for(var si=0;si<N;si++)applyOne(changes[si]);
        m.count=m.voxels.size;
        if(this._prepared!==m.palette.length){this._prepare(m);this._prepared=m.palette.length;}
        this.chunkEditing=true;
        this.draw();
        if(onProgress)onProgress(100);
        this.dispatchEditStats&&this.dispatchEditStats();
        return {mode:'instant',touched:N};   // 与原非分块即时路径一致：onDone 由调用方收尾
      }
      var token=++this._applyToken;
      var APPLY_BUDGET=12,APPLY_STEP=4096,i=0;
      function applyBatch(){
        // v81 修复：不应拿 _buildToken 比较——它是 setModel 加载时递增的独立计数器，
        // 与 _applyToken 数值永不相等，导致分块投影的第二次"替换全部"被误判为过期而中止（got:0）。
        // 判断是否被取代只需：新一轮替换(_applyToken 变化) 或 换了模型(model 引用变化)。
        if(token!==self._applyToken||self.model!==m)return;
        var t0=performance.now();
        while(i<N){
          var c0=changes[i++],k0=(c0.y*szc+c0.z)*sxc+c0.x;
          if(c0.pid<0){m.voxels.delete(k0);if(self._vox)self._vox[k0]=0;}
          else{m.voxels.set(k0,c0.pid);if(self._vox)self._vox[k0]=c0.pid+1;}
          self._invalidate(c0.x,c0.y,c0.z);
          if((i&APPLY_STEP)===0&&performance.now()-t0>=APPLY_BUDGET)break;
        }
        if(onProgress)onProgress(Math.min(99,Math.round(i/N*100)));
        if(i<N){requestAnimationFrame(applyBatch);return;}
        // 收尾：更新计数/调色板，绘制并由 dirty 分块在后续帧逐步重建。
        m.count=m.voxels.size;
        if(self._prepared!==m.palette.length){self._prepare(m);self._prepared=m.palette.length;}
        self.chunkEditing=true;
        if(onProgress)onProgress(100);
        self.draw();
        self.dispatchEditStats&&self.dispatchEditStats();
        if(onDone)onDone({verts:self.totalVerts+self.alphaVerts,opaque:self.totalVerts,
                          alpha:self.alphaVerts,faces:0,chunks:self.chCount});
      }
      requestAnimationFrame(applyBatch);
      return {mode:'chunk',touched:changes.length};
    }
    var sx=m.size[0],sy=m.size[1],sz=m.size[2],gl=this.gl;
    var i,c,key,idx;
    for(i=0;i<changes.length;i++){
      c=changes[i];key=(c.y*sz+c.z)*sx+c.x;
      idx=this.entryIndex.get(key);
      if(c.pid<0){
        m.voxels.delete(key);
        if(idx!==undefined)this.entries[idx][3]=-1;
      }else{
        m.voxels.set(key,c.pid);
        if(idx!==undefined)this.entries[idx][3]=c.pid;
        else{this.entryIndex.set(key,this.entries.length);this.entries.push([c.x,c.y,c.z,c.pid,this.entries.length]);}
      }
      this.overrides.set(key,1);
    }
    m.count=m.voxels.size;
    this._prepare(m);
    this.singleLayer=false;this.sliceMode=0;this.curLayer=this.maxLayer;

    if(this.overrides.size>3000){
      this.rebuild(onProgress,onDone);
      return {mode:'rebuild',touched:changes.length};
    }
    var rebuild=new Map(),self=this;
    this.overrides.forEach(function(_,k){rebuild.set(k,1);});
    var snap=Array.from(rebuild.keys());
    for(i=0;i<snap.length;i++){
      var k=snap[i],t0=Math.floor(k/sx),kz=t0%sz,ky=Math.floor(t0/sz),kx=k%sx;
      for(var n=0;n<6;n++){
        var nx=kx+NB[n][0],ny=ky+NB[n][1],nz=kz+NB[n][2];
        if(nx<0||ny<0||nz<0||nx>=sx||ny>=sy||nz>=sz)continue;
        var nk=(ny*sz+nz)*sx+nx;
        if(m.voxels.has(nk))rebuild.set(nk,1);
      }
    }
    var cx=sx/2,cy=sy/2,cz=sz/2,OB=new Buf(4096),AB=new Buf(1024);
    var keys=Array.from(rebuild.keys()).sort(function(a,b){return a-b;});
    for(i=0;i<keys.length;i++){
      var kk=keys[i],t=Math.floor(kk/sx),zz=t%sz,yy=Math.floor(t/sz),xx=kk%sx,pid=m.voxels.get(kk);
      if(pid===undefined||pid<0)continue;
      this._emitVoxel(OB,AB,xx,yy,zz,pid,cx,cy,cz);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,this.ovBuf);
    gl.bufferData(gl.ARRAY_BUFFER,OB.view(),gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.ovABuf);
    gl.bufferData(gl.ARRAY_BUFFER,AB.view(),gl.DYNAMIC_DRAW);
    this.ovCount=OB.count();this.ovACount=AB.count();

    function collect(range){
      var out=[];
      self.overrides.forEach(function(_,k){
        var ii=self.entryIndex.get(k);
        if(ii===undefined)return;
        var st=range[ii*2],ct=range[ii*2+1];
        if(ct>0)out.push([st,ct]);
      });
      out.sort(function(a,b){return a[0]-b[0];});
      return out;
    }
    this.skipO=collect(this.voxRangeO);
    this.skipA=collect(this.voxRangeA);

    if(this.selected){
      var sel=this.selected,npid=m.voxels.get(sel.key);
      if(npid===undefined||npid<0)this.setSelected(null);
      else this.setSelected({x:sel.x,y:sel.y,z:sel.z,pid:npid,key:sel.key});
    }
    this.draw();
    return {mode:'instant',touched:changes.length};
  };

  Renderer.prototype._drawSkip=function(buf,first,count,skip){
    if(!count)return;
    if(!skip||!skip.length){this._drawBatch(buf,count,undefined,first);return;}
    var cur=first,end=first+count;
    for(var i=0;i<skip.length;i++){
      var s=skip[i][0],e=s+skip[i][1];
      if(e<=cur||s>=end)continue;
      if(s>cur)this._drawBatch(buf,s-cur,undefined,cur);
      cur=Math.max(cur,e);
      if(cur>=end)break;
    }
    if(cur<end)this._drawBatch(buf,end-cur,undefined,cur);
  };

  Renderer.prototype._buildGrid=function(sx,sy,sz){
    var arr=[],half=Math.max(sx,sz)/2,step=Math.max(1,Math.round(Math.max(sx,sz)/20));
    var gy=-sy/2-1.6,C=BGS[this.bgIndex].grid,W=this._whiteUV();
    for(var i=-half;i<=half;i+=step){
      arr.push.apply(arr,this._line([-half,gy,i,half,gy,i],C,W));
      arr.push.apply(arr,this._line([i,gy,-half,i,gy,half],C,W));
    }
    this.gridCount=this._upload(this.gridBuf,arr);
  };
  Renderer.prototype._buildBase=function(sx,sy,sz){
    var arr=[],gy=-sy/2-1.58,C=BGS[this.bgIndex].base,W=this._whiteUV();
    var x0=-sx/2,x1=sx/2,z0=-sz/2,z1=sz/2;
    arr.push.apply(arr,this._line([x0,gy,z0,x1,gy,z0],C,W));
    arr.push.apply(arr,this._line([x1,gy,z0,x1,gy,z1],C,W));
    arr.push.apply(arr,this._line([x1,gy,z1,x0,gy,z1],C,W));
    arr.push.apply(arr,this._line([x0,gy,z1,x0,gy,z0],C,W));
    this.baseCount=this._upload(this.baseBuf,arr);
  };
  Renderer.prototype._buildBox=function(sx,sy,sz){
     
    var H=sy+(this.layerGap>0?(sy-1)*this.layerGap:0);
    var a=[],L=[[-sx/2,-sy/2,-sz/2],[sx/2,-sy/2+H,sz/2]];
    var E=[[0,1],[0,2],[0,4],[1,3],[1,5],[2,3],[2,6],[3,7],[4,5],[4,6],[5,7],[6,7]];
    var V=[];for(var i=0;i<8;i++)V.push([L[(i&1)?1:0][0],L[(i&2)?1:0][1],L[(i&4)?1:0][2]]);
    var C=[0.95,0.72,0.35],W=this._whiteUV();
    for(var j=0;j<E.length;j++){
      var p=V[E[j][0]],q=V[E[j][1]];
      a.push.apply(a,this._line([p[0],p[1],p[2],q[0],q[1],q[2]],C,W));
    }
    this.boxCount=this._upload(this.boxBuf,a);
  };

   
  Renderer.prototype._bindAttribs=function(){
    var gl=this.gl,L=this.loc,S=FLOATS*4;
    gl.enableVertexAttribArray(L.aPos);gl.vertexAttribPointer(L.aPos,3,gl.FLOAT,false,S,0);
    gl.enableVertexAttribArray(L.aTint);gl.vertexAttribPointer(L.aTint,3,gl.FLOAT,false,S,12);
    gl.enableVertexAttribArray(L.aUV);gl.vertexAttribPointer(L.aUV,2,gl.FLOAT,false,S,24);
  };
  Renderer.prototype._drawBatch=function(buf,count,mode,first){
    if(!count)return;
    var gl=this.gl;gl.bindBuffer(gl.ARRAY_BUFFER,buf);this._bindAttribs();
    gl.drawArrays(mode||gl.TRIANGLES,first||0,count);
  };
  // v80：全局输入锁——重操作（解析/加载/替换/变换/显隐等）期间调用，
  // 彻底屏蔽画布交互。锁定时清掉进行中的拖拽/指针状态，避免停手后视角跳变。
  Renderer.prototype.setInputLocked=function(v){
    v=!!v;
    if(v===this.inputLocked)return;
    this.inputLocked=v;
    if(v){
      this._dragging=false;
      if(this._dragTimer){clearTimeout(this._dragTimer);this._dragTimer=0;}
      if(this._resetInput)this._resetInput();
    }
  };
  // 交互节流：一帧内可能有多次 pointermove/wheel，屏幕每帧只刷新一次，
  // 多次同步 draw 纯属浪费。折叠到单个 requestAnimationFrame，每帧最多重绘一次。
  Renderer.prototype.requestDraw=function(){
    if(this._drawRaf)return;
    var self=this;
    this._drawRaf=requestAnimationFrame(function(){
      self._drawRaf=0;
      try{self.draw();}catch(e){}
    });
  };
  // v78：交互态绘制——不再改变分辨率（改分辨率会重设 canvas 缓冲、清屏，产生"闪纹"
  // 且画质忽高忽低）。改为冻结分块几何重建：拖动时只旋转已上传的 buffer，
  // 保证画质全程一致；停手后再补建脏块。requestDraw 仍把一帧内多次事件合并为一次绘制。
  Renderer.prototype._interact=function(){
    if(this.inputLocked)return;              // v80：忙碌期间不进入交互/拖拽态
    this._dragging=true;
    var self=this;
    if(this._dragTimer)clearTimeout(this._dragTimer);
    this._dragTimer=setTimeout(function(){
      self._dragTimer=0;self._dragging=false;
      // 停手后：若有未建完的块，恢复分块构建；再补一次绘制。
      if(self.chunked&&self.chPending>0)self.requestDraw();
      else self.requestDraw();
    },90);
    this.requestDraw();
  };

  Renderer.prototype.draw=function(){
    this._drawDirty=false;
    var gl=this.gl,c=this.canvas,mt=this._metrics();
    // v78：DPR 恒定，不再随交互切换（切换会重设 canvas.width→清屏闪纹+画质跳变）。
    // 画质全程一致；流畅度靠 v75 绘制合并 + v78 拖动冻结分块重建来保证。
    var dpr=Math.min(global.devicePixelRatio||1,2);
    // v90：导出高分辨率——_exportScale 临时放大 drawing buffer，构图(aspect)不变、仅像素更密。
    var exs=this._exportScale||1;
    var maxR=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)||8192;
    var w=Math.max(1,Math.min(maxR,Math.floor(mt.w*dpr*exs))),
        h=Math.max(1,Math.min(maxR,Math.floor(mt.h*dpr*exs)));
    if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
    gl.viewport(0,0,w,h);
    // v90：导出透明 PNG——清屏 alpha=0，且不画网格/包围盒/选中框（见下方 _exporting 分支）
    var bg=this._exporting?[0,0,0,0]:BGS[this.bgIndex].bg;
    gl.clearColor(bg[0],bg[1],bg[2],bg[3]);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    if(!this.model||!this.texReady)return;

    var cp=Math.cos(this.pitch),sp=Math.sin(this.pitch);
    var cyw=Math.cos(this.yaw),syw=Math.sin(this.yaw);
    var eye=[this.target[0]+this.dist*cp*syw,this.target[1]+this.dist*sp,
             this.target[2]+this.dist*cp*cyw];
     
    var mvp=mul(perspective(0.72,mt.aspect,0.5,Math.max(2000,this.dist*8)),lookAt(eye,this.target,[0,1,0]));
    gl.useProgram(this.prog);
    gl.uniform1f(this.loc.uPass,0);
    gl.uniformMatrix4fv(this.loc.uMVP,false,mvp);
    gl.uniform1i(this.loc.uTex,0);gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,this.tex);
    gl.uniform1f(this.loc.uLift,this.lift);
    gl.uniform1f(this.loc.uExplode,0);    
    gl.uniform1f(this.loc.uCenterY,this.centerY);

    var glT=gl.TRIANGLES,nO=this.building?this.builtO:this.totalVerts,nA=this.building?this.builtA:this.alphaVerts;
    if(this.chunked){
      this._drawChunkedScene(mvp);
    }else{
    if(this.building){
      this._drawBatch(this.buf,nO,glT,0);
      this._drawBatch(this.abuf,nA,glT,0);
    }else if(this.singleLayer){
      if(this.sliceY!==this.curLayer||!this.sliceVerts)this.buildSlice(this.curLayer);
      if(this.useCull)gl.disable(gl.CULL_FACE);
      this._drawBatch(this.sliceBuf,this.sliceVerts,glT,0);
      if(this.useCull)gl.enable(gl.CULL_FACE);
    }else if(this.sliceMode===1){
      this._drawSkip(this.buf,this.layerStart[this.curLayer],nO-this.layerStart[this.curLayer],this.skipO);
      this._drawSkip(this.abuf,this.layerAStart[this.curLayer],nA-this.layerAStart[this.curLayer],this.skipA);
    }else if(this.curLayer<this.maxLayer){
      this._drawSkip(this.buf,0,this.layerEnd[this.curLayer],this.skipO);
      this._drawSkip(this.abuf,0,this.layerAEnd[this.curLayer],this.skipA);
    }else{
      this._drawSkip(this.buf,0,nO,this.skipO);
      this._drawSkip(this.abuf,0,nA,this.skipA);
    }
    


    gl.uniform1f(this.loc.uPass,1);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    

    if(this.building)this._drawBatch(this.abuf,nA,glT,0);
    else if(this.singleLayer)this._drawBatch(this.sliceBuf,this.sliceVerts,glT,0);
    else if(this.sliceMode===1)
      this._drawSkip(this.abuf,this.layerAStart[this.curLayer],nA-this.layerAStart[this.curLayer],this.skipA);
    else if(this.curLayer<this.maxLayer)this._drawSkip(this.abuf,0,this.layerAEnd[this.curLayer],this.skipA);
    else this._drawSkip(this.abuf,0,nA,this.skipA);
    gl.depthMask(true);gl.disable(gl.BLEND);
    gl.uniform1f(this.loc.uPass,0);
    }

    if(!this.building&&!this.chunked&&(this.ovCount||this.ovACount)&&!this.singleLayer&&
       this.sliceMode!==1&&this.curLayer>=this.maxLayer){
       
      this._flushOvSkip();
      this._drawSkip(this.ovBuf,0,this.ovCount,this.ovSkipO);
      this._drawSkip(this.ovABuf,0,this.ovACount,this.ovSkipA);
    }

     
    gl.uniform1f(this.loc.uExplode,0);
    gl.uniform1f(this.loc.uLift,0);
    if(!this._exporting){   // v90：透明导出只保留建筑方块本体，不含网格/底座/包围盒
      if(this.showGrid)this._drawBatch(this.gridBuf,this.gridCount,gl.LINES,0);
      this._drawBatch(this.baseBuf,this.baseCount,gl.LINES,0);
      if(this.showBox){
        gl.uniform1f(this.loc.uLift,this.lift);
        this._drawBatch(this.boxBuf,this.boxCount,gl.LINES,0);
      }
    }
    gl.uniform1f(this.loc.uLift,this.lift);
    gl.uniform1f(this.loc.uExplode,0);
    



    if(!this._exporting&&(this.selCount||this.selGlowCount||this.overlayCount)){
      gl.disable(gl.DEPTH_TEST);
      var cullWas=gl.isEnabled(gl.CULL_FACE);
      if(this.selGlowCount){
        gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);gl.frontFace(gl.CCW);
        gl.uniform1f(this.loc.uPass,1);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.CONSTANT_ALPHA,gl.ONE_MINUS_CONSTANT_ALPHA);
        gl.blendColor(0,0,0,0.42);
        gl.depthMask(false);
        this._drawBatch(this.selGlowBuf,this.selGlowCount,gl.TRIANGLES,0);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform1f(this.loc.uPass,0);
      }
      if(this.selCount)this._drawBatch(this.selBuf,this.selCount,gl.LINES,0);
      if(this.overlayCount)this._drawBatch(this.overlayBuf,this.overlayCount,gl.LINES,0);
      gl.enable(gl.DEPTH_TEST);
      if(cullWas)gl.enable(gl.CULL_FACE);else gl.disable(gl.CULL_FACE);
    }
  };

  



  Renderer.prototype._bindEvents=function(){
    var self=this,c=this.canvas;
    var pts=new Map(),mode=0,lx=0,ly=0,sx0=0,sy0=0,moved=0,downT=0,downTS=0,pinch=0,pinchC=null,tapInfo=null,didPick=false;
    // v80：外部输入锁需要清掉"进行中的手势"状态（否则解锁后指针残留会跳视角/误选）。
    self._resetInput=function(){
      pts.clear();mode=0;moved=0;pinch=0;pinchC=null;tapInfo=null;didPick=false;
    };

    function rotate(dx,dy){
      self.yaw-=dx*0.008;
      self.pitch=Math.max(-1.45,Math.min(1.45,self.pitch+dy*0.008));
    }
    function pan(dx,dy){
      var s=self.dist*0.0016,rx=Math.cos(self.yaw),rz=-Math.sin(self.yaw);
      self.target[0]-=dx*rx*s;self.target[2]-=dx*rz*s;self.target[1]+=dy*s;
    }
    function dist2(){
      var a=Array.from(pts.values());
      return Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);
    }
    function center2(){
      var a=Array.from(pts.values());
      return [(a[0].x+a[1].x)/2,(a[0].y+a[1].y)/2];
    }
    c.addEventListener('pointerdown',function(e){
      if(self.inputLocked){e.preventDefault();return;}   // v80：忙碌禁动
      try{c.setPointerCapture(e.pointerId);}catch(_){}
      pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(pts.size===1){
        mode=(e.button===2||e.shiftKey||e.ctrlKey)?2:1;
        lx=e.clientX;ly=e.clientY;sx0=e.clientX;sy0=e.clientY;moved=0;
        downT=Date.now();downTS=(typeof e.timeStamp==='number'&&e.timeStamp>0)?e.timeStamp:downT;
        didPick=false;
        tapInfo={x:e.clientX,y:e.clientY,pointerType:e.pointerType||'mouse'};
      }else if(pts.size===2){
        mode=3;pinch=dist2();pinchC=center2();moved=999;
      }
      e.preventDefault();
    });
    c.addEventListener('pointermove',function(e){
      if(self.inputLocked){e.preventDefault();return;}   // v80：忙碌禁动
      var p=pts.get(e.pointerId);
      if(!p)return;
      var ox=p.x,oy=p.y;
      p.x=e.clientX;p.y=e.clientY;
      if(mode===3&&pts.size>=2){
        var d=dist2(),cc=center2();
        if(pinch)self.dist=Math.max(2,Math.min(4000,self.dist*pinch/d));
        if(pinchC)pan(cc[0]-pinchC[0],cc[1]-pinchC[1]);
        pinch=d;pinchC=cc;self._interact();
      }else if(mode===1&&pts.size===1){
        var dx=e.clientX-lx,dy=e.clientY-ly;
        lx=e.clientX;ly=e.clientY;moved+=Math.abs(dx)+Math.abs(dy);
        rotate(dx,dy);self._interact();
      }else if(mode===2&&pts.size===1){
        var dx2=e.clientX-lx,dy2=e.clientY-ly;
        lx=e.clientX;ly=e.clientY;moved+=Math.abs(dx2)+Math.abs(dy2);
        pan(dx2,dy2);self._interact();
      }
      e.preventDefault();
    });
    function up(e,cancel){
      if(self.inputLocked){e.preventDefault();return;}   // v80：忙碌禁动
      if(!pts.has(e.pointerId))return;
      pts.delete(e.pointerId);
      




      var upTS=(typeof e.timeStamp==='number'&&e.timeStamp>0)?e.timeStamp:Date.now();
      var dt=upTS-downTS;
      if(dt<0||dt>100000)dt=Date.now()-downT;    
      var isTouch=tapInfo&&(tapInfo.pointerType==='touch'||tapInfo.pointerType==='pen');
      var limit=isTouch?2000:600,reason,hit=null;
      if(!cancel&&mode===1&&moved<10&&tapInfo){
        if(dt<limit){
          var tol=isTouch?10:0;                  
          hit=self.pickAt(tapInfo.x,tapInfo.y,tol);
          if(self.onPick){self.onPick(hit,tapInfo.x,tapInfo.y);didPick=true;}
          reason='fired';
        }else reason='too-long dt='+Math.round(dt);
      }else{
        reason=cancel?'cancel':('skip mode='+mode+' moved='+moved+' tap='+!!tapInfo);
      }
      self._lastTap={reason:reason,dt:Math.round(dt),isTouch:!!isTouch,limit:limit,
                     mode:mode,moved:moved,hadTap:!!tapInfo,
                     hit:hit?[hit.x,hit.y,hit.z]:null};
      if(cancel)tapInfo=null;                        
       
      if(pts.size===0){mode=0;pinch=0;pinchC=null;}
      else if(pts.size===1){var q=Array.from(pts.values())[0];mode=1;lx=q.x;ly=q.y;moved=999;}
    }
    c.addEventListener('pointerup',function(e){up(e,false);});
    c.addEventListener('pointercancel',function(e){up(e,true);});
    




    c.addEventListener('click',function(e){
      if(self.inputLocked){e.preventDefault();return;}   // v80：忙碌禁动
      if(!didPick&&tapInfo&&moved<10){
        var isTouch=(tapInfo.pointerType==='touch'||tapInfo.pointerType==='pen');
        var h=self.pickAt(e.clientX,e.clientY,isTouch?10:0);
        self._lastTap={reason:'click-fallback',dt:0,isTouch:!!isTouch,limit:0,
                       mode:mode,moved:moved,hadTap:true,hit:h?[h.x,h.y,h.z]:null};
        if(self.onPick){self.onPick(h,e.clientX,e.clientY);didPick=true;}
      }
      pts.clear();mode=0;pinch=0;pinchC=null;moved=0;tapInfo=null;
    });
    c.addEventListener('wheel',function(e){e.preventDefault();
      if(self.inputLocked)return;                        // v80：忙碌禁动
      self.dist=Math.max(2,Math.min(4000,self.dist*(e.deltaY>0?1.12:0.89)));self._interact();
    },{passive:false});
    c.addEventListener('contextmenu',function(e){e.preventDefault();});
  };
  Renderer.prototype.screenshot=function(){
    if(this._dragTimer){clearTimeout(this._dragTimer);this._dragTimer=0;}
    this._dragging=false;this.draw();return this.canvas.toDataURL('image/png');
  };
  // v90：导出透明背景高精度 PNG（只有建筑方块本体，无网格/包围盒/选中/天空）。
  //   opt.view   = 'current'（当前视角，所见即所得）| 'all'（全局自动框住整个投影）
  //   opt.scale  = 分辨率倍率 1~8（在 CSS 尺寸基础上放大 drawing buffer，构图不变）
  //   返回 Promise<Blob>（PNG），失败时 Promise.reject(Error)。
  Renderer.prototype.exportPNG=function(opt){
    opt=opt||{};
    var view=opt.view==='all'?'all':'current';
    var scale=Math.max(1,Math.min(8,parseInt(opt.scale,10)||2));
    if(!this.model||!this.texReady)return Promise.reject(new Error('请先载入投影'));
    var self=this;
    var sv={yaw:this.yaw,pitch:this.pitch,dist:this.dist,target:this.target.slice(),
      lift:this.lift,curLayer:this.curLayer,sliceMode:this.sliceMode,
      singleLayer:this.singleLayer,sliceY:this.sliceY,dragging:this._dragging};
    function restore(){
      self._exporting=false;self._exportScale=1;
      self.yaw=sv.yaw;self.pitch=sv.pitch;self.dist=sv.dist;self.target=sv.target;
      self.lift=sv.lift;self.curLayer=sv.curLayer;self.sliceMode=sv.sliceMode;
      self.singleLayer=sv.singleLayer;self.sliceY=sv.sliceY;self._dragging=sv.dragging;
      self.draw();   // 恢复屏幕（draw 内按 _exportScale=1 重算 drawing buffer 尺寸）
    }
    try{
      if(this._dragTimer){clearTimeout(this._dragTimer);this._dragTimer=0;}
      this._dragging=false;
      if(view==='all'){
        var s=this.model.size;
        var rad=Math.sqrt(s[0]*s[0]+s[1]*s[1]+s[2]*s[2])*0.5;
        var mt=this._metrics();
        var need=rad/Math.tan(0.36)/Math.min(1,mt.aspect);  // fov 0.72，取宽/高更紧者
        this.dist=Math.max(6,need*1.18);
        this.target=[0,this.lift,0];this.yaw=0.72;this.pitch=0.5;
        this.curLayer=this.maxLayer;this.sliceMode=0;this.singleLayer=false;this.sliceY=-1;
      }
      this._exporting=true;this._exportScale=scale;
      this.draw();
    }catch(e){restore();return Promise.reject(e);}
    return new Promise(function(res){
      var done=false;
      function finish(b){if(done)return;done=true;restore();res(b);}
      try{ self.canvas.toBlob(function(b){finish(b||null);},'image/png'); }
      catch(e){ try{finish(self.canvas.toDataURL('image/png'));}catch(e2){finish(null);} }
    });
  };
  // v80：忙碌状态查询（app 层据此屏蔽工具按钮/快捷键）
  Renderer.prototype.isInputLocked=function(){return !!this.inputLocked;};

  global.VoxelRenderer=Renderer;
})(typeof globalThis!=='undefined'?globalThis:this);
