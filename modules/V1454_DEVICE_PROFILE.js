/* V1454: detect a physical handset even when desktop-site mode is requested. */
(function(){
  try {
    var scr=window.screen||{};
    var sw=Number(scr.width||0), sh=Number(scr.height||0);
    var aw=Number(scr.availWidth||0), ah=Number(scr.availHeight||0);
    var screenWidth=sw>0?sw:(aw>0?aw:0);
    var screenHeight=sh>0?sh:(ah>0?ah:0);
    var minDim=screenWidth&&screenHeight?Math.min(screenWidth,screenHeight):0;
    var maxDim=screenWidth&&screenHeight?Math.max(screenWidth,screenHeight):0;
    var aspect=maxDim&&minDim?maxDim/minDim:0;
    var dpr=Math.max(1,Number(window.devicePixelRatio||1));
    var cssWidth=Number(window.innerWidth||0);
    var ua=String(navigator.userAgent||'');
    var mobileUA=/Android|iPhone|iPad|iPod|Mobile|IEMobile/i.test(ua);
    var coarse=!!(window.matchMedia&&(
      window.matchMedia('(pointer: coarse)').matches||
      window.matchMedia('(any-pointer: coarse)').matches));
    var hasTouch=Number(navigator.maxTouchPoints||0)>0||('ontouchstart' in window)||coarse;
    var portraitHandset=!!(minDim>0&&maxDim>0&&minDim<=1200&&aspect>=1.78);
    var compactScreen=!!(screenWidth>0&&screenWidth<=760&&screenHeight>=1000);
    var smallTouchDevice=mobileUA||portraitHandset||compactScreen||(
      hasTouch&&(screenWidth===0||screenWidth<=1200||screenWidth/dpr<=900));
    if(smallTouchDevice){
      document.documentElement.classList.add('balang-touch-small');
      window.__BALANG_TOUCH_SMALL_DEVICE=true;
      var desktopSite=!mobileUA;
      if(desktopSite)document.documentElement.classList.add('balang-desktop-site-on-touch');
    }
    window.__BALANG_DEVICE_PROFILE={screenWidth:screenWidth,screenHeight:screenHeight,aspect:aspect,cssWidth:cssWidth,dpr:dpr,mobileUA:mobileUA,hasTouch:hasTouch,smallTouchDevice:smallTouchDevice};
  } catch(e) { window.__BALANG_DEVICE_PROFILE_ERROR=String(e&&e.message||e); }
})();
