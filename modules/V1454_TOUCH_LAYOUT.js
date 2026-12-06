
(function(){
  'use strict';
  var root=document.documentElement;
  var smallTouch=root.classList.contains('balang-touch-small');
  var desktopSite=root.classList.contains('balang-desktop-site-on-touch');
  function closeDrawer(){
    document.body.classList.remove('v1448-menu-open');
    var sidebar=document.querySelector('.layout aside.sidebar,.sidebar');
    var toggle=document.getElementById('v1452MenuToggle');
    if(sidebar)sidebar.classList.remove('v1448-open');
    if(toggle){toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Mở thanh điều hướng');}
  }
  function syncTouchLayout(){
    if(!smallTouch)return;
    root.classList.add('balang-touch-small');
    var layout=document.querySelector('.layout');
    var sidebar=document.querySelector('.layout aside.sidebar,.sidebar');
    var main=document.querySelector('.layout>.main,.layout .main');
    var content=document.getElementById('content');
    var toggle=document.getElementById('v1452MenuToggle');
    var backdrop=document.getElementById('v1452SidebarBackdrop');
    if(layout){layout.style.removeProperty('height');layout.style.removeProperty('min-height');layout.style.removeProperty('display');}
    if(sidebar){sidebar.style.removeProperty('position');sidebar.style.removeProperty('transform');}
    if(main){['margin','margin-left','margin-top','width','max-width','min-height','height','position','top','left','transform','padding-top'].forEach(function(k){main.style.removeProperty(k);});}
    if(content){['display','visibility','opacity','width','max-width','margin','margin-top','transform','top'].forEach(function(k){content.style.removeProperty(k);});}
    if(toggle){toggle.style.setProperty('display','flex','important');toggle.setAttribute('aria-controls','nav');}
    if(backdrop)backdrop.style.setProperty('display','block','important');
  }
  function hasRenderedPage(){
    var c=document.getElementById('content');
    if(!c)return false;
    var marker=c.querySelector('.pagehead h1,.pagehead h2,.pagehead h3,.panel,.cards,.grid2,.tablewrap,.empty,.formgrid');
    if(!marker)return false;
    var rect=marker.getBoundingClientRect();
    var style=window.getComputedStyle(marker);
    return rect.width>0&&rect.height>0&&style.display!=='none'&&style.visibility!=='hidden';
  }
  function repairInitialPage(){
    if(!smallTouch)return;
    syncTouchLayout();
    var loginGate=document.getElementById('loginGate');
    var loginVisible=!!(loginGate&&window.getComputedStyle(loginGate).display!=='none'&&window.getComputedStyle(loginGate).visibility!=='hidden');
    var repaired=false;
    if(!loginVisible&&!hasRenderedPage()&&typeof window.render==='function'){
      try{window.render();if(typeof window.setActive==='function')window.setActive();repaired=true;}
      catch(error){window.__BALANG_V1454_RENDER_RECOVERY_ERROR=String(error&&error.message||error);}
    }
    if(!loginVisible&&!hasRenderedPage()&&typeof window.render==='function'){
      window.setTimeout(function(){
        try{window.render();if(desktopSite&&!location.hash)window.scrollTo(0,0);}
        catch(error){window.__BALANG_V1454_RENDER_RETRY_ERROR=String(error&&error.message||error);}
      },180);
      repaired=true;
    }
    if(repaired&&desktopSite&&!location.hash)window.scrollTo(0,0);
  }
  function boot(){
    syncTouchLayout();
    window.setTimeout(repairInitialPage,420);
    window.setTimeout(repairInitialPage,1150);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
  else boot();
  if(smallTouch){
    var drawerWasOpenBeforeResize=false;
    window.addEventListener('resize',function(){drawerWasOpenBeforeResize=document.body.classList.contains('v1448-menu-open');},true);
    window.addEventListener('resize',function(){
      syncTouchLayout();
      if(desktopSite&&drawerWasOpenBeforeResize){
        window.setTimeout(function(){
          var sidebar=document.querySelector('.layout aside.sidebar,.sidebar');
          var toggle=document.getElementById('v1452MenuToggle');
          document.body.classList.add('v1448-menu-open');
          if(sidebar)sidebar.classList.add('v1448-open');
          if(toggle)toggle.setAttribute('aria-expanded','true');
        },0);
      }
      drawerWasOpenBeforeResize=false;
    },{passive:true});
    window.addEventListener('pageshow',function(){window.setTimeout(function(){syncTouchLayout();repairInitialPage();},80);});
  }
  document.addEventListener('click',function(event){
    var route=event.target&&event.target.closest?event.target.closest('#nav .nav-item'):null;
    if(route&&smallTouch)window.setTimeout(closeDrawer,160);
  },true);
  document.addEventListener('keydown',function(event){if(event.key==='Escape'&&smallTouch)closeDrawer();});
  window.__BALANG_V1454_TOUCH_LAYOUT={enabled:smallTouch,desktopSite:desktopSite,close:closeDrawer,repair:repairInitialPage};
})();
