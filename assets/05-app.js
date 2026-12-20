



















(function () {
  'use strict';
  var $=function(s){return document.querySelector(s);};
  var $$=function(s){return Array.prototype.slice.call(document.querySelectorAll(s));};
  var NBT=window.NBT,P=window.Projection,B=window.Blocks,R=window.VoxelRenderer,
      N=window.BlockNames,G=window.MCGEO;
  var canvas=$('#gl'),renderer=null,model=null,lastFileName='';
  var PHP_OK=false,replaceCtx=null,bsCat='all',confirmCb=null;
  var ATTACH_RE=/^(glow_lichen|sculk_vein)$/;
  // v86：版本号角标——标题旁显示，方便核对手机端是否为最新缓存。
  window.LITE_VER='v94';
  


  var DOUBLE_RE=/(_door)$|^(sunflower|lilac|rose_bush|peony|tall_grass|large_fern|pitcher_plant|tall_seagrass)$/;

   
  var tool='select';
  var selection=new Map();           
  var boxSel=null;                   
  var measure=null;                  
  var history=[],future=[];          
  var matRows=[],matChecked=new Set(),matSort='count',matGroup='all',matQuery='';
  var thumbQueue=[],atlasImg=null,thumbToken=0;
  var visMode='all';

  function toast(msg,kind){
    var t=$('#toast');t.textContent=msg;t.className='glass on '+(kind||'ok');
    clearTimeout(t._t);t._t=setTimeout(function(){t.className='glass '+(kind||'ok');},3200);
  }
  function fmt(n){return (n||0).toLocaleString('zh-CN');}
  function esc(s){return String(s||'').replace(/[&<>"']/g,function(c){
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function baseOf(s){
    var v=String(s||'').trim();
    if(v.indexOf('minecraft:')===0)v=v.slice(10);
    if(v.indexOf('/')>=0)v=v.split('/').pop();
    var i=v.indexOf('[');if(i>=0)v=v.slice(0,i);
    var pi=v.indexOf('+');if(pi>=0)v=v.slice(0,pi);    
    return v;
  }
  function keyOf(x,y,z,sz,sx){return (y*sz+z)*sx+x;}
  function decodeKey(k,sx,sz){return {x:k%sx,z:Math.floor(k/sx)%sz,y:Math.floor(k/(sx*sz))};}
  function dims(){return {sx:model.size[0],sy:model.size[1],sz:model.size[2]};}
  var progShownAt=0,progHideTimer=null,PROG_MIN_MS=560;
  



  function showProgress(p,txt,busy){
    var el=$('#prog');if(!el)return;
    if(progHideTimer){clearTimeout(progHideTimer);progHideTimer=null;}
     
    if(!el.classList.contains('on')||busy)progShownAt=performance.now();
    el.classList.add('on');el.classList.toggle('busy',!!busy);
    var t=$('#progTxt');if(t)t.textContent=txt||('分块加载 '+p+'%');
    var bar=$('#progBar');if(bar)bar.style.width=busy?'36%':(Math.max(2,Math.min(100,p))+'%');
  }
  function hideProgress(){
    var el=$('#prog');if(!el)return;
    var wait=Math.max(0,PROG_MIN_MS-(performance.now()-progShownAt));
    if(progHideTimer)clearTimeout(progHideTimer);
    progHideTimer=setTimeout(function(){
      progHideTimer=null;
      el.classList.remove('on');el.classList.remove('busy');
    },wait);
  }
   
  function nextPaint(){
    return new Promise(function(r){
      requestAnimationFrame(function(){requestAnimationFrame(r);});
    });
  }

  // ===== v80：全局忙碌输入锁 =====
  // 解析投影 / 加载投影 / 替换全部 / 变换 / 显隐 / AO / 分层 等重操作期间，
  // 彻底锁住画布（旋转/缩放/平移/选中）与工具栏按钮，避免用户误操作打断
  // 分块重建，导致"替换到一半卡死"。用深度计数支持嵌套操作。
  var busyDepth=0,busyGuardEl=null,busySettling=false;
  function hasBusy(){return busyDepth>0||busySettling;}
  function ensureBusyGuard(){
    if(busyGuardEl)return busyGuardEl;
    var d=document.createElement('div');
    d.id='inputGuard';d.setAttribute('aria-hidden','true');
    document.body.appendChild(d);busyGuardEl=d;
    return d;
  }
  function enterBusy(msg){
    busyDepth++;
    if(busyDepth===1){
      if(renderer)renderer.setInputLocked(true);
      document.body.classList.add('lite-busy');
      var g=ensureBusyGuard();
      if(msg)g.dataset.msg=msg;else g.dataset.msg='正在处理，请稍候…';
      g.classList.add('on');
    }
  }
  function exitBusy(){
    if(busyDepth<=0)return;
    busyDepth--;
    if(busyDepth>0)return;
    // 等可见脏块重建完再释放锁：否则用户一旋转，剩余脏块被冻结→又是"替换一半"。
    var idleFrames=0,settleStart=performance.now();
    busySettling=true;
    (function release(){
      if(busyDepth>0){busySettling=false;return;}  // 期间又开始了新操作
      // 等可见脏块重建完再解锁（按时间封顶，避免软件渲染下帧率低时等太久）。
      if(renderer&&renderer.chunked&&renderer.hasPendingChunkBuild&&renderer.chunkDirty>0&&
         performance.now()-settleStart<3000){
        idleFrames++;requestAnimationFrame(release);return;
      }
      busySettling=false;
      if(renderer)renderer.setInputLocked(false);
      document.body.classList.remove('lite-busy');
      if(busyGuardEl)busyGuardEl.classList.remove('on');
    })();
  }

   
  function setTheme(dark){
    document.documentElement.setAttribute('data-theme',dark?'dark':'light');
     
    var b=$('#themeBtn');if(b){b.textContent='明暗';b.classList.toggle('on',!!dark);}
    try{localStorage.setItem('lite-theme',dark?'dark':'light');}catch(e){}
  }
  (function(){
    var saved=null;try{saved=localStorage.getItem('lite-theme');}catch(e){}
     
    setTheme(saved?saved==='dark':true);
  })();
  $('#themeBtn').addEventListener('click',function(){
    var dark=document.documentElement.getAttribute('data-theme')!=='dark';
    setTheme(dark);setBackground(dark?0:2);
  });
  function setBackground(i){
    renderer.setBackground(i);
    $$('[data-bg]').forEach(function(b){b.classList.toggle('on',+b.dataset.bg===i);});
  }
  function setView(v){
    renderer.setView(v);
    $$('[data-view]').forEach(function(b){b.classList.toggle('on',b.dataset.view===v);});
  }

   
  try{renderer=new R(canvas);}catch(e){
    document.body.innerHTML='<div style="padding:40px;font:16px sans-serif;color:#c00">'+e.message+'</div>';return;
  }
  window.addEventListener('resize',function(){renderer.draw();});
  (function spin(){if(renderer.autoRotate){renderer.yaw-=0.005;renderer.draw();}requestAnimationFrame(spin);})();
  renderer.onPick=function(hit){onCanvasPick(hit);};

  var texTry=0;
  function loadTex(){
    if(globalThis.LITE_ATLAS_DATA){
      renderer.loadTexture(globalThis.LITE_ATLAS_DATA,ensureAtlas,function(){
        toast('内嵌贴图解码失败，已回退纯色方块','err');});
      return;
    }
    var urls=['assets/blocks-atlas.webp','assets/blocks-atlas.png'];
    renderer.loadTexture(urls[texTry],function(){ensureAtlas();},function(){
      texTry++;
      if(texTry<urls.length)loadTex();
      else toast('贴图加载失败，已回退纯色方块（模型仍完整可见）','err');
    });
  }
  function ensureAtlas(){
    var src=globalThis.LITE_ATLAS_DATA||'assets/blocks-atlas.png';
    if(atlasImg&&atlasImg.complete&&atlasImg.naturalWidth)return;
    var im=new Image();im.onload=function(){atlasImg=im;};im.src=src;
  }
  loadTex();ensureAtlas();

   
  function updateLayerHint(){
    if(!model)return;
    var v=renderer.curLayer,max=model.size[1]-1,h;
    $('#layerLabel').textContent='第 '+(v+1)+' / '+(max+1)+' 层';
    if(renderer.singleLayer)h='仅第 '+(v+1)+' 层';
    else if(renderer.sliceMode===1)h='显示 '+(v+1)+' ~ '+(max+1)+' 层（已隐藏下部）';
    else if(v>=max)h='全部 '+(max+1)+' 层';
    else h='显示 1 ~ '+(v+1)+' 层';
    $('#layerHint').textContent=h;
  }

   
  async function parseAndShow(file,displayName){
    enterBusy('正在解析投影…');                 // v80：解析期间锁屏
    showProgress(0,'正在解析投影…',true);
    await nextPaint();
    try{
      var buf=await file.arrayBuffer();
      var m=await P.parseFile(buf,displayName||file.name||'model.litematic');
      showModel(m,displayName||file.name||'');   // showModel 内部再次 enterBusy（嵌套）
      toast('已解析：'+m.name+' · '+fmt(m.count)+' 方块','ok');
      exitBusy();                                // 解析层解锁；分块加载层仍在
      return true;
    }catch(e){console.error(e);hideProgress();exitBusy();
      toast('解析失败：'+e.message,'err');return false;}
  }
  function showModel(m,fname){
    enterBusy('正在加载投影…');                  // v80：分块加载期间锁屏
    $('#loading').classList.remove('on');
    model=m;lastFileName=fname;
    selection.clear();boxSel=null;measure=null;history=[];future=[];matChecked.clear();
    visMode='all';renderer.setVisibleFilter(null);
    renderer.setOverlay(null,null);renderer.setSelected(null);
    hideSelPanel();closeSelector();
    $('#drop').classList.add('hidden');$('#hud').style.display='flex';
    $('#mName').textContent=m.name||'—';$('#mAuthor').textContent=m.author||'未标注';
    $('#mSize').textContent=m.size.join(' × ');$('#mFormat').textContent=(m.format||'').toUpperCase();
    $('#sBlocks').textContent=fmt(m.count);$('#sTypes').textContent=fmt(m.blockTypeCount);
    $('#sRegions').textContent=fmt(m.regions);
    renderer.singleLayer=false;renderer.sliceMode=0;
    renderer.curLayer=Math.max(0,m.size[1]-1);
    setTool('select');                  
    var swS=$('#swSlice');if(swS)swS.checked=false;
    var swL=$('#swSingle');if(swL)swL.checked=false;
    var lf=$('#lift');if(lf)lf.value=renderer.lift;
    var ll=$('#liftLabel');if(ll)ll.textContent=renderer.lift+' 格';
    var sl=$('#layer');sl.max=Math.max(0,m.size[1]-1);sl.value=sl.max;
    updateLayerHint();
    $('#sVerts').textContent='0';$('#mFaces').textContent='0';
    $('#stats').innerHTML='<div class="empty">载入投影后显示</div>';
    $('#selStatus').innerHTML='点画布里的方块开始选择';
    thumbToken++;thumbQueue=[];
    showProgress(0,'准备分块加载…');
    var t0=performance.now();
    renderer.setModel(m,function(p){showProgress(p,'分块加载 '+p+'%');},function(info){
      hideProgress();exitBusy();                 // v80：分块加载完成（或瞬时完成）后解锁
      $('#sVerts').textContent=fmt(info.verts);$('#mFaces').textContent=fmt(info.faces||0);
      updateLayerHint();
      buildStats(m);                  
      toast('加载完成 '+fmt(info.faces||0)+' 个面 · '+(info.chunks||0)+' 块 · '+
            (performance.now()-t0).toFixed(0)+'ms','ok');
      if(window.LiteSave&&LiteSave.onModelLoaded)LiteSave.onModelLoaded(m,fname);
    });
  }

  


  function applyLayer(gap){
    if(!model)return;
    if(Math.abs((renderer.layerGap||0)-gap)<1e-6)return;
    enterBusy('正在分层重建…');                  // v80：分层重建期间锁屏
    showProgress(0,gap>0?'正在按层重新渲染…':'正在恢复原状…',true);
    renderer.setExplode(gap,
      function(p){showProgress(p,gap>0?'分层重建 '+p+'%':'重建网格 '+p+'%');},
      function(info){
        hideProgress();exitBusy();
        if(info){$('#sVerts').textContent=fmt(info.verts);$('#mFaces').textContent=fmt(info.faces||0);}
        toast(gap>0?('已分层：每层间距 '+gap.toFixed(1)+' 格，方块全部可见'):'已退出分层','ok');
      });
  }

   
  function setTool(t){
    if(t==='move'){toast('移动工具暂未开放（与拾木空间一致）','err');return;}
    tool=t;setToolUI();
    if(t==='explode'){
      $('#explodeBar').classList.remove('hidden');
      applyLayer(+$('#exRange').value);
    }else{
      $('#explodeBar').classList.add('hidden');
      applyLayer(0);
    }
    if(t!=='box')boxSel=null;
    if(t!=='measure')measure=null;
    refreshOverlay();
    updateToolBlocks();
  }
  function setToolUI(){
    $$('#toolSaddle .tool').forEach(function(b){b.classList.toggle('on',b.dataset.tool===tool);});
    var names={select:'选择',box:'框选选区',measure:'测量距离',transform:'镜像旋转',explode:'分层查看',move:'移动'};
    $('#toolName').textContent=names[tool]||tool;
  }
  function updateToolBlocks(){
    $('#boxBlock').classList.toggle('hidden',tool!=='box');
    $('#measureBlock').classList.toggle('hidden',tool!=='measure');
    $('#transformBlock').classList.toggle('hidden',tool!=='transform');
  }

   
  function onCanvasPick(hit){
    if(renderer.building){toast('正在分块加载，完成后再操作','err');return;}
    if(tool==='explode'||tool==='transform'||tool==='move'){
      toast('当前工具为只读查看，切回「选择」可编辑','err');return;
    }
    if(!hit){
      if(tool==='select'){selection.clear();renderer.setSelected(null);hideSelPanel();refreshOverlay();}
      return;
    }
    if(tool==='select'){
      var additive=window.__ctrlDown;
      if(!additive)selection.clear();
      if(additive&&selection.has(hit.key))selection.delete(hit.key);
      else selection.set(hit.key,{x:hit.x,y:hit.y,z:hit.z,pid:hit.pid});
      renderer.setSelected(additive?null:hit);
      if(!additive)showSelPanel(hit);else hideSelPanel();
      refreshOverlay();updateSelStatus();
    }else if(tool==='box'){
      if(!boxSel||boxSel.a&&boxSel.b){boxSel={a:{x:hit.x,y:hit.y,z:hit.z},b:null,keys:new Set()};}
      else{boxSel.b={x:hit.x,y:hit.y,z:hit.z};computeBoxKeys();}
      updateBoxUI();refreshOverlay();
    }else if(tool==='measure'){
      if(!measure||(measure.a&&measure.b))measure={a:[hit.x,hit.y,hit.z],b:null};
      else measure.b=[hit.x,hit.y,hit.z];
      updateMeasureUI();refreshOverlay();
    }
  }
  function refreshOverlay(){
    var boxes=[];
     
    var n=0;selection.forEach(function(v){
      if(n++>=120)return;
      boxes.push({lo:[v.x,v.y,v.z],hi:[v.x,v.y,v.z],color:[0.36,0.72,1],pad:0.03});
    });
    if(boxSel&&boxSel.a&&boxSel.b){
      var a=boxSel.a,b=boxSel.b;
      boxes.push({lo:[Math.min(a.x,b.x),Math.min(a.y,b.y),Math.min(a.z,b.z)],
                  hi:[Math.max(a.x,b.x),Math.max(a.y,b.y),Math.max(a.z,b.z)],
                  color:[0.98,0.62,0.12],pad:0.06});
    }
    renderer.setOverlay(boxes,measure&&measure.a&&measure.b?measure:null);
  }

   
  function updateSelStatus(){
    var n=selection.size;
    if(!n){$('#selStatus').innerHTML='点画布里的方块开始选择';return;}
    var first=null;selection.forEach(function(v){if(!first)first=v;});
    var d=dims(),pid=model.voxels.get(keyOf(first.x,first.y,first.z,d.sz,d.sx));
    var id=pid===undefined?'—':String(model.palette[pid]||'—');
    $('#selStatus').innerHTML='<b>'+n+'</b> 块已选 · 代表坐标 X '+first.x+' Y '+first.y+' Z '+first.z+
      '<br>代表方块：'+esc(N.zh(id))+' <span style="color:var(--muted)">'+esc(id)+'</span>';
  }
  function computeBoxKeys(){
    if(!boxSel||!boxSel.a||!boxSel.b||!model)return;
    var a=boxSel.a,b=boxSel.b,d=dims(),s=new Set();
    for(var y=Math.min(a.y,b.y);y<=Math.max(a.y,b.y);y++)
      for(var z=Math.min(a.z,b.z);z<=Math.max(a.z,b.z);z++)
        for(var x=Math.min(a.x,b.x);x<=Math.max(a.x,b.x);x++){
          var k=keyOf(x,y,z,d.sz,d.sx);
          if(model.voxels.has(k))s.add(k);
        }
    boxSel.keys=s;
  }
  function updateBoxUI(){
    if(!boxSel||!boxSel.a){$('#boxFirst').textContent='待定';$('#boxLast').textContent='待定';$('#boxCount').textContent='0';return;}
    $('#boxFirst').textContent=boxSel.a.x+', '+boxSel.a.y+', '+boxSel.a.z;
    $('#boxLast').textContent=boxSel.b?(boxSel.b.x+', '+boxSel.b.y+', '+boxSel.b.z):'再点末块';
    $('#boxCount').textContent=fmt(boxSel.keys?boxSel.keys.size:0);
  }
  function updateMeasureUI(){
    var a=measure&&measure.a,b=measure&&measure.b;
    $('#mA').textContent=a?a.join(', '):'待取';
    $('#mB').textContent=b?b.join(', '):(a?'再点 B 点':'待取');
    if(a&&b){
      var dx=Math.abs(a[0]-b[0]),dy=Math.abs(a[1]-b[1]),dz=Math.abs(a[2]-b[2]);
      $('#mSpan').textContent=(dx+1)+' × '+(dy+1)+' × '+(dz+1);
      $('#mGap').textContent=Math.max(0,dx-1)+' × '+Math.max(0,dy-1)+' × '+Math.max(0,dz-1);
    }else{$('#mSpan').textContent='—';$('#mGap').textContent='—';}
  }

  function extendSelection(mode){
    if(!model||!selection.size){toast('请先选中至少一个方块','err');return;}
    var d=dims(),base=null;
    if(mode==='mat'){
      var f=null;selection.forEach(function(v){if(!f)f=v;});
      var fk=keyOf(f.x,f.y,f.z,d.sz,d.sx);
      base=baseOf(model.palette[model.voxels.get(fk)]);
    }
    var layer=mode==='y'?Array.from(selection.values())[0].y:-1;
    var add=[];
    if(mode==='conn'){
       
      var seed=Array.from(selection.keys()),seen=new Set(selection.keys()),q=seed.slice();
      var basePid=model.voxels.get(seed[0]);
      while(q.length&&add.length<60000){
        var k=q.pop(),p=decodeKey(k,d.sx,d.sz);
        for(var n=0;n<6;n++){
          var nx=p.x+[1,-1,0,0,0,0][n],ny=p.y+[0,0,1,-1,0,0][n],nz=p.z+[0,0,0,0,1,-1][n];
          if(nx<0||ny<0||nz<0||nx>=d.sx||ny>=d.sy||nz>=d.sz)continue;
          var nk=keyOf(nx,ny,nz,d.sz,d.sx);
          if(seen.has(nk)||!model.voxels.has(nk))continue;
          if(model.voxels.get(nk)!==basePid)continue;
          seen.add(nk);q.push(nk);add.push({x:nx,y:ny,z:nz,key:nk});
        }
      }
    }else{
      model.voxels.forEach(function(pid,k){
        if(selection.has(k))return;
        var p=decodeKey(k,d.sx,d.sz);
        if(mode==='mat'&&baseOf(model.palette[pid])!==base)return;
        if(mode==='y'&&p.y!==layer)return;
        add.push({x:p.x,y:p.y,z:p.z,key:k});
      });
    }
    add.forEach(function(v){selection.set(v.key,{x:v.x,y:v.y,z:v.z});});
    refreshOverlay();updateSelStatus();
    toast('已扩展选择 +'+fmt(add.length)+' 块（共 '+fmt(selection.size)+'）','ok');
  }

   
  function ensurePid(id){
    for(var i=0;i<model.palette.length;i++){
      var s=String(model.palette[i]);
      if(s===id||s==='minecraft:'+id)return i;
    }
    model.palette.push('minecraft:'+id);
    return model.palette.length-1;
  }
  function inverseOf(changes){
    if(!model)return [];
    var d=dims();
    return changes.map(function(c){
      var k=keyOf(c.x,c.y,c.z,d.sz,d.sx),p=model.voxels.get(k);
      return {x:c.x,y:c.y,z:c.z,pid:(p===undefined?-1:p)};
    });
  }
  function pushHistory(item){
    history.push(item);if(history.length>12)history.shift();future=[];updateHistoryUI();
  }
  function updateHistoryUI(){
    $('#undoBtn').style.opacity=history.length?'1':'.42';
    $('#redoBtn').style.opacity=future.length?'1':'.42';
  }
  

  var statsTimer=0;
  function scheduleStatsLight(){
    clearTimeout(statsTimer);
    statsTimer=setTimeout(function(){
      if(window.__liteFastEdit||!model)return;
      buildStats(model);refreshCounts();
    },1200);
  }
  function refreshAfterEdit(info){
    if(window.__liteFastEdit){
      if(model){var b=$('#sBlocks');if(b)b.textContent=fmt(model.voxels.size);
                var f2=$('#mFaces');if(f2&&info&&info.faces)f2.textContent=fmt(info.faces||0);}
      scheduleStatsLight();
      return;
    }
    if(info){$('#sVerts').textContent=fmt(info.verts);$('#mFaces').textContent=fmt(info.faces||0);}
    else{$('#sVerts').textContent=fmt(renderer.totalVerts+renderer.alphaVerts+
                                      renderer.ovCount+renderer.ovACount);}
    buildStats(model);refreshCounts();updateLayerHint();
    if(renderer.selected)showSelPanel(renderer.selected);
    refreshOverlay();updateSelStatus();
  }
  // v80：只有大批量改动才需要锁屏；创造模式单块放置/破坏不能锁，否则操作被吞。
  var HEAVY_CHANGES=1200;
  function applyChanges(changes,label,undo){
    if(!model||!changes.length){toast('没有需要修改的方块','err');return;}
    var inv=undo||inverseOf(changes);
    pushHistory({kind:'changes',undo:inv,label:label});
    var heavy=changes.length>HEAVY_CHANGES;
    if(heavy)enterBusy('正在应用修改…');         // v80：大批量替换期间锁屏
    var res=renderer.replaceVoxels(changes,
      function(p){showProgress(p,'应用 '+p+'%');},
      function(info){hideProgress();if(heavy)exitBusy();refreshAfterEdit(info);});
    if(res.mode==='instant'){hideProgress();if(heavy)exitBusy();refreshAfterEdit(null);}
    else showProgress(0,'正在分块应用…');
     
    if(!(window.__liteFastEdit&&changes.length<=16))
      toast(label+' '+fmt(changes.length)+' 个方块','ok');
  }
  function undo(){
    if(!history.length){toast('没有可撤销的操作','err');return;}
    var it=history.pop();future.push(it);
    if(it.kind==='changes'){
      var heavyU=it.undo.length>HEAVY_CHANGES;
      if(heavyU)enterBusy('正在撤销…');          // v80：大批量撤销期间锁屏
      var redo=inverseOf(it.undo);
      it.redo=redo;
      var r=renderer.replaceVoxels(it.undo,
        function(p){showProgress(p,'撤销 '+p+'%');},
        function(info){hideProgress();if(heavyU)exitBusy();refreshAfterEdit(info);});
      if(r.mode==='instant'){hideProgress();if(heavyU)exitBusy();refreshAfterEdit(null);}
    }else if(it.kind==='transform'){
      applyTransform(it.inverse,true);
    }
    updateHistoryUI();toast('已撤销：'+(it.label||'操作'),'ok');
  }
  function redo(){
    if(!future.length){toast('没有可重做的操作','err');return;}
    var it=future.pop();history.push(it);
    if(it.kind==='changes'&&it.redo){
      var heavyR=it.redo.length>HEAVY_CHANGES;
      if(heavyR)enterBusy('正在重做…');          // v80：大批量重做期间锁屏
      var rr=renderer.replaceVoxels(it.redo,
        function(p){showProgress(p,'重做 '+p+'%');},
        function(info){hideProgress();if(heavyR)exitBusy();refreshAfterEdit(info);});
      if(rr.mode==='instant'){hideProgress();if(heavyR)exitBusy();refreshAfterEdit(null);}
    }else if(it.kind==='transform'){applyTransform(it.kind2,true);}
    updateHistoryUI();toast('已重做：'+(it.label||'操作'),'ok');
  }
  function deleteSelection(){
    if(!selection.size){toast('请先选中方块','err');return;}
    var d=dims(),changes=[];
    selection.forEach(function(v){
      changes.push({x:v.x,y:v.y,z:v.z,pid:-1});
    });
    var label='删除选中';
    confirmModal('确认删除方块','将删除当前选中的 '+fmt(changes.length)+' 个方块，并清空选区。',function(){
      applyChanges(changes,label);selection.clear();renderer.setSelected(null);
      hideSelPanel();refreshOverlay();updateSelStatus();
    });
  }
  function replaceSelection(mode){
    if(!model)return;
    if(mode==='one'){
      var h=renderer.selected;
      if(!h){toast('请先单击选中一个方块','err');return;}
      openSelector({mode:'one',hit:h});
    }else if(mode==='all'){
      if(!selection.size){toast('请先选中一个方块','err');return;}
      var d=dims(),f=null;selection.forEach(function(v){if(!f)f=v;});
      var pid=model.voxels.get(keyOf(f.x,f.y,f.z,d.sz,d.sx));
      openSelector({mode:'all',base:baseOf(model.palette[pid])});
    }else if(mode==='box'){
      if(!boxSel||!boxSel.keys||!boxSel.keys.size){toast('请先框选区域','err');return;}
      openSelector({mode:'box',keys:Array.from(boxSel.keys)});
    }else if(mode==='material'){
       
      return;
    }
  }
   
  function doReplace(ctx,blockId){
    

    var isDouble=(blockId!=='__air__'&&DOUBLE_RE.test(baseOf(blockId)));
    var d=dims(),pid=blockId==='__air__'?-1:(isDouble?-1:ensurePid(blockId)),changes=[];
    if(ctx.mode==='one'){
      changes.push({x:ctx.hit.x,y:ctx.hit.y,z:ctx.hit.z,pid:pid});
    }else if(ctx.mode==='all'){
      var base=ctx.base;
      model.voxels.forEach(function(old,k){
        if(old===undefined||old<0||baseOf(model.palette[old])!==base)return;
        var p=decodeKey(k,d.sx,d.sz);changes.push({x:p.x,y:p.y,z:p.z,pid:pid});
      });
    }else if(ctx.mode==='box'){
      ctx.keys.forEach(function(k){
        if(!model.voxels.has(k))return;
        var p=decodeKey(k,d.sx,d.sz);changes.push({x:p.x,y:p.y,z:p.z,pid:pid});
      });
    }
    



    var deco=baseOf(blockId),isAttach=(blockId!=='__air__'&&ATTACH_RE.test(deco));
    if(isAttach){
      var cseen={};
      changes=changes.map(function(c){
        var k=keyOf(c.x,c.y,c.z,d.sz,d.sx),old=model.voxels.get(k);
        var host=(old===undefined||old<0)?'air':baseOf(model.palette[old]);
        var comp=host+'+'+deco;
        if(cseen[comp]===undefined)cseen[comp]=ensurePid(comp);
        return {x:c.x,y:c.y,z:c.z,pid:cseen[comp]};
      });
    }
    



    var label=isAttach?'贴附':'替换';
    if(!isAttach && isDouble){
      var lowerPid=ensurePid(blockId+'[half=lower]');
      var upperPid=ensurePid(blockId+'[half=upper]');
      if(!model.props)model.props={};
      model.props[lowerPid]={half:'lower'};
      model.props[upperPid]={half:'upper'};
      var seen=Object.create(null),ext=[],occupied=0,topEdge=0;
      for(var ci=0;ci<changes.length;ci++){
        var c=changes[ci],k=keyOf(c.x,c.y,c.z,d.sz,d.sx);
        if(seen[k])continue;                  
        if(c.y+1>=d.sy){topEdge++;continue;} 
        seen[k]=1;
        var uk=keyOf(c.x,c.y+1,c.z,d.sz,d.sx);
        if(!seen[uk]&&model.voxels.has(uk)&&model.voxels.get(uk)>=0)occupied++;
        seen[uk]=1;
        ext.push({x:c.x,y:c.y,z:c.z,pid:lowerPid});
        ext.push({x:c.x,y:c.y+1,z:c.z,pid:upperPid});
      }
      if(!ext.length){toast('所选位置位于投影顶层，放不下两格方块','err');return;}
      changes=ext;
      label='替换（含上半格）';
      if(occupied||topEdge){
        var hint='「'+N.zh(blockId)+'」是两格方块，需要同时占用上方一格。';
        if(occupied)hint+='有 <b>'+fmt(occupied)+'</b> 处上方已有方块，将被覆盖。';
        if(topEdge)hint+='有 '+fmt(topEdge)+' 处位于投影顶层，已跳过。';
        hint+='是否继续？';
        confirmModal('确认两格替换',hint,function(){applyChanges(changes,label,null);});
        return;
      }
    }
    if(!changes.length){toast('没有找到可替换的方块','err');return;}
    applyChanges(changes,label,null);
  }

   
  function setVisibility(mode){
    if(!model)return;
    visMode=mode;
    var keys=null;
    if(mode==='hidden'||mode==='only'){
      keys=new Set(selection.keys());
      if(boxSel&&boxSel.keys&&boxSel.keys.size)boxSel.keys.forEach(function(k){keys.add(k);});
      if(!keys.size){toast('请先选中或框选方块','err');return;}
    }
    var f={mode:mode,keys:keys,layer:renderer.curLayer};
    renderer.setVisibleFilter(f);
    var layer=renderer.curLayer,single=renderer.singleLayer,slice=renderer.sliceMode;
    enterBusy('正在更新显示…');                  // v80：显隐重建期间锁屏
    var res=renderer.rebuild(function(p){showProgress(p,'更新显示 '+p+'%');},function(info){
      hideProgress();exitBusy();
      renderer.curLayer=layer;renderer.singleLayer=single;renderer.sliceMode=slice;
      refreshAfterEdit(info);
      var names={all:'已恢复全部显示',hidden:'已隐藏选中',only:'只显示选中',
                 layer:'只看当前层',toLayer:'显示到当前层'};
      toast(names[mode]||'已更新显示','ok');
    });
    showProgress(0,'正在更新显示…');
  }

   
  function transformCoord(x,y,z,kind,d){
    switch(kind){
      case 'mx':return [d.sx-1-x,y,z];
      case 'my':return [x,d.sy-1-y,z];
      case 'mz':return [x,y,d.sz-1-z];
      case 'r90':return [d.sz-1-z,y,x];
      case 'r180':return [d.sx-1-x,y,d.sz-1-z];
      case 'r270':return [z,y,d.sx-1-x];
    }
    return [x,y,z];
  }
  var INV={mx:'mx',my:'my',mz:'mz',r90:'r270',r180:'r180',r270:'r90'};
  var TFNAME={mx:'沿 X 镜像',my:'沿 Y 镜像',mz:'沿 Z 镜像',
              r90:'旋转 90°',r180:'旋转 180°',r270:'旋转 270°'};
  function buildTransformChanges(kind){
    var d=dims(),sync=(kind==='r90'||kind==='r270'),clear=[],fill=[];
    model.voxels.forEach(function(pid,k){
      var p=decodeKey(k,d.sx,d.sz);clear.push({x:p.x,y:p.y,z:p.z,pid:-1});
      var q=transformCoord(p.x,p.y,p.z,kind,d);
      fill.push({x:q[0],y:q[1],z:q[2],pid:pid});
    });
    

    if(sync){
      fill=fill.filter(function(c){return c.x>=0&&c.z>=0&&c.x<d.sx&&c.z<d.sz;});
    }
    return clear.concat(fill);
  }
  function applyTransform(kind,isHistory){
    enterBusy('正在结构变换…');                  // v80：镜像/旋转期间锁屏
    var changes=buildTransformChanges(kind);
    if(!isHistory)pushHistory({kind:'transform',kind2:kind,inverse:INV[kind],label:TFNAME[kind]});
    var res=renderer.replaceVoxels(changes,
      function(p){showProgress(p,'结构变换 '+p+'%');},
      function(info){hideProgress();exitBusy();refreshAfterEdit(info);
        toast(TFNAME[kind]+' 完成（'+fmt(model.voxels.size)+' 块）','ok');});
    if(res.mode==='instant'){hideProgress();exitBusy();refreshAfterEdit(null);}
    else showProgress(0,'正在分块变换…');
  }
  function requestTransform(kind){
    if(!model){toast('请先载入投影','err');return;}
    confirmModal('确认结构变换','将重排整个投影的方块坐标：<b>'+TFNAME[kind]+'</b>。执行后可用 Ctrl+Z 撤销。',
      function(){applyTransform(kind,false);});
  }

   
  function confirmModal(title,hint,cb){
    $('#cfTitle').textContent=title;$('#cfHint').innerHTML=hint;
    confirmCb=cb;$('#confirmModal').classList.remove('hidden');
  }
  function closeConfirm(){$('#confirmModal').classList.add('hidden');confirmCb=null;}
  $('#cfClose').addEventListener('click',closeConfirm);
  $('#cfCancel').addEventListener('click',closeConfirm);
  $('#cfOk').addEventListener('click',function(){var c=confirmCb;closeConfirm();if(c)c();});

   
  function refreshCounts(){
    if(!model)return;
    var types=new Set();
    model.voxels.forEach(function(pid){
      if(pid===undefined||pid<0)return;
      types.add(baseOf(model.palette[pid]));
    });
    $('#sBlocks').textContent=fmt(model.voxels.size);
    $('#sTypes').textContent=fmt(types.size);
  }
  function representativeUV(base){
     
    if(!model)return null;
    var pid=-1;
    for(var i=0;i<model.palette.length;i++){
      if(baseOf(model.palette[i])===base){pid=i;break;}
    }
    if(pid<0||!renderer.geoms||!renderer.geoms[pid])return null;
    var els=renderer.geoms[pid];
    for(var pass=0;pass<2;pass++){
      for(var e=0;e<els.length;e++){
        for(var f=0;f<6;f++){
          if(pass===0&&f!==2)continue;
          var fd=els[e][6+f];
          if(fd&&fd[2]>fd[0]&&fd[3]>fd[1])return [fd[0],fd[1],fd[2],fd[3]];
        }
      }
    }
    return null;
  }
  function buildStats(m){
    var cnt=new Map(),total=0;
    m.voxels.forEach(function(pid){
      if(pid===undefined||pid<0)return;
      var b=baseOf(m.palette[pid]);cnt.set(b,(cnt.get(b)||0)+1);total++;
    });
    matRows=Array.from(cnt).map(function(x){
      return {base:x[0],cn:N.zh(x[0]),count:x[1],pct:total?x[1]/total*100:0};
    });
    renderMatList();
     
    queueThumbs();
  }
  function groupOf(r){
    if(matGroup==='main')return r.pct>=5;
    if(matGroup==='second')return r.pct>=0.5&&r.pct<5;
    if(matGroup==='part')return r.pct<0.5;
    return true;
  }
  function renderMatList(){
    var q=matQuery.trim().toLowerCase();
    var rows=matRows.filter(function(r){
      if(!groupOf(r))return false;
      if(q&&r.cn.toLowerCase().indexOf(q)<0&&r.base.toLowerCase().indexOf(q)<0)return false;
      return true;
    });
    if(matSort==='name')rows.sort(function(a,b){return a.cn.localeCompare(b.cn,'zh-CN');});
    else rows.sort(function(a,b){return b.count-a.count;});
    rows=rows.slice(0,60);
    var html='',lastGroup=null;
    if(matGroup==='all'&&rows.length){
       
      rows.forEach(function(r){
        var g=r.pct>=5?'主料':(r.pct>=0.5?'次料':'零件');
        if(g!==lastGroup){html+='<div class="mgroup">'+g+'</div>';lastGroup=g;}
        html+=matRowHTML(r);
      });
    }else rows.forEach(function(r){html+=matRowHTML(r);});
    $('#stats').innerHTML=html||'<div class="empty">没有匹配的材质</div>';
    $('#matChecked').textContent='已核对 '+matChecked.size+' 项';
     
    queueThumbs();
  }
  function matRowHTML(r){
    var on=matChecked.has(r.base);
    return '<div class="stat-row clickable" data-base="'+esc(r.base)+'" title="点击高亮画布同类方块">'+
      '<span class="mchk'+(on?' on':'')+'" data-chk="'+esc(r.base)+'"></span>'+
      '<span class="mthumb" data-thumb="'+esc(r.base)+'"></span>'+
      '<span class="sname"><b>'+esc(r.cn)+'</b><small>'+esc(r.base)+'</small></span>'+
      '<span class="sb"><i style="width:'+Math.max(2,Math.min(100,r.pct*3))+'%"></i></span>'+
      '<span class="sc">'+fmt(r.count)+'</span><span class="srep">替换</span></div>';
  }
   
  function drawThumb(cv,uv,topUV,tint){
    if(!atlasImg||!atlasImg.naturalWidth||!uv)return false;
    var g=cv.getContext('2d'),S=cv.width,W=atlasImg.naturalWidth,H=atlasImg.naturalHeight;
    g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,S,S);
    g.imageSmoothingEnabled=true;
    if(g.imageSmoothingQuality!==undefined)g.imageSmoothingQuality='high';
    var sc=S/32;
    function crop(u){return {sx:Math.floor(u[0]*W),sy:Math.floor(u[1]*H),
      sw:Math.max(2,Math.floor((u[2]-u[0])*W)),sh:Math.max(2,Math.floor((u[3]-u[1])*H))};}
    var side=crop(uv),top=topUV?crop(topUV):side;
    function ex(p){var dx=p[0]-16,dy=p[1]-16,l=Math.sqrt(dx*dx+dy*dy)||1,k=.7;
      return [(p[0]+dx/l*k)*sc,(p[1]+dy/l*k)*sc];}
    function face(src,p00,p10,p01){
      var a=(p10[0]-p00[0])/src.sw,b=(p10[1]-p00[1])/src.sw;
      var c=(p01[0]-p00[0])/src.sh,d=(p01[1]-p00[1])/src.sh;
      g.setTransform(a,b,c,d,p00[0],p00[1]);
      try{g.drawImage(atlasImg,src.sx,src.sy,src.sw,src.sh,0,0,src.sw,src.sh);}catch(e){}
      g.setTransform(1,0,0,1,0,0);
    }
    face(side,ex([2,9]),ex([16,16]),ex([2,23]));
    face(side,ex([16,16]),ex([30,9]),ex([16,30]));
    face(top,ex([16,2]),ex([30,9]),ex([2,9]));
    if(tint){g.save();g.globalCompositeOperation='source-atop';
      g.fillStyle=tint;g.fillRect(0,0,S,S);g.restore();}
    return true;
  }
  function queueThumbs(){
    if(!model)return;
    var token=thumbToken;
    var els=$$('#stats .mthumb');
    var todo=[];
    els.forEach(function(el){
      if(el.firstChild)return;
      if(el.dataset.thumb)todo.push(el);
    });
    if(!todo.length)return;
    thumbQueue=todo;
    var idle=globalThis.requestIdleCallback||function(fn){return setTimeout(function(){fn({timeRemaining:function(){return 8;},didTimeout:true});},16);};
    function batch(deadline){
      if(token!==thumbToken)return;
      if(!atlasImg||!atlasImg.naturalWidth){setTimeout(function(){batch(deadline);},120);return;}
      var n=0;
      while(thumbQueue.length&&n<4){
        var el=thumbQueue.shift();n++;
        if(el.firstChild||!el.isConnected)continue;
        var uv=representativeUV(el.dataset.thumb)||bsRepUV(el.dataset.thumb);
        var cv=document.createElement('canvas');cv.width=40;cv.height=40;
        if(drawThumb(cv,uv,bsTopUV(el.dataset.thumb),thumbTint(el.dataset.thumb)))el.appendChild(cv);
      }
      if(thumbQueue.length)idle(batch,{timeout:240});
    }
    idle(batch,{timeout:240});
  }

   
  function thumbTint(base){
    return /(^|:)redstone_wire$/.test(String(base||''))?'rgba(214,48,32,.78)':null;
  }
  var BS_ALIAS={water:'water_still',lava:'lava_still',bubble_column:'water_still',
    grass:'short_grass',tall_grass:'tall_grass_bottom',sunflower:'sunflower_front',
    large_fern:'large_fern_bottom',glass_pane:'glass',campfire:'campfire_log',
    redstone_wire:'redstone_dust_dot',quartz_block:'quartz_block_top',
    cobblestone_wall:'cobblestone',mossy_cobblestone_wall:'mossy_cobblestone',
    andesite_wall:'andesite',stone_brick_wall:'stone_bricks',
    deepslate_brick_wall:'deepslate_bricks',blackstone_wall:'blackstone',
    nether_brick_fence:'nether_bricks',iron_bars:'iron_block',
    chain:'chain',lantern:'lantern'};
  function bsMaterial(base){
    var b=String(base||'');
    if(BS_ALIAS[b])return BS_ALIAS[b];
    if(T(b))return b;
    var suf=['_stairs','_slab','_wall','_fence_gate','_fence','_button','_pressure_plate',
      '_trapdoor','_door_bottom','_door_top','_door','_hanging_sign','_sign',
      '_sapling','_leaves','_log','_wood','_planks','_bricks','_brick','_block','_tile'];
    for(var i=0;i<suf.length;i++){
      if(b.slice(-suf[i].length)===suf[i]){
        var stem=b.slice(0,-suf[i].length);
        if(!stem)continue;
        if(BS_ALIAS[stem])return BS_ALIAS[stem];
        if(T(stem))return stem;
        var woodMap={spruce:'spruce_planks',birch:'birch_planks',jungle:'jungle_planks',
          acacia:'acacia_planks','dark_oak':'dark_oak_planks',oak:'oak_planks',
          cherry:'cherry_planks',mangrove:'mangrove_planks',crimson:'crimson_planks',
          warped:'warped_planks',bamboo:'bamboo_planks'};
        if(woodMap[stem])return woodMap[stem];
        if(T(stem+'_planks'))return stem+'_planks';
      }
    }
    return null;
  }
  function T(k){var T=globalThis.LITE_BLOCKS&&globalThis.LITE_BLOCKS.tiles;return T&&T[k]?T[k]:null;}
  function bsRepUV(base){
    var mat=bsMaterial(base);if(!mat)return null;
    var c=[mat,mat+'_side',mat+'_top'];
    if(/^(grass_block|mycelium|podzol|dirt|coarse_dirt|rooted_dirt|dirt_path|farmland)$/.test(mat))
      c=[mat+'_side',mat+'_top',mat];
    if(BS_ALIAS[base]&&/^(water_still|lava_still|short_grass|tall_grass_bottom|sunflower_front|large_fern_bottom|glass|redstone_dust_dot)$/.test(mat))
      c=[mat];
    for(var i=0;i<c.length;i++)if(T(c[i]))return T(c[i]);
    return null;
  }
  function bsTopUV(base){
    var mat=bsMaterial(base);if(!mat)return null;
    if(BS_ALIAS[base]&&!/^(grass_block|mycelium|podzol|dirt|coarse_dirt|rooted_dirt)$/.test(base))return null;
    return T(mat+'_top')||null;
  }
  var biQueue=[],biToken=0;
  function queueBiThumbs(){
    var todo=[];
    $$('#bsGrid .bi[data-bi]').forEach(function(el){if(!el.firstChild)todo.push(el);});
    if(!todo.length)return;
    biQueue=todo;var token=++biToken;
    var idle=globalThis.requestIdleCallback||function(fn){return setTimeout(function(){
      fn({timeRemaining:function(){return 8;},didTimeout:true});},16);};
    function batch(deadline){
      if(token!==biToken)return;
      if(!atlasImg||!atlasImg.naturalWidth){setTimeout(function(){batch(deadline);},120);return;}
      var n=0;
      while(biQueue.length&&n<12){
        var el=biQueue.shift();n++;
        if(el.firstChild||!el.isConnected)continue;
        var uv=bsRepUV(el.dataset.bi)||representativeUV(el.dataset.bi);
        var cv=document.createElement('canvas');cv.width=40;cv.height=40;
        if(drawThumb(cv,uv,bsTopUV(el.dataset.bi),
                     thumbTint(el.dataset.bi)))el.appendChild(cv);
      }
      if(biQueue.length)idle(batch,{timeout:240});
    }
    idle(batch,{timeout:240});
  }

   
  function showSelPanel(hit){
    if(!model||!hit)return;
    var id=String(model.palette[hit.pid]||'—'),props=N.propsText(id);
    $('#selName').textContent=N.zh(id);$('#selId').textContent=id;
    $('#selMeta').textContent='坐标  X '+hit.x+' · Y '+hit.y+' · Z '+hit.z+
      (props?'\n状态  '+props:'');
    $('#selPanel').classList.remove('hidden');
  }
  function hideSelPanel(){var p=$('#selPanel');if(p)p.classList.add('hidden');}
  $('#selClose').addEventListener('click',function(){
    renderer.setSelected(null);selection.clear();hideSelPanel();refreshOverlay();updateSelStatus();});
  $('#selReplace').addEventListener('click',function(){replaceSelection('one');});
  $('#selReplaceAll').addEventListener('click',function(){replaceSelection('all');});

   
  var CATS={
    redstone:/redstone|piston|observer|hopper|dispenser|dropper|lever|button|pressure_plate|comparator|repeater|tripwire|daylight_detector|target_block|note_block|jukebox|bell|sculk/,
    colored:/^(white|orange|magenta|light_blue|yellow|lime|pink|gray|light_gray|cyan|purple|blue|brown|green|red|black)_|wool|concrete|stained_glass|terracotta|glazed|candle|banner|bed|shulker_box/,
    natural:/stone|dirt|grass|sand|gravel|log|wood|leaves|ore|ice|snow|water|lava|nylium|deepslate|tuff|calcite|amethyst|moss|clay|mud|bamboo|cactus|vine|sapling|mushroom|coral|prismarine|obsidian|basalt|blackstone|netherrack|soul_|podzol|mycelium|farmland|bedrock|end_stone|dripstone|root|azalea|kelp|seagrass|lily|flower|tulip|orchid|daisy|rose|poppy|peony|lilac|bluet|allium|cornflower|sunflower|spore|hanging/,
    functional:/chest|furnace|crafting|anvil|barrel|door|trapdoor|fence_gate|sign|ladder|torch|lantern|campfire|beacon|enchant|brewing|cauldron|composter|loom|grindstone|smithing|cartography|fletching|scaffolding|chain|bookshelf|table|bee|hive|honey|tnt|spawner|portal|frame|rail|minecart|boat|armor_stand|item_frame|painting|end_rod|lightning_rod|clock|compass/
  };
  function catOf(id){
    if(CATS.redstone.test(id))return 'redstone';
    if(CATS.colored.test(id))return 'colored';
    if(CATS.functional.test(id))return 'functional';
    if(CATS.natural.test(id))return 'natural';
    return 'building';
  }
  var PIN=['stone','cobblestone','stone_bricks','dirt','grass_block','sand','gravel',
    'oak_planks','spruce_planks','birch_planks','dark_oak_planks','oak_log','oak_leaves',
    'glass','white_stained_glass','white_wool','white_concrete','iron_block','gold_block',
    'diamond_block','bricks','quartz_block','smooth_stone','oak_stairs','oak_slab',
    'oak_fence','cobblestone_wall','glowstone','obsidian','water','lava','snow_block','lantern','chain'];
  function bsItems(q){
    if(q)return N.search(q,N.count);
    var raw=N.raw,out=[],seen={};
    for(var i=0;i<PIN.length;i++)if(raw[PIN[i]]){out.push([PIN[i],raw[PIN[i]]]);seen[PIN[i]]=1;}
    var all=N.all();
    for(var j=0;j<all.length;j++)if(!seen[all[j][0]])out.push(all[j]);
    return out;
  }
  function renderBsGrid(){
    var q=$('#bsSearch').value.trim(),items=bsItems(q),out=[],lim=240;
    var air='<div class="bsItem air" data-block="__air__"><span class="bi" style="background:repeating-linear-gradient(45deg,#8895ab,#8895ab 4px,#c9d2e0 4px,#c9d2e0 8px)"></span>'+
      '<span class="bt"><b>空气（移除方块）</b><small>air</small></span></div>';
    for(var i=0;i<items.length&&out.length<lim;i++){
      var id=items[i][0],cn=items[i][1];
      if(bsCat!=='all'&&catOf(id)!==bsCat)continue;
      out.push('<div class="bsItem" data-block="'+esc(id)+'">'+
        '<span class="bi" data-bi="'+esc(id)+'" style="background:rgb('+B.colorOf(id).join(',')+')"></span>'+
        '<span class="bt"><b>'+esc(cn)+'</b><small>'+esc(id)+'</small></span></div>');
    }
    if(!q&&bsCat==='all')out.unshift(air);
    $('#bsGrid').innerHTML=out.join('')||'<div class="empty" style="grid-column:1/-1">没有匹配的方块</div>';
    $('#bsCount').textContent='显示 '+out.length+' 项'+(q?' · 搜索「'+q+'」':'')+' · 共 '+N.count+' 种中文方块名';
     
    queueBiThumbs();
  }
  function openSelector(ctx){
    if(!model||renderer.building){toast('请等当前投影加载完成','err');return;}
    replaceCtx=ctx;
    var label=ctx.mode==='one'
      ? '替换选中的这个方块（坐标 '+ctx.hit.x+', '+ctx.hit.y+', '+ctx.hit.z+'）'
      : ctx.mode==='box'
        ? '把框选区域内 '+fmt(ctx.keys.length)+' 个方块替换成：'
        : '把投影里全部「'+N.zh(ctx.base)+'」（'+ctx.base+'）替换成：';
    $('#bsTitle').textContent='选择替换方块';$('#bsHint').textContent=label;
    $('#bsSearch').value='';bsCat='all';
    $$('#bsCats .bsCat').forEach(function(b){b.classList.toggle('on',b.dataset.cat==='all');});
    renderBsGrid();$('#bsModal').classList.remove('hidden');
    setTimeout(function(){$('#bsSearch').focus();},30);
  }
  function closeSelector(){$('#bsModal').classList.add('hidden');replaceCtx=null;}
  $('#bsClose').addEventListener('click',closeSelector);
  $('#bsCancel').addEventListener('click',closeSelector);
  $('#bsModal').addEventListener('click',function(e){if(e.target.id==='bsModal')closeSelector();});
  $('#bsSearch').addEventListener('input',renderBsGrid);
  $('#bsCats').addEventListener('click',function(e){
    var b=e.target.closest?e.target.closest('.bsCat'):null;if(!b)return;
    bsCat=b.dataset.cat;
    $$('#bsCats .bsCat').forEach(function(x){x.classList.toggle('on',x===b);});
    renderBsGrid();
  });
  $('#bsGrid').addEventListener('click',function(e){
    var it=e.target.closest?e.target.closest('.bsItem'):null;
    if(!it||!replaceCtx||!model)return;
    var ctx=replaceCtx,blockId=it.dataset.block;
    closeSelector();doReplace(ctx,blockId);
  });

   
  function download(blob,name){
    var a=document.createElement('a'),u=URL.createObjectURL(blob);
    a.href=u;a.download=name;document.body.appendChild(a);a.click();
    setTimeout(function(){URL.revokeObjectURL(u);a.remove();},1000);
  }
  function exportCSV(){
    if(!matRows.length){toast('暂无材质数据','err');return;}
    var lines=['方块ID,中文名,数量,占比(%)'];
    matRows.slice().sort(function(a,b){return b.count-a.count;}).forEach(function(r){
      lines.push([r.base,'"'+r.cn.replace(/"/g,'""')+'"',r.count,r.pct.toFixed(2)].join(','));
    });
    download(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}),
             (model?model.name:'投影')+'_材质清单.csv');
    toast('材质清单 CSV 已导出','ok');
  }
   
  function NBTW(){
    this.b=[];this.v=new DataView(new ArrayBuffer(8));
  }
  NBTW.prototype.u8=function(x){this.b.push(x&255);};
  NBTW.prototype.i16=function(x){this.b.push((x>>8)&255,x&255);};
  NBTW.prototype.i32=function(x){x=x|0;this.b.push((x>>>24)&255,(x>>>16)&255,(x>>>8)&255,x&255);};
  NBTW.prototype.i64=function(v){
    var b=BigInt.asUintN(64,BigInt(v));
    for(var i=7;i>=0;i--)this.b.push(Number((b>>BigInt(i*8))&255n));
  };
  NBTW.prototype.str=function(s){
    var u=new TextEncoder().encode(String(s));this.i16(u.length);
    for(var i=0;i<u.length;i++)this.b.push(u[i]);
  };
  NBTW.prototype.tag=function(t,name){
    this.u8(t);if(name!==null&&name!==undefined)this.str(name);
  };
  NBTW.prototype.end=function(){this.u8(0);};
  NBTW.prototype.compound=function(name,obj){
    this.tag(10,name);
    for(var k in obj)if(Object.prototype.hasOwnProperty.call(obj,k)){
      var v=obj[k];
      if(v&&v.__nbt)this.raw(v);
      else if(typeof v==='number'){this.tag(3,k);this.i32(v);}
      else if(typeof v==='string'){this.tag(8,k);this.str(v);}
      else if(typeof v==='bigint'){this.tag(4,k);this.i64(v);}
      else if(Array.isArray(v)&&v.__type){this.rawArr(k,v);}
      else if(v&&typeof v==='object')this.compound(k,v);
    }
    this.end();
  };
  NBTW.prototype.raw=function(v){  
    for(var i=0;i<v.__nbt.length;i++)this.b.push(v.__nbt[i]);
  };
  NBTW.prototype.rawArr=function(name,arr){
    var w=new NBTW();w.tag(arr.__type,name);
    if(arr.__type===9){w.u8(arr.__elem||10);w.i32(arr.length);}
    else w.i32(arr.length);
    for(var i=0;i<arr.length;i++){
      var e=arr[i];
      if(arr.__type===9){
        if(arr.__elem===10){
          

          var c=new NBTW();c.compound(null,e.__c||e);
          w.raw({__nbt:c.b.slice(1)});
        }else if(arr.__elem===8)w.str(e);
      }
      else if(arr.__type===11)w.i32(e);
      else if(arr.__type===12)w.i64(e);
    }
    this.raw({__nbt:w.b});
  };
  function nbtCompoundBytes(obj){var w=new NBTW();w.compound('',obj);return w.b;}
   
  function palEntry(s){
    var v=String(s||'minecraft:air');
    var vi=v.indexOf('+');if(vi>=0)v=v.substring(0,vi);    
    if(v.indexOf(':')<0)v='minecraft:'+v;
    var i=v.indexOf('['),name=v,props={};
    if(i>=0){
      name=v.substring(0,i);
      var inner=v.substring(i+1,v.lastIndexOf(']'));
      inner.split(',').forEach(function(kv){
        var j=kv.indexOf('=');if(j>0)props[kv.substring(0,j).trim()]=kv.substring(j+1).trim();
      });
    }
    return {Name:name,Properties:props?{__c:props}:{__c:{}}};
  }
  








  var LITE_MC_VERSIONS=[
    


    {v:'1.21.11',dv:4671},{v:'1.21.10',dv:4556},{v:'1.21.9',dv:4555},
    {v:'1.21.8',dv:4440},{v:'1.21.4',dv:4189},
    {v:'1.21.2',dv:4082},{v:'1.21.1',dv:3955},{v:'1.21',dv:3953},
    {v:'1.20.6',dv:3839},{v:'1.20.5',dv:3837},{v:'1.20.4',dv:3700},
    {v:'1.20.2',dv:3578},{v:'1.20.1',dv:3465},{v:'1.19.4',dv:3337},
    {v:'1.19.2',dv:3120},{v:'1.18.2',dv:2975},{v:'1.18',dv:2865},
    {v:'1.17.1',dv:2730},{v:'1.16.5',dv:2586},{v:'1.15.2',dv:2230},
    {v:'1.14.4',dv:1976},{v:'1.13.2',dv:1631}
  ];
   
  var LITE_INTRODUCED={"pale_oak_log":4189,"pale_oak_wood":4189,"stripped_pale_oak_log":4189,"stripped_pale_oak_wood":4189,"pale_oak_planks":4189,"pale_oak_stairs":4189,"pale_oak_slab":4189,"pale_oak_fence":4189,"pale_oak_fence_gate":4189,"pale_oak_door":4189,"pale_oak_trapdoor":4189,"pale_oak_pressure_plate":4189,"pale_oak_button":4189,"pale_oak_sign":4189,"pale_oak_hanging_sign":4189,"pale_oak_leaves":4189,"pale_oak_sapling":4189,"creaking_heart":4189,"pale_moss_block":4189,"pale_moss_carpet":4189,"pale_hanging_moss":4189,"resin_clump":4189,"resin_block":4189,"resin_brick":4189,"resin_brick_stairs":4189,"resin_brick_slab":4189,"resin_brick_wall":4189,"chiseled_resin_bricks":4189,"open_eyeblossom":4189,"closed_eyeblossom":4189,"crafter":3953,"trial_spawner":3953,"vault":3953,"heavy_core":3953,"copper_bulb":3953,"copper_grate":3953,"chiseled_copper":3953,"copper_door":3953,"copper_trapdoor":3953,"tuff_stairs":3953,"tuff_slab":3953,"tuff_wall":3953,"chiseled_tuff":3953,"polished_tuff":3953,"polished_tuff_stairs":3953,"polished_tuff_slab":3953,"polished_tuff_wall":3953,"tuff_bricks":3953,"tuff_brick_stairs":3953,"tuff_brick_slab":3953,"tuff_brick_wall":3953,"chiseled_tuff_bricks":3953,"cherry_log":3463,"cherry_wood":3463,"stripped_cherry_log":3463,"stripped_cherry_wood":3463,"cherry_planks":3463,"cherry_stairs":3463,"cherry_slab":3463,"cherry_fence":3463,"cherry_fence_gate":3463,"cherry_door":3463,"cherry_trapdoor":3463,"cherry_pressure_plate":3463,"cherry_button":3463,"cherry_sign":3463,"cherry_hanging_sign":3463,"cherry_leaves":3463,"cherry_sapling":3463,"pink_petals":3463,"bamboo_planks":3463,"bamboo_mosaic":3463,"bamboo_mosaic_stairs":3463,"bamboo_mosaic_slab":3463,"bamboo_stairs":3463,"bamboo_slab":3463,"bamboo_fence":3463,"bamboo_fence_gate":3463,"bamboo_door":3463,"bamboo_trapdoor":3463,"bamboo_pressure_plate":3463,"bamboo_button":3463,"bamboo_sign":3463,"bamboo_hanging_sign":3463,"bamboo_block":3463,"stripped_bamboo_block":3463,"chiseled_bookshelf":3463,"suspicious_sand":3463,"suspicious_gravel":3463,"decorated_pot":3463,"calibrated_sculk_sensor":3463,"pitcher_plant":3463,"pitcher_crop":3463,"torchflower":3463,"torchflower_crop":3463,"sniffer_egg":3463,"oak_hanging_sign":3463,"spruce_hanging_sign":3463,"birch_hanging_sign":3463,"jungle_hanging_sign":3463,"acacia_hanging_sign":3463,"dark_oak_hanging_sign":3463,"mangrove_hanging_sign":3463,"crimson_hanging_sign":3463,"warped_hanging_sign":3463,"mangrove_log":3105,"mangrove_wood":3105,"stripped_mangrove_log":3105,"stripped_mangrove_wood":3105,"mangrove_roots":3105,"muddy_mangrove_roots":3105,"mangrove_planks":3105,"mangrove_stairs":3105,"mangrove_slab":3105,"mangrove_fence":3105,"mangrove_fence_gate":3105,"mangrove_door":3105,"mangrove_trapdoor":3105,"mangrove_pressure_plate":3105,"mangrove_button":3105,"mangrove_sign":3105,"mangrove_leaves":3105,"mangrove_propagule":3105,"mud":3105,"packed_mud":3105,"mud_bricks":3105,"mud_brick_stairs":3105,"mud_brick_slab":3105,"mud_brick_wall":3105,"sculk":3105,"sculk_catalyst":3105,"sculk_shrieker":3105,"sculk_vein":3105,"sculk_sensor":2724,"froglight":3105,"ochre_froglight":3105,"pearlescent_froglight":3105,"verdant_froglight":3105,"frogspawn":3105,"reinforced_deepslate":3105,"amethyst_block":2724,"budding_amethyst":2724,"amethyst_cluster":2724,"small_amethyst_bud":2724,"medium_amethyst_bud":2724,"large_amethyst_bud":2724,"calcite":2724,"tuff":2724,"dripstone_block":2724,"pointed_dripstone":2724,"deepslate":2724,"cobbled_deepslate":2724,"chiseled_deepslate":2724,"polished_deepslate":2724,"deepslate_bricks":2724,"deepslate_tiles":2724,"cracked_deepslate_bricks":2724,"cracked_deepslate_tiles":2724,"cobbled_deepslate_stairs":2724,"cobbled_deepslate_slab":2724,"cobbled_deepslate_wall":2724,"polished_deepslate_stairs":2724,"polished_deepslate_slab":2724,"polished_deepslate_wall":2724,"deepslate_brick_stairs":2724,"deepslate_brick_slab":2724,"deepslate_brick_wall":2724,"deepslate_tile_stairs":2724,"deepslate_tile_slab":2724,"deepslate_tile_wall":2724,"copper_block":2724,"exposed_copper":2724,"weathered_copper":2724,"oxidized_copper":2724,"cut_copper":2724,"exposed_cut_copper":2724,"weathered_cut_copper":2724,"oxidized_cut_copper":2724,"cut_copper_stairs":2724,"exposed_cut_copper_stairs":2724,"weathered_cut_copper_stairs":2724,"oxidized_cut_copper_stairs":2724,"cut_copper_slab":2724,"exposed_cut_copper_slab":2724,"weathered_cut_copper_slab":2724,"oxidized_cut_copper_slab":2724,"waxed_copper_block":2724,"lightning_rod":2724,"candle":2724,"white_candle":2724,"orange_candle":2724,"magenta_candle":2724,"light_blue_candle":2724,"yellow_candle":2724,"lime_candle":2724,"pink_candle":2724,"gray_candle":2724,"light_gray_candle":2724,"cyan_candle":2724,"purple_candle":2724,"blue_candle":2724,"brown_candle":2724,"green_candle":2724,"red_candle":2724,"black_candle":2724,"tinted_glass":2724,"powder_snow":2724,"moss_block":2724,"moss_carpet":2724,"azalea":2724,"flowering_azalea":2724,"azalea_leaves":2724,"flowering_azalea_leaves":2724,"small_dripleaf":2724,"big_dripleaf":2724,"big_dripleaf_stem":2724,"spore_blossom":2724,"hanging_roots":2724,"rooted_dirt":2724,"glow_lichen":2724,"smooth_basalt":2724,"raw_iron_block":2724,"raw_copper_block":2724,"raw_gold_block":2724,"piglin_brute_spawn_egg":2578,"ancient_debris":2566,"netherite_block":2566,"crying_obsidian":2566,"respawn_anchor":2566,"lodestone":2566,"target":2566,"basalt":2566,"polished_basalt":2566,"blackstone":2566,"blackstone_stairs":2566,"blackstone_slab":2566,"blackstone_wall":2566,"polished_blackstone":2566,"polished_blackstone_stairs":2566,"polished_blackstone_slab":2566,"polished_blackstone_wall":2566,"polished_blackstone_bricks":2566,"polished_blackstone_brick_stairs":2566,"polished_blackstone_brick_slab":2566,"polished_blackstone_brick_wall":2566,"gilded_blackstone":2566,"chiseled_polished_blackstone":2566,"cracked_polished_blackstone_bricks":2566,"crimson_stem":2566,"stripped_crimson_stem":2566,"crimson_hyphae":2566,"stripped_crimson_hyphae":2566,"crimson_nylium":2566,"crimson_fungus":2566,"crimson_roots":2566,"crimson_planks":2566,"crimson_stairs":2566,"crimson_slab":2566,"crimson_fence":2566,"crimson_fence_gate":2566,"crimson_door":2566,"crimson_trapdoor":2566,"crimson_pressure_plate":2566,"crimson_button":2566,"crimson_sign":2566,"warped_stem":2566,"stripped_warped_stem":2566,"warped_hyphae":2566,"stripped_warped_hyphae":2566,"warped_nylium":2566,"warped_fungus":2566,"warped_roots":2566,"warped_planks":2566,"warped_stairs":2566,"warped_slab":2566,"warped_fence":2566,"warped_fence_gate":2566,"warped_door":2566,"warped_trapdoor":2566,"warped_pressure_plate":2566,"warped_button":2566,"warped_sign":2566,"warped_wart_block":2566,"shroomlight":2566,"weeping_vines":2566,"weeping_vines_plant":2566,"twisting_vines":2566,"twisting_vines_plant":2566,"nether_sprouts":2566,"soul_soil":2566,"soul_fire":2566,"soul_torch":2566,"soul_lantern":2566,"soul_campfire":2566,"chain":2566,"quartz_bricks":2566,"chiseled_nether_bricks":2566,"cracked_nether_bricks":2566,"bee_nest":2225,"beehive":2225,"honey_block":2225,"honeycomb_block":2225,"bamboo":1952,"bamboo_sapling":1952,"scaffolding":1952,"barrel":1952,"bell":1952,"blast_furnace":1952,"campfire":1952,"cartography_table":1952,"composter":1952,"fletching_table":1952,"grindstone":1952,"jigsaw":1952,"lantern":1952,"lectern":1952,"loom":1952,"smithing_table":1952,"smoker":1952,"stonecutter":1952,"sweet_berry_bush":1952,"cornflower":1952,"lily_of_the_valley":1952,"wither_rose":1952,"brick_wall":1952,"prismarine_wall":1952,"red_sandstone_wall":1952,"mossy_stone_brick_wall":1952,"granite_wall":1952,"stone_brick_wall":1952,"nether_brick_wall":1952,"andesite_wall":1952,"red_nether_brick_wall":1952,"sandstone_wall":1952,"end_stone_brick_wall":1952,"diorite_wall":1952,"polished_granite_stairs":1952,"smooth_red_sandstone_stairs":1952,"mossy_stone_brick_stairs":1952,"polished_diorite_stairs":1952,"mossy_cobblestone_stairs":1952,"end_stone_brick_stairs":1952,"stone_stairs":1952,"smooth_sandstone_stairs":1952,"smooth_quartz_stairs":1952,"granite_stairs":1952,"andesite_stairs":1952,"red_nether_brick_stairs":1952,"polished_andesite_stairs":1952,"diorite_stairs":1952,"polished_granite_slab":1952,"smooth_red_sandstone_slab":1952,"mossy_stone_brick_slab":1952,"polished_diorite_slab":1952,"mossy_cobblestone_slab":1952,"end_stone_brick_slab":1952,"smooth_sandstone_slab":1952,"smooth_quartz_slab":1952,"granite_slab":1952,"andesite_slab":1952,"red_nether_brick_slab":1952,"polished_andesite_slab":1952,"diorite_slab":1952,"blue_ice":1519,"conduit":1519,"dried_kelp_block":1519,"kelp":1519,"kelp_plant":1519,"seagrass":1519,"tall_seagrass":1519,"sea_pickle":1519,"turtle_egg":1519,"coral_block":1519,"tube_coral_block":1519,"brain_coral_block":1519,"bubble_coral_block":1519,"fire_coral_block":1519,"horn_coral_block":1519,"coral":1519,"tube_coral":1519,"brain_coral":1519,"bubble_coral":1519,"fire_coral":1519,"horn_coral":1519,"coral_fan":1519,"tube_coral_fan":1519,"brain_coral_fan":1519,"bubble_coral_fan":1519,"fire_coral_fan":1519,"horn_coral_fan":1519,"dead_tube_coral_block":1519,"dead_brain_coral_block":1519,"dead_bubble_coral_block":1519,"dead_fire_coral_block":1519,"dead_horn_coral_block":1519,"dead_tube_coral":1519,"dead_brain_coral":1519,"dead_bubble_coral":1519,"dead_fire_coral":1519,"dead_horn_coral":1519,"dead_tube_coral_fan":1519,"dead_brain_coral_fan":1519,"dead_bubble_coral_fan":1519,"dead_fire_coral_fan":1519,"dead_horn_coral_fan":1519,"tube_coral_wall_fan":1519,"brain_coral_wall_fan":1519,"bubble_coral_wall_fan":1519,"fire_coral_wall_fan":1519,"horn_coral_wall_fan":1519,"dead_tube_coral_wall_fan":1519,"dead_brain_coral_wall_fan":1519,"dead_bubble_coral_wall_fan":1519,"dead_fire_coral_wall_fan":1519,"dead_horn_coral_wall_fan":1519,"stripped_oak_log":1519,"stripped_spruce_log":1519,"stripped_birch_log":1519,"stripped_jungle_log":1519,"stripped_acacia_log":1519,"stripped_dark_oak_log":1519,"stripped_oak_wood":1519,"stripped_spruce_wood":1519,"stripped_birch_wood":1519,"stripped_jungle_wood":1519,"stripped_acacia_wood":1519,"stripped_dark_oak_wood":1519,"oak_wood":1519,"spruce_wood":1519,"birch_wood":1519,"jungle_wood":1519,"acacia_wood":1519,"dark_oak_wood":1519,"prismarine_stairs":1519,"prismarine_brick_stairs":1519,"dark_prismarine_stairs":1519,"prismarine_slab":1519,"prismarine_brick_slab":1519,"dark_prismarine_slab":1519};
   
  var LITE_FALLBACK={
    crafter:'dropper',trial_spawner:'spawner',vault:'chest',heavy_core:'iron_block',
    copper_bulb:'redstone_lamp',copper_door:'iron_door',copper_trapdoor:'iron_trapdoor',
    chiseled_bookshelf:'bookshelf',decorated_pot:'flower_pot',sniffer_egg:'turtle_egg',
    torchflower:'poppy',pitcher_plant:'sunflower',suspicious_sand:'sand',
    suspicious_gravel:'gravel',creaking_heart:'oak_log',short_grass:'grass',
    calibrated_sculk_sensor:'sculk_sensor',sculk_shrieker:'sculk_sensor',
    sculk_catalyst:'sculk_sensor',respawn_anchor:'glowstone',lodestone:'iron_block',
    target:'hay_block',crying_obsidian:'obsidian',netherite_block:'iron_block',
    ancient_debris:'iron_ore',bell:'gold_block',campfire:'torch',
    soul_campfire:'soul_torch',lantern:'torch',soul_lantern:'soul_torch',
    chain:'iron_bars',amethyst_block:'purple_terracotta',calcite:'white_concrete',
    tuff:'stone',dripstone_block:'stone',pointed_dripstone:'stone',deepslate:'stone',
    mud:'dirt',packed_mud:'dirt',bamboo_block:'oak_log',stripped_bamboo_block:'oak_log',
    mangrove_roots:'oak_log',honeycomb_block:'hay_block',honey_block:'hay_block',
    froglight:'glowstone',chorus_plant:'oak_log'
  };
   
  var LITE_FB_PREFIX=[
    ['stripped_pale_oak_','dark_oak_log'],['pale_oak_','dark_oak_planks'],['pale_','oak_leaves'],
    ['stripped_cherry_','oak_log'],['cherry_','oak_planks'],
    ['stripped_mangrove_','oak_log'],['mangrove_','oak_planks'],
    ['stripped_bamboo_','oak_log'],['bamboo_','oak_planks'],
    ['waxed_','iron_block'],['exposed_','iron_block'],['weathered_','iron_block'],
    ['oxidized_','iron_block'],['chiseled_copper','iron_block'],['cut_copper','iron_block'],
    ['copper_','iron_block'],['chiseled_tuff','stone_bricks'],['tuff_','stone_bricks'],
    ['resin_','orange_terracotta'],['sculk_','black_concrete'],['mud_','dirt'],
    ['amethyst_','purple_terracotta'],['budding_amethyst','purple_terracotta'],
    ['blackstone_','cobblestone'],['polished_blackstone','cobblestone'],
    ['netherite_','iron_block'],['warped_','oak_planks'],['crimson_','oak_planks'],
    ['deepslate_','stone'],['chiseled_deepslate','stone'],['calibrated_','sculk_sensor']
  ];
  function litematicVersionOf(dv){return dv<1631?4:(dv<2860?5:(dv<3837?6:7));}
  function bareName(s){
    var v=String(s||''),i=v.indexOf('[');if(i>=0)v=v.substring(0,i);
    if(v.indexOf(':')>=0)v=v.split(':').pop();
    if(v.indexOf('/')>=0)v=v.split('/').pop();
    return v;
  }
  function fallbackFor(b){
    var f=LITE_FALLBACK[b];if(f)return f;
    for(var i=0;i<LITE_FB_PREFIX.length;i++)
      if(b.indexOf(LITE_FB_PREFIX[i][0])===0)return LITE_FB_PREFIX[i][1];
    return null;
  }
  function convertForVersion(s,ver){
    var i=s.indexOf('['),name=i>=0?s.substring(0,i):s;
    var b=bareName(name),at=LITE_INTRODUCED[b];
    if(!(at>ver.dv))return s;                  
    var f=fallbackFor(b);
    return f?'minecraft:'+f:'minecraft:air';   
  }
  function needConvertCount(ver){
    if(!model)return 0;var n=0;
    for(var q=0;q<model.palette.length;q++){
      var s=String(model.palette[q]||''),i=s.indexOf('+');if(i>=0)s=s.substring(0,i);
      var b=bareName(s),at=LITE_INTRODUCED[b];
      if(at>ver.dv)n++;
    }
    return n;
  }
  

  var exportScopePref='all';
  

  function cropModelToBox(src,a,b,d,suffix){
    var x0=Math.max(0,Math.min(a.x,b.x)),x1=Math.min(d.sx-1,Math.max(a.x,b.x));
    var y0=Math.max(0,Math.min(a.y,b.y)),y1=Math.min(d.sy-1,Math.max(a.y,b.y));
    var z0=Math.max(0,Math.min(a.z,b.z)),z1=Math.min(d.sz-1,Math.max(a.z,b.z));
    var dx=x1-x0+1,dy=y1-y0+1,dz=z1-z0+1;
    if(dx<=0||dy<=0||dz<=0)return null;
    var pal=['minecraft:air'],seen={'minecraft:air':0},voxels=new Map(),n=0;
    for(var y=y0;y<=y1;y++)for(var z=z0;z<=z1;z++)for(var x=x0;x<=x1;x++){
      var pid=src.voxels.get(keyOf(x,y,z,d.sz,d.sx));
      if(pid===undefined||pid<0)continue;
      var st=String(src.palette[pid]||'minecraft:air');
      var pi=st.indexOf('+');if(pi>=0)st=st.substring(0,pi);    
      if(/^(minecraft:)?air$/.test(st))continue;
      if(seen[st]===undefined){seen[st]=pal.length;pal.push(st);}
      voxels.set(((y-y0)*dz+(z-z0))*dx+(x-x0),seen[st]);n++;
    }
    if(!n)return null;
    return {mdl:{name:(src.name||'投影')+(suffix||'（框选）'),author:src.author||'拾木空间',
                 palette:pal,voxels:voxels,count:n,size:[dx,dy,dz]},
            dims:{sx:dx,sy:dy,sz:dz}};
  }
   
  function openExportDialog(){
    if(!model||renderer.building){toast('请等投影加载完成','err');return;}
    if(typeof CompressionStream==='undefined'){
      toast('当前浏览器不支持 gzip 压缩，请使用 Chrome / Edge / Firefox','err');return;}
    var opts=LITE_MC_VERSIONS.map(function(v,i){
      return '<option value="'+i+'"'+(i===0?' selected':'')+'>Minecraft '+v.v+
             ' · DataVersion '+v.dv+' · 投影 v'+litematicVersionOf(v.dv)+'</option>';
    }).join('');
    var d=dims();
    var hasBox=!!(boxSel&&boxSel.a&&boxSel.b);
    var boxN=hasBox&&boxSel.keys?boxSel.keys.size:0;
    var rangeHtml='<div style="font-size:12px;line-height:1.7;margin:12px 0 6px">'+
      '<b>导出范围</b>（参考 Litematica 框选）</div>'+
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">'+
        '<button type="button" id="expScopeAll" class="'+(exportScopePref!=='box'?'tb on':'tb')+'" '+
          'style="padding:7px 12px;border-radius:8px;font-size:12px;cursor:pointer">整个投影</button>'+
        '<button type="button" id="expScopeBox" class="'+(exportScopePref==='box'?'tb on':'tb')+'" '+
          'style="padding:7px 12px;border-radius:8px;font-size:12px;cursor:pointer"'+(hasBox?'':' disabled')+'>'+
          '仅框选区域'+(hasBox?'（'+fmt(boxN)+' 块）':'（未框选）')+'</button>'+
        '<button type="button" id="expGoBox" class="tb" '+
          'style="padding:7px 12px;border-radius:8px;font-size:12px;cursor:pointer">'+
          (hasBox?'重新框选两点':'去框选（左键两点）')+'</button>'+
      '</div>'+
      '<div id="expScopeHint" style="font-size:11px;opacity:.8;margin-bottom:10px">'+
        (hasBox?'已框选两点，将只导出框内的方块。':'点「去框选」后用左键点初始点、再点最终点，两点之间即为要导出的投影。')+
      '</div>';
    var html='<div style="font-size:12px;line-height:1.75;opacity:.85;margin-bottom:10px">'+
      '选择目标版本后，导出会把该版本之后才加入的方块自动转换为兼容方块，并写入正确的 '+
      '<b>Version</b> / <b>MinecraftDataVersion</b>，避免 Litematica 加载时缺方块或报错。<br>'+
      '仅列 1.13+（更低版本需方块 ID 扁平化反转换，请用专用转换器）。</div>'+rangeHtml+
      '<select id="expVer" style="width:100%;padding:8px 10px;border-radius:8px;'+
      'background:rgba(127,127,127,.12);color:inherit;border:1px solid rgba(127,127,127,.32);font-size:13px">'+
      opts+'</select><div id="expWarn" style="font-size:12px;margin-top:10px;opacity:.85"></div>';
    confirmModal('导出投影 · 范围 / 版本',html,function(){
      var sel=document.getElementById('expVer');
      var idx=sel?parseInt(sel.value,10):0;
      var ver=LITE_MC_VERSIONS[idx]||LITE_MC_VERSIONS[0];
      var useBox=exportScopePref==='box'&&boxSel&&boxSel.a&&boxSel.b;
      var em=model,ed=dims();
      if(useBox){
        var cr=cropModelToBox(model,boxSel.a,boxSel.b,dims(),'（框选）');
        if(!cr){toast('框选区域内没有方块','err');return;}
        em=cr.mdl;ed=cr.dims;
      }
      exportLitematic(ver,em,ed);
    });
     
    var bAll=document.getElementById('expScopeAll'),bBox=document.getElementById('expScopeBox'),
        bGo=document.getElementById('expGoBox');
    function syncScope(){
      if(bAll)bAll.classList.toggle('on',exportScopePref!=='box');
      if(bBox)bBox.classList.toggle('on',exportScopePref==='box');
    }
    if(bAll)bAll.addEventListener('click',function(){
      exportScopePref='all';syncScope();
      var h=document.getElementById('expScopeHint');if(h)h.textContent='将导出整个投影。';
    });
    if(bBox&&hasBox)bBox.addEventListener('click',function(){
      exportScopePref='box';syncScope();
      var h=document.getElementById('expScopeHint');
      if(h)h.textContent='将只导出框内 '+fmt(boxN)+' 个方块。';
    });
    if(bGo)bGo.addEventListener('click',function(){
      exportScopePref='box';closeConfirm();setTool('box');
      boxSel=null;updateBoxUI();refreshOverlay();
      toast('框选导出：左键点初始点，再点最终点（两点之间就是要导出的投影）','ok');
    });
    var sel2=document.getElementById('expVer');
    if(sel2){
      var upd=function(){
        var v=LITE_MC_VERSIONS[parseInt(sel2.value,10)]||LITE_MC_VERSIONS[0];
        var n=needConvertCount(v),w=document.getElementById('expWarn');
        if(w)w.innerHTML=n?('⚠ 当前投影有 <b>'+n+'</b> 种方块晚于 '+v.v+
            '，将自动转换为兼容方块（无对应替代时转为空气）。')
          :('✓ 当前投影全部方块均可用于 '+v.v+'，无需转换。');
      };
      sel2.addEventListener('change',upd);upd();
    }
  }
  function exportLitematic(ver,optModel,optDims){
    

    if(typeof ver==='string'){
      for(var vi=0;vi<LITE_MC_VERSIONS.length;vi++)
        if(LITE_MC_VERSIONS[vi].v===ver){ver=LITE_MC_VERSIONS[vi];break;}
    }else if(typeof ver==='number'){ver=LITE_MC_VERSIONS[ver];}
    if(!ver||!ver.dv)ver=LITE_MC_VERSIONS[0];
    var mdl=optModel||model;
    if(!mdl||(!optModel&&renderer.building)){toast('请等投影加载完成','err');return;}
    if(typeof CompressionStream==='undefined'){
      toast('当前浏览器不支持 gzip 压缩，请使用 Chrome / Edge / Firefox','err');return;}
    try{
      var d=optDims||dims(),volume=d.sx*d.sy*d.sz;
      

      var pal=['minecraft:air'],remap=new Array(mdl.palette.length).fill(0);
      var seenPal={'minecraft:air':0},nConv=0;
      for(var q=0;q<mdl.palette.length;q++){
        var ps=String(mdl.palette[q]||'');
         
        var pi=ps.indexOf('+');if(pi>=0)ps=ps.substring(0,pi);
         
        var cv=convertForVersion(ps,ver);if(cv!==ps)nConv++;ps=cv;
        if(/^(minecraft:)?air$/.test(ps)){remap[q]=0;continue;}
        if(seenPal[ps]!==undefined){remap[q]=seenPal[ps];continue;}
        seenPal[ps]=pal.length;remap[q]=pal.length;pal.push(ps);
      }
       
      var bits=Math.max(2,Math.ceil(Math.log2(Math.max(1,pal.length))));
      var mask=(1n<<BigInt(bits))-1n;
      var nLong=Math.ceil(volume*bits/64),longs=new Array(nLong).fill(0n);
      var bitPos=0;
      for(var y=0;y<d.sy;y++)for(var z=0;z<d.sz;z++)for(var x=0;x<d.sx;x++){
        var k=keyOf(x,y,z,d.sz,d.sx),pid=mdl.voxels.get(k);
        var v=BigInt(pid===undefined||pid<0?0:(remap[pid]||0))&mask;
        var li=Math.floor(bitPos/64),off=bitPos%64;
        if(li<nLong){longs[li]|=(v<<BigInt(off))&0xffffffffffffffffn;
          if(off+bits>64&&li+1<nLong)longs[li+1]|=(v>>BigInt(64-off))&0xffffffffffffffffn;}
        bitPos+=bits;
      }
      var palList=pal.map(function(s){
        var e=palEntry(s);
        return {__c:{Name:e.Name,Properties:e.Properties.__c}};
      });
      palList.__type=9;palList.__elem=10;
      var blockStates=longs.map(function(v){return BigInt.asIntN(64,v);});
      blockStates.__type=12;
       
      var pos={x:0,y:0,z:0};
      var size={x:d.sx,y:d.sy,z:d.sz};
      var emptyList=[];emptyList.__type=9;emptyList.__elem=10;
      var region={Position:pos,Size:size,BlockStatePalette:palList,BlockStates:blockStates,
                  TileEntities:emptyList,Entities:emptyList};
      var meta={Name:String(mdl.name||'拾木空间 投影'),Author:String(mdl.author||'拾木空间'),
                Description:'由拾木空间导出',TimeCreated:BigInt(Date.now()),
                TimeModified:BigInt(Date.now()),RegionCount:1,TotalBlocks:mdl.voxels.size,
                TotalVolume:volume,
                EnclosingSize:{x:d.sx,y:d.sy,z:d.sz}};
      var lv=litematicVersionOf(ver.dv);
      var root={MinecraftDataVersion:ver.dv,Version:lv,Metadata:meta,Regions:{'LITE':region}};
      var bytes=new Uint8Array(nbtCompoundBytes(root));
      var cs=new CompressionStream('gzip');
      var stream=new Blob([bytes]).stream().pipeThrough(cs);
      new Response(stream).arrayBuffer().then(function(ab){
        download(new Blob([ab],{type:'application/octet-stream'}),
                 (mdl.name||'投影').replace(/[\\/:*?"<>|]/g,'_')+'.litematic');
        toast('已导出 '+ver.v+'（投影 v'+lv+' / DataVersion '+ver.dv+'）· '+
             fmt(mdl.voxels.size)+' 方块'+(nConv?' · 转换 '+nConv+' 种方块':''),'ok');
      }).catch(function(e){toast('导出失败：'+e.message,'err');});
    }catch(e){console.error(e);toast('导出失败：'+e.message,'err');}
  }

   
  async function uploadToServer(file){
    if(!PHP_OK)return;
    try{
      var fd=new FormData();fd.append('file',file,file.name);
      var r=await fetch('?api=upload',{method:'POST',body:fd});var j=await r.json();
      if(j.ok){toast('已同步保存到 litematic/：'+j.name,'ok');refreshList();}
      else toast('保存失败：'+(j.error||'未知错误'),'err');
    }catch(e){PHP_OK=false;updateServerBadge();}
  }
  function isProjection(name){return /\.(litematic|schem|schematic|nbt|mcstructure)$/i.test(name||'');}
  async function loadFile(file){await parseAndShow(file,file.name);uploadToServer(file);}
  function updateServerBadge(){
    var b=$('#srvBadge');
    b.textContent=PHP_OK?'服务器已连接':'本地离线模式';
    b.className='badge '+(PHP_OK?'on':'off');
    $('#uploadNote').textContent=PHP_OK
      ? '拖入的文件会自动同步保存到 lite/litematic/ 文件夹'
      : '当前为离线模式，文件仅在浏览器内解析，不会保存';
  }
  async function refreshList(){
    if(!PHP_OK)return;
    try{
      var r=await fetch('?api=list&_='+Date.now());var j=await r.json();
      if(!j.ok)throw new Error(j.error||'读取失败');
      var files=j.files||[];$('#srvCount').textContent=files.length;
      if(!files.length){$('#fileList').innerHTML='<div class="empty">文件夹为空，拖入投影文件即可上传</div>';return;}
      $('#fileList').innerHTML=files.map(function(f){
        var proj=isProjection(f.name);
        return '<div class="file-row'+(proj?'':' other')+'" data-name="'+esc(f.name)+'" title="'+esc(f.name)+'">'+
          '<span class="fi">'+(proj?'投':'文')+'</span><span class="fn">'+esc(f.name)+'</span>'+
          '<span class="fs">'+f.size+'</span>'+
          (proj?'<button class="fload" data-load="'+esc(f.name)+'">渲染</button>':'')+
          '<button class="fdel" data-del="'+esc(f.name)+'" title="删除">×</button></div>';
      }).join('');
    }catch(e){PHP_OK=false;updateServerBadge();}
  }
  async function loadServerFile(name){
     
    try{
      var r=await fetch('?api=get&name='+encodeURIComponent(name));
      if(!r.ok)throw new Error('HTTP '+r.status);
      var blob=await r.blob();await parseAndShow(blob,name);
    }catch(e){hideProgress();toast('加载失败：'+e.message,'err');}
  }
  $('#fileList').addEventListener('click',async function(e){
    var t=e.target;
    if(t.dataset.load){loadServerFile(t.dataset.load);return;}
    if(t.dataset.del){
      if(!confirm('确定删除 '+t.dataset.del+' ？'))return;
      try{
        var r=await fetch('?api=delete&name='+encodeURIComponent(t.dataset.del));var j=await r.json();
        if(j.ok){toast('已删除','ok');refreshList();}else toast('删除失败：'+j.error,'err');
      }catch(err){toast('删除失败','err');}
      return;
    }
    var row=t.closest('.file-row');
    if(row&&row.dataset.name&&isProjection(row.dataset.name))loadServerFile(row.dataset.name);
  });
  $('#refreshBtn').addEventListener('click',refreshList);

   
  var fileInput=$('#file');
  $('#pickBtn').addEventListener('click',function(){fileInput.click();});
  fileInput.addEventListener('change',function(){
    for(var i=0;i<fileInput.files.length;i++)loadFile(fileInput.files[i]);
    fileInput.value='';
  });
  ['dragenter','dragover'].forEach(function(ev){
    document.addEventListener(ev,function(e){e.preventDefault();$('#dropzone').classList.add('hot');});
  });
  ['dragleave','drop'].forEach(function(ev){
    document.addEventListener(ev,function(e){e.preventDefault();
      if(ev==='dragleave'&&e.relatedTarget)return;$('#dropzone').classList.remove('hot');});
  });
  document.addEventListener('drop',function(e){
    e.preventDefault();var fs=e.dataTransfer&&e.dataTransfer.files;
    if(fs&&fs.length)for(var i=0;i<fs.length;i++)loadFile(fs[i]);
  });
  function b64ToBlob(b64){
    var bin=atob(b64),len=bin.length,u8=new Uint8Array(len);
    for(var i=0;i<len;i++)u8[i]=bin.charCodeAt(i);
    return new Blob([u8],{type:'application/octet-stream'});
  }
  $('#demoBtn').addEventListener('click',function(){
    if(globalThis.LITE_DEMO_B64)parseAndShow(b64ToBlob(globalThis.LITE_DEMO_B64),'示例_星际拓荒飞船.litematic');
    else loadServerFile('__demo__');
  });

   
  function on(id,ev,fn){var e=$(id);if(e)e.addEventListener(ev,fn);}
  $('#toolSaddle').addEventListener('click',function(e){
    var b=e.target.closest?e.target.closest('.tool'):null;if(b)setTool(b.dataset.tool);
  });
  on('#undoBtn','click',undo);on('#redoBtn','click',redo);
  on('#exportBtn','click',openExportDialog);on('#csvBtn','click',exportCSV);
  on('#guideBtn','click',function(){$('#guideModal').classList.remove('hidden');});
  on('#guideClose','click',function(){$('#guideModal').classList.add('hidden');});
  on('#guideOk','click',function(){$('#guideModal').classList.add('hidden');});
  on('#guideModal','click',function(e){if(e.target.id==='guideModal')this.classList.add('hidden');});

   
  function setPanelOpen(open){
    $('#rightSide').classList.toggle('open',open);
    document.body.classList.toggle('panel-open',open);
    if(open)setDrawer(false);    
  }
   
  function showPanel(rp,open){
    $$('.rpanel').forEach(function(p){p.classList.toggle('hidden',p.id!=='panel'+
      (rp==='sel'?'Sel':rp==='mat'?'Mat':'View'));});
    $$('#rTabs .rtab').forEach(function(b){b.classList.toggle('on',b.dataset.rp===rp);});
    $$('#mobileTabs .mtab[data-rp]').forEach(function(b){b.classList.toggle('on',b.dataset.rp===rp);});
    if(open)setPanelOpen(true);
    if(rp==='mat')queueThumbs();
  }
  $('#rTabs').addEventListener('click',function(e){
    var b=e.target.closest?e.target.closest('.rtab'):null;if(b)showPanel(b.dataset.rp,false);
  });
  $('#mobileTabs').addEventListener('click',function(e){
    if(e.target.id==='panelClose'){setPanelOpen(false);return;}
    var b=e.target.closest?e.target.closest('.mtab[data-rp]'):null;
    if(b)showPanel(b.dataset.rp,true);
  });
  on('#panelToggle','click',function(){setPanelOpen(!$('#rightSide').classList.contains('open'));});
   
  on('#panelCloseTop','click',function(){setPanelOpen(false);});
  



  function setDrawer(open){
    document.body.classList.toggle('drawer-open',!!open);
    if(open)setPanelOpen(false);    
  }
  on('#drawerBtn','click',function(){setDrawer(!document.body.classList.contains('drawer-open'));});
  on('#drawerMask','click',function(){setDrawer(false);});
  $$('#drawerActions [data-proxy]').forEach(function(b){
    b.addEventListener('click',function(){
      var t=document.getElementById(b.dataset.proxy);
      

      if(t)t.click();                 
    });
  });
  on('#drawerClose','click',function(){setDrawer(false);});
  



   
  on('#btnRepSel','click',function(){replaceSelection('all');});
  on('#btnDelSel','click',deleteSelection);
  on('#btnClrSel','click',function(){selection.clear();renderer.setSelected(null);
    hideSelPanel();refreshOverlay();updateSelStatus();});
  on('#btnExtMat','click',function(){extendSelection('mat');});
  on('#btnExtY','click',function(){extendSelection('y');});
  on('#btnExtConn','click',function(){extendSelection('conn');});
  on('#btnHideSel','click',function(){setVisibility('hidden');});
  on('#btnOnlySel','click',function(){setVisibility('only');});
  on('#btnOnlyLayer','click',function(){setVisibility('layer');});
  on('#btnToLayer','click',function(){setVisibility('toLayer');});
  on('#btnShowAll','click',function(){setVisibility('all');});
  on('#boxAdd','click',function(){
    if(!boxSel||!boxSel.keys)return;
    var d=dims();boxSel.keys.forEach(function(k){
      var p=decodeKey(k,d.sx,d.sz);selection.set(k,{x:p.x,y:p.y,z:p.z});});
    refreshOverlay();updateSelStatus();toast('已加选 '+fmt(boxSel.keys.size)+' 块','ok');
  });
  on('#boxSub','click',function(){
    if(!boxSel||!boxSel.keys)return;
    boxSel.keys.forEach(function(k){selection.delete(k);});
    refreshOverlay();updateSelStatus();toast('已减选','ok');
  });
  on('#btnRepBox','click',function(){replaceSelection('box');});
  on('#btnDelBox','click',function(){
    if(!boxSel||!boxSel.keys||!boxSel.keys.size){toast('请先框选区域','err');return;}
    var d=dims(),changes=[];
    boxSel.keys.forEach(function(k){var p=decodeKey(k,d.sx,d.sz);
      changes.push({x:p.x,y:p.y,z:p.z,pid:-1});});
    applyChanges(changes,'删除框选');
  });
  on('#btnClrBox','click',function(){boxSel=null;updateBoxUI();refreshOverlay();});
   
  on('#btnExpBox','click',function(){
    if(!boxSel||!boxSel.a||!boxSel.b){toast('请先框选两点','err');return;}
    exportScopePref='box';openExportDialog();
  });
  on('#btnClrMeasure','click',function(){measure=null;updateMeasureUI();refreshOverlay();});
  on('#btnExitMeasure','click',function(){setTool('select');});
  ['tfX','tfY','tfZ','tf90','tf180','tf270'].forEach(function(id){
    var kind={tfX:'mx',tfY:'my',tfZ:'mz',tf90:'r90',tf180:'r180',tf270:'r270'}[id];
    on('#'+id,'click',function(){requestTransform(kind);});
  });

   
  on('#matSearch','input',function(){matQuery=this.value;renderMatList();});
  $('#matSort').addEventListener('click',function(e){
    var b=e.target.closest?e.target.closest('[data-sort]'):null;if(!b)return;
    matSort=b.dataset.sort;
    $$('#matSort [data-sort]').forEach(function(x){x.classList.toggle('on',x===b);});
    renderMatList();
  });
  $('#matGroup').addEventListener('click',function(e){
    var b=e.target.closest?e.target.closest('[data-group]'):null;if(!b)return;
    matGroup=b.dataset.group;
    $$('#matGroup [data-group]').forEach(function(x){x.classList.toggle('on',x===b);});
    renderMatList();
  });
  $('#stats').addEventListener('click',function(e){
    var chk=e.target.closest?e.target.closest('.mchk'):null;
    if(chk){
      var b=chk.dataset.chk;
      if(matChecked.has(b))matChecked.delete(b);else matChecked.add(b);
      chk.classList.toggle('on',matChecked.has(b));
      $('#matChecked').textContent='已核对 '+matChecked.size+' 项';return;
    }
    var row=e.target.closest?e.target.closest('.stat-row'):null;
    if(!row||!row.dataset.base||!model)return;
     
    var base=row.dataset.base,d=dims(),n=0,boxes=[];
    model.voxels.forEach(function(pid,k){
      if(pid===undefined||pid<0||baseOf(model.palette[pid])!==base)return;
      if(n++<160){var p=decodeKey(k,d.sx,d.sz);
        boxes.push({lo:[p.x,p.y,p.z],hi:[p.x,p.y,p.z],color:[0.30,0.85,0.95],pad:0.02});}
    });
    renderer.setOverlay(boxes,null);
    toast('已高亮「'+N.zh(base)+'」共 '+fmt(n)+' 块（点空白取消）','ok');
  });

   
  $$('[data-bg]').forEach(function(b){b.addEventListener('click',function(){setBackground(+b.dataset.bg);});});
  $$('[data-view]').forEach(function(b){b.addEventListener('click',function(){setView(b.dataset.view);});});

   
  on('#exRange','input',function(){
    $('#exLabel').textContent=(+this.value).toFixed(1);
  });
  on('#exRange','change',function(){applyLayer(+this.value);});
  on('#exClose','click',function(){setTool('select');});

   
  on('#layer','input',function(){
    if(!model)return;renderer.curLayer=+this.value;updateLayerHint();renderer.draw();
  });
  on('#swSingle','change',function(){
    renderer.singleLayer=this.checked;
    if(this.checked){var s=$('#swSlice');if(s&&s.checked){s.checked=false;renderer.setSliceMode(0);}}
    updateLayerHint();renderer.draw();
  });
  on('#swSlice','change',function(){
    renderer.setSliceMode(this.checked?1:0);
    if(this.checked){var s=$('#swSingle');if(s&&s.checked){s.checked=false;renderer.singleLayer=false;}}
    updateLayerHint();
  });
  on('#lift','input',function(){
    var n=+this.value;$('#liftLabel').textContent=n+' 格';renderer.setLift(n);
  });
  on('#swGrid','change',function(){renderer.showGrid=this.checked;renderer.draw();});
  on('#swBox','change',function(){renderer.showBox=this.checked;renderer.draw();});
  on('#swSpin','change',function(){renderer.autoRotate=this.checked;});
   
  function closeAoModal(){var m=$('#aoModal');if(m)m.classList.add('hidden');}
  function openAoModal(){
    if(!model)return;
    var big=renderer.aoBlocks>500000;
    var msg='开启后会同时启用光环境遮蔽与阴影，方块明暗更有立体感。'
      +(big?('当前投影 '+fmt(renderer.aoBlocks)+' 方块，属于大型建筑（＞50 万方块），重建可能较慢，不建议开启。')
           :'若是大型建筑（＞50 万方块），不建议开启，重建可能较慢。');
    var h=$('#aoMHint');if(h)h.textContent=msg;
    var m=$('#aoModal');if(m)m.classList.remove('hidden');
  }
  function aoWarnText(){
    return renderer.aoBlocks>500000
      ?('已开启光环境遮蔽与阴影；当前 '+fmt(renderer.aoBlocks)+' 方块，大型建筑（＞50 万方块）不建议开启')
      :'已开启光环境遮蔽与阴影；若是大型建筑（＞50 万方块），不建议开启';
  }
   
  function applyAO(on){
    var sw=$('#swAO');if(sw)sw.checked=on;
    renderer.aoEnabled=on;renderer.shadowEnabled=on;
    var warn=$('#aoWarn');
    if(on&&warn){warn.textContent=aoWarnText();warn.classList.remove('hidden');}
    else if(warn)warn.classList.add('hidden');
    enterBusy('正在重建网格…');                  // v80：AO 重建期间锁屏
    showProgress(0,on?'正在计算光环境遮蔽与阴影…':'正在关闭光环境遮蔽与阴影…',true);
    renderer.rebuild(
      function(p){showProgress(p,on?'光环境遮蔽与阴影 '+p+'%':'重建网格 '+p+'%');},
      function(info){
        hideProgress();exitBusy();
        var sl=$('#layer');if(sl){sl.max=Math.max(0,model.size[1]-1);sl.value=sl.max;}
        var s1=$('#swSingle'),s2=$('#swSlice');
        if(s1)s1.checked=false;if(s2)s2.checked=false;
        updateLayerHint();
        if(info){$('#sVerts').textContent=fmt(info.verts);$('#mFaces').textContent=fmt(info.faces||0);}
        toast(on?'光环境遮蔽与阴影已开启':'光环境遮蔽与阴影已关闭','ok');
      });
  }
  on('#aoMCancel','click',closeAoModal);
  on('#aoMOk','click',function(){closeAoModal();applyAO(true);});
  on('#aoModal','click',function(e){if(e.target.id==='aoModal')closeAoModal();});
  on('#swAO','change',function(){
    if(!model){this.checked=false;toast('请先载入投影','err');return;}
    if(this.checked){this.checked=false;openAoModal();}   
    else applyAO(false);
  });

  on('#resetBtn','click',function(){
    if(!model)return;var span=Math.max.apply(null,model.size);
    renderer.dist=span*1.18+6;renderer.yaw=0.72;renderer.pitch=0.5;
    renderer.target=[0,renderer.lift,0];renderer.draw();setView('iso');
  });
  // v90：导出透明背景高精度 PNG——用户选「当前视角 / 全局」与分辨率倍率
  var shotScope='current',shotScale=3;
  function openShotModal(){
    if(!model){toast('请先载入投影','err');return;}
    function opt(v,t,s){return '<option value="'+v+'"'+(s===v?' selected':'')+'>'+t+'</option>';}
    var html='<div style="font-size:12px;line-height:1.7;opacity:.85;margin-bottom:6px">'+
      '导出<b>透明背景</b> PNG，仅保留建筑方块本体（无天空/网格/包围盒/选中框）。</div>'+
      '<div style="font-size:12px;margin:8px 0 4px"><b>导出视角</b></div>'+
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">'+
        '<button type="button" id="shotScopeCur" class="tb '+(shotScope==='current'?'on':'')+'" '+
          'style="padding:7px 12px;border-radius:8px;font-size:12px;cursor:pointer">当前视角（所见即所得）</button>'+
        '<button type="button" id="shotScopeAll" class="tb '+(shotScope==='all'?'on':'')+'" '+
          'style="padding:7px 12px;border-radius:8px;font-size:12px;cursor:pointer">全局（完整框住投影）</button>'+
      '</div>'+
      '<div style="font-size:12px;margin:0 0 4px"><b>分辨率</b>（按屏幕尺寸放大）</div>'+
      '<select id="shotScale" style="width:100%;padding:8px 10px;border-radius:8px;'+
        'background:rgba(127,127,127,.12);color:inherit;border:1px solid rgba(127,127,127,.32);font-size:13px">'+
        opt(1,'1× 标准',shotScale)+opt(2,'2× 高清',shotScale)+opt(3,'3× 超清',shotScale)+
        opt(4,'4× 极清',shotScale)+opt(6,'6× 超高精度',shotScale)+opt(8,'8× 极限',shotScale)+
      '</select>';
    confirmModal('导出透明 PNG',html,function(){
      var sel=document.getElementById('shotScale');
      if(sel)shotScale=parseInt(sel.value,10)||3;
      var nm=(model&&model.name||'投影').replace(/[\\/:*?"<>|]/g,'_');
      toast('正在生成透明 PNG…','ok');
      Promise.resolve(renderer.exportPNG({view:shotScope,scale:shotScale})).then(function(blob){
        if(!blob){toast('导出失败：无法生成图片','err');return;}
        download(blob,nm+'_透明_'+(shotScope==='all'?'全局':'当前视角')+'_'+shotScale+'x.png');
        toast('透明 PNG 已导出','ok');
      }).catch(function(e){toast('导出失败：'+(e&&e.message||e),'err');});
    });
    var bCur=document.getElementById('shotScopeCur'),bAll=document.getElementById('shotScopeAll');
    function sync(){if(bCur)bCur.classList.toggle('on',shotScope==='current');
      if(bAll)bAll.classList.toggle('on',shotScope==='all');}
    if(bCur)bCur.addEventListener('click',function(){shotScope='current';sync();});
    if(bAll)bAll.addEventListener('click',function(){shotScope='all';sync();});
  }
  on('#shotBtn','click',openShotModal);
  on('#fullBtn','click',function(){
    if(!document.fullscreenElement)(document.documentElement.requestFullscreen||function(){}).call(document.documentElement);
    else document.exitFullscreen();
  });

   
  window.__ctrlDown=false;
  document.addEventListener('keydown',function(e){
    window.__ctrlDown=e.ctrlKey||e.metaKey;
    if(hasBusy()){e.preventDefault();return;}      // v80：重操作期间忽略一切快捷键
    var tag=(e.target.tagName||'').toLowerCase();
    if(tag==='input'||tag==='textarea'){
      if(e.key==='Escape'){closeSelector();closeConfirm();closeAoModal();setDrawer(false);$('#guideModal').classList.add('hidden');}
      return;
    }
    var k=e.key.toLowerCase();
    if((e.ctrlKey||e.metaKey)&&k==='z'){
      e.preventDefault();if(e.shiftKey)redo();else undo();return;
    }
    if((e.ctrlKey||e.metaKey)&&k==='y'){e.preventDefault();redo();return;}
    if(e.key==='Escape'){
      closeSelector();closeConfirm();closeAoModal();setDrawer(false);$('#guideModal').classList.add('hidden');
      selection.clear();renderer.setSelected(null);hideSelPanel();refreshOverlay();updateSelStatus();return;
    }
    if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();deleteSelection();return;}
    if(!e.ctrlKey&&!e.metaKey&&!e.altKey){
      var map={v:'select',b:'box',m:'measure',r:'transform',e:'explode'};
      if(map[k]){e.preventDefault();setTool(map[k]);showPanel('sel',window.innerWidth<=1200);}
    }
  });
  document.addEventListener('keyup',function(e){window.__ctrlDown=e.ctrlKey||e.metaKey;});

   
  (async function(){
    var vEl=$('#appVer');if(vEl)vEl.textContent=window.LITE_VER||'';
    if(globalThis.LITE_FORCE_OFFLINE){PHP_OK=false;updateServerBadge();
      $('#fileList').innerHTML='<div class="empty">离线版不连接服务器<br>拖入文件即可渲染</div>';return;}
    try{var r=await fetch('?api=ping',{cache:'no-store'});var j=await r.json();PHP_OK=!!(j.ok&&j.php);}
    catch(e){PHP_OK=false;}
    updateServerBadge();
    if(PHP_OK)refreshList();
    else $('#fileList').innerHTML='<div class="empty">未检测到 PHP 后端<br>可直接使用本地文件</div>';
  })();

   
  

  var swB=$('#swBox');if(swB)swB.checked=true;renderer.showBox=true;
  var swA=$('#swAO');if(swA)swA.checked=false;renderer.aoEnabled=false;renderer.shadowEnabled=false;
  var aoW=$('#aoWarn');if(aoW)aoW.classList.add('hidden');
  updateToolBlocks();updateBoxUI();updateMeasureUI();updateHistoryUI();
  setToolUI();

  

  function blockPid(id, props){
    if(!model) return -1;
    var s='minecraft:'+String(id).replace(/^minecraft:/,'');
    if(props){
      var ks=Object.keys(props).sort();
      if(ks.length) s+='['+ks.map(function(k){return k+'='+props[k];}).join(',')+']';
    }
    var pal=model.palette;
    for(var i=0;i<pal.length;i++) if(String(pal[i])===s) return i;
    pal.push(s);
    if(props){ if(!model.props) model.props={}; model.props[pal.length-1]=props; }
    return pal.length-1;
  }
  window.MCApp={renderer:renderer,loadServerFile:loadServerFile,parseAndShow:parseAndShow,
                editVoxels:function(changes,label){ applyChanges(changes,label||'编辑',null); },
                blockPid:blockPid, toast:toast,
                showModel:showModel,
                updateLayerHint:updateLayerHint,showProgress:showProgress,hideProgress:hideProgress,
                buildStats:buildStats,openSelector:openSelector,closeSelector:closeSelector,
                setTool:setTool,undo:undo,redo:redo,exportLitematic:exportLitematic,exportProjection:exportLitematic,
                 
                refreshStats:function(){if(!model)return;buildStats(model);refreshCounts();
                  updateLayerHint();refreshOverlay();updateSelStatus();},
                getModel:function(){return model;},getTool:function(){return tool;}};
})();
