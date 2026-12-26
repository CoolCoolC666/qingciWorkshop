/* v1.3.8 小红书小工具顶部安全区：读取容器实测窗口信息，普通浏览器/豆包端不启用 */
(function(){
  var root=document.documentElement;
  if(!root) return;
  var last='', attempts=0, appliedReal=false, busy=false;
  function validRect(r){ return !!(r && Number(r.width)>0 && Number(r.height)>0); }
  function bridgeReady(){
    var xhs=window.xhs;
    if(!xhs) return false;
    return !!(xhs.miniTool || (xhs.launchOptions && xhs.launchOptions.miniToolEnv));
  }
  function isXhsUA(){
    try{ return /xiaohongshu|xhs|discover/i.test(navigator.userAgent||''); }catch(err){ return false; }
  }
  function enableFallback(){
    if(root.classList.contains('has-window-info')) return;
    root.style.setProperty('--content-top','100px');
    root.style.setProperty('--content-bottom','0px');
    root.classList.add('has-window-info');
  }
  function apply(info){
    if(!info) return;
    var mb=info.menuButtons||{};
    var safe=Number(info.safeArea && info.safeArea.top)||0;
    var cap=validRect(mb.capsule)?mb.capsule:null;
    var list=cap?[cap]:[mb.back,mb.me,mb.share].filter(validRect);
    var bottom=0;
    for(var i=0;i<list.length;i++){ var b=Number(list[i].bottom)||0; if(b>bottom) bottom=b; }
    if(safe<=0 && bottom<=0) return;
    var contentTop=Math.max(safe,bottom,20)+8;
    var v=contentTop+'px';
    if(v!==last){ root.style.setProperty('--content-top', v); last=v; }
    var winH=Number(info.windowHeight||info.screenHeight)||0;
    var safeB=Number(info.safeArea && info.safeArea.bottom)||0;
    var bottomInset=(winH>0 && safeB>0)?Math.max(0,winH-safeB):0;
    var gestureB=Number(info.gestureInsets && info.gestureInsets.bottom)||0;
    if(gestureB>bottomInset) bottomInset=gestureB;
    if(bottomInset>60) bottomInset=60;
    root.style.setProperty('--content-bottom', bottomInset+'px');
    root.classList.add('has-window-info');
    appliedReal=true;
  }
  function tryLaunch(){
    try{
      var xhs=window.xhs;
      var lo=xhs && xhs.launchOptions;
      if(lo && lo.miniToolEnv && lo.miniToolEnv.windowInfo) apply(lo.miniToolEnv.windowInfo);
    }catch(err){}
  }
  function refresh(){
    var xhs=window.xhs;
    var mini=xhs && xhs.miniTool;
    if(busy || !mini || typeof mini.getWindowInfo!=='function') return;
    busy=true;
    try{
      Promise.resolve(mini.getWindowInfo()).then(function(info){ busy=false; apply(info); }, function(){ busy=false; });
    }catch(err){ busy=false; }
  }
  function tick(){
    if(bridgeReady()){
      enableFallback();
      tryLaunch();
      refresh();
    }
    if(!appliedReal && attempts<60){ attempts++; setTimeout(tick, 100); }
  }
  // 容器内先给保守兜底（100px）；如果 UA 已是小红书但注入对象稍晚到达，也不会裸奔
  if(bridgeReady() || isXhsUA()) enableFallback();
  tick();
  window.addEventListener('resize', refresh);
  window.addEventListener('orientationchange', refresh);
  window.addEventListener('load', function(){ if(bridgeReady()){ enableFallback(); tryLaunch(); refresh(); } });
})();
