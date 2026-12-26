(function(){
  var panel = document.getElementById('notePanel');
  var toggle = document.getElementById('noteToggle');
  var mq = window.matchMedia ? window.matchMedia('(max-width:900px)') : null;
  if(!panel || !toggle) return;
  var userToggled = false;
  function apply(collapsed){
    panel.classList.toggle('is-collapsed', collapsed);
    toggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    toggle.textContent = collapsed ? '展开' : '收起';
  }
  apply(Boolean(mq && mq.matches));
  toggle.addEventListener('click', function(){
    userToggled = true;
    apply(!panel.classList.contains('is-collapsed'));
  });
  if(mq){
    var onChange = function(e){ if(!userToggled) apply(e.matches); };
    if(mq.addEventListener) mq.addEventListener('change', onChange);
    else if(mq.addListener) mq.addListener(onChange);
  }
  var atlasModal = document.getElementById('atlasModal');
  var atlasOpen = document.getElementById('atlasOpen');
  var atlasPanel = atlasModal ? atlasModal.querySelector('.atlas-panel') : null;
  if(atlasOpen && atlasPanel){
    atlasOpen.addEventListener('click', function(){
      setTimeout(function(){ atlasPanel.scrollTop = 0; }, 0);
    });
  }
})();
