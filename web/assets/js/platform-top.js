/* v1.3.5：检测平台嵌入预览注入的固定顶栏高度（html padding-top），同步给所有 fixed 弹层避让 */
(function(){
  var root=document.documentElement;
  var last=-1;
  var lastInlineTop=0; // 最近一次从内联样式读到的平台顶栏高度（0 表示当前无内联顶栏）
  var suppressComputedUntil=0; // 内联顶栏刚移除后短暂忽略可能尚未刷新的 computed padding
  function readPad(){
    // 平台注入的形式是内联 style.paddingTop = 'calc(0px + 64px) !important'；
    // 移除内联声明后，部分桌面内核的 computed padding-top 会滞后数百毫秒才归零，
    // 因此内联值消失时直接按 0 处理，避免界面停在旧的避让高度。
    var raw=root.style.getPropertyValue('padding-top');
    if(raw){
      var mx=0, found=false;
      raw.replace(/(\d+(?:\.\d+)?)px/g, function(_, n){ found=true; mx=Math.max(mx, parseFloat(n)); });
      if(found){
        var inlinePad=mx>=24 ? Math.round(mx*10)/10 : 0;
        lastInlineTop=inlinePad>0 ? inlinePad : 0;
        suppressComputedUntil=0;
        return inlinePad;
      }
    }
    if(lastInlineTop>0){
      lastInlineTop=0;
      suppressComputedUntil=performance.now()+700;
      setTimeout(apply, 700);
      return 0;
    }
    if(performance.now()<suppressComputedUntil) return 0;
    void root.offsetHeight;
    var pt=parseFloat(getComputedStyle(root).paddingTop)||0;
    return pt>=24 ? Math.round(pt*10)/10 : 0;
  }
  function apply(){
    var pad=readPad();
    if(pad===last) return;
    last=pad;
    if(pad>0){
      root.style.setProperty('--platform-top', pad+'px');
      root.setAttribute('data-platform-top','');
    }else{
      root.style.removeProperty('--platform-top');
      root.removeAttribute('data-platform-top');
    }
  }
  apply();
  if(window.MutationObserver){
    var mo=new MutationObserver(function(){
      apply();
      setTimeout(apply, 60);
      setTimeout(apply, 180);
      setTimeout(apply, 360);
      setTimeout(apply, 760);
    });
    mo.observe(root,{attributes:true,attributeFilter:['style','class']});
    window.__qingciPlatformTopObserver=mo; // 保留引用，避免被垃圾回收后漏掉后续平台样式变更
  }
  window.addEventListener('resize', apply);
  window.addEventListener('load', apply);
  setInterval(apply, 500); // 兜底：极少数 WebView/低功耗模式下观察器回调被延迟时仍能同步
})();
