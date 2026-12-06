
(function(){
  'use strict';
  var nav=document.getElementById('nav');
  if(!nav || nav.dataset.v1449Ready==='1') return;

  /* Groups now follow the real operating workflow: members, activities, governance,
     communications, recognition, finance, public engagement and system administration. */
  var groups=[
    {title:'Tổng quan',icon:'layout',pages:['dashboard','reports']},
    {title:'Đoàn viên & tổ chức',icon:'users',pages:['members','organization','memberprofile']},
    {title:'Hoạt động & phong trào',icon:'calendar',pages:['activities','attendance']},
    {title:'Điều hành & BCH',icon:'workflow',pages:['tasks','requests','bch','surveys']},
    {title:'Thông tin & tư liệu',icon:'messages',pages:['news','notifications','media','tradition']},
    {title:'Đánh giá & vinh danh',icon:'award',pages:['kpi','awards','certificates','honours']},
    {title:'Tài chính & sổ sách',icon:'wallet',pages:['finance','periodbooks']},
    {title:'Website & kết nối cộng đồng',icon:'globe',pages:['public','feedback','map']},
    {title:'Quản trị & bảo mật',icon:'lock',pages:['accounts','extended','audit','backup']}
  ];
  var labels={
    dashboard:'Trang chủ',reports:'Báo cáo',members:'Đoàn viên',organization:'Tổ chức & biến động',
    memberprofile:'Hồ sơ & lịch sử tham gia',activities:'Hoạt động & đăng ký',attendance:'Điểm danh',
    tasks:'Nhiệm vụ',requests:'Yêu cầu & xin phép',bch:'Nhân sự BCH',surveys:'Khảo sát & biểu quyết',
    news:'Tin tức',notifications:'Thông báo',media:'Thư viện',tradition:'Sổ truyền thống',
    kpi:'Đánh giá & KPI',awards:'Khen thưởng',certificates:'Giấy chứng nhận điện tử',honours:'Bảng vinh danh',
    finance:'Theo dõi thu chi các hoạt động',periodbooks:'Quản lý sổ sách & kỳ ghi',
    public:'Xem website',feedback:'Đóng góp ý kiến',map:'Bản đồ số thanh niên',
    accounts:'Tài khoản & phân quyền',extended:'Nghiệp vụ mở rộng',audit:'Lịch sử thao tác',backup:'Sao lưu dữ liệu'
  };
  var paths={
    layout:'<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.3"/><rect x="13" y="10" width="8" height="11" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/>',
    users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 8v6M23 11h-6"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h3M8 17h6"/>',
    workflow:'<rect x="3" y="3" width="7" height="6" rx="1.5"/><rect x="14" y="15" width="7" height="6" rx="1.5"/><rect x="14" y="3" width="7" height="6" rx="1.5"/><path d="M6.5 9v4.5H17.5V15M17.5 9v2"/>',
    messages:'<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-4.7a8.5 8.5 0 1 1 16.1-4.8Z"/><path d="M8 11h8M8 15h5"/>',
    award:'<circle cx="12" cy="8" r="6"/><path d="m8.2 13-1.3 8L12 18l5.1 3-1.3-8"/><path d="m9.5 8 1.6 1.6L14.8 6"/>',
    wallet:'<rect x="2" y="5" width="20" height="15" rx="2"/><path d="M2 9h20M16 15h2M5 5V3h14v2"/>',
    globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/>',
    settings:'<path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.5.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.5-.9l-1.7.6-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.5-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.5.9l1.7-.6 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.7Z"/>',
    home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    chart:'<path d="M3 3v18h18M7 14l4-4 3 3 6-7"/>',
    user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    building:'<path d="M3 21h18M5 21V5l7-3 7 3v16M9 9h1M14 9h1M9 13h1M14 13h1M10 21v-4h4v4"/>',
    folder:'<path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    clipboard:'<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M9 4V2h6v2M8 10h8M8 14h8M8 18h5"/>',
    list:'<path d="M9 6h12M9 12h12M9 18h12M3 6h.01M3 12h.01M3 18h.01"/>',
    inbox:'<path d="M4 4h16v16H4zM4 14h4l2 3h4l2-3h4"/>',
    vote:'<path d="M4 5h16v14H4zM8 9h8M8 13h4M8 16l2 2 5-5"/>',
    newspaper:'<path d="M4 4h16v17H4zM8 8h8M8 12h8M8 16h4M2 7v12a2 2 0 0 0 2 2"/>',
    bell:'<path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
    images:'<rect x="3" y="4" width="14" height="14" rx="2"/><path d="m5 15 4-4 3 3 2-2 3 3M17 8h4v13H8v-3"/><circle cx="12" cy="8" r="1"/>',
    landmark:'<path d="m3 9 9-6 9 6M4 10h16M5 10v9M9 10v9M15 10v9M19 10v9M3 21h18M2 19h20"/>',
    medal:'<circle cx="12" cy="8" r="5"/><path d="m8 12-2 9 6-3 6 3-2-9"/>',
    badge:'<path d="M12 3 15 5l4-.1.1 4L21 12l-1.9 3.1.1 4-4-.1L12 21l-3-2-4 .1.1-4L3 12l2.1-3.1L5 5l4 .1z"/><path d="m8.5 12 2.2 2.2 4.8-5"/>',
    trophy:'<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H3v2a4 4 0 0 0 4 4M17 6h4v2a4 4 0 0 1-4 4"/>',
    book:'<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v18H6.5A2.5 2.5 0 0 0 4 22zM4 4.5v17.5M8 6h8M8 10h8"/>',
    external:'<path d="M14 3h7v7M10 14 21 3M19 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h6"/>',
    message:'<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-4.7a8.5 8.5 0 1 1 16.1-4.8Z"/>',
    map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/><path d="M12 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z"/>',
    shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
    lock:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    sliders:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    history:'<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
    database:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>'
  };
  var itemIcon={
    dashboard:'home',reports:'chart',members:'users',organization:'building',memberprofile:'user',
    activities:'calendar',attendance:'clipboard',tasks:'list',requests:'inbox',bch:'users',surveys:'vote',
    news:'newspaper',notifications:'bell',media:'images',tradition:'landmark',kpi:'chart',awards:'medal',
    certificates:'badge',honours:'trophy',finance:'wallet',periodbooks:'book',public:'external',feedback:'message',map:'map',
    accounts:'lock',extended:'sliders',audit:'history',backup:'database'
  };
  function icon(name){return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+(paths[name]||paths.layout)+'</svg>';}
  var buttons=Array.prototype.slice.call(nav.querySelectorAll('button[data-page]'));
  var byPage=new Map();
  buttons.forEach(function(button){
    var key=button.dataset.page;
    /* mydesk is the legacy alias of memberprofile; logbook was retired in V117. */
    if(!key || key==='mydesk' || key==='logbook'){button.remove();return;}
    if(byPage.has(key)){button.remove();return;}
    byPage.set(key,button);
  });
  function buildItem(key,button){
    button.type='button';button.classList.add('nav-item');button.classList.remove('active');
    button.dataset.v1449NavItem='1';
    var label=labels[key]||((button.querySelector('.navtext')||{}).textContent||button.textContent||key).trim();
    button.innerHTML='<span class="nav-item-icon">'+icon(itemIcon[key]||'layout')+'</span><span class="navtext"></span>';
    button.querySelector('.navtext').textContent=label;
    button.setAttribute('aria-label',label);button.setAttribute('title',label);
    return button;
  }
  nav.innerHTML='';nav.dataset.grouped='v1449';
  var sectionNodes=[];
  groups.forEach(function(spec,index){
    var entries=spec.pages.filter(function(key){return byPage.has(key);});
    if(!entries.length)return;
    var section=document.createElement('section');section.className='nav-group is-collapsed';section.dataset.v1449Group=String(index);
    var head=document.createElement('button');head.type='button';head.className='nav-group-toggle';head.setAttribute('aria-expanded','false');
    var listId='v1449-nav-items-'+index;head.setAttribute('aria-controls',listId);
    head.innerHTML='<span class="nav-group-icon">'+icon(spec.icon)+'</span><span class="nav-group-title"></span><span class="nav-group-arrow" aria-hidden="true"></span>';
    head.querySelector('.nav-group-title').textContent=spec.title;
    var list=document.createElement('div');list.className='nav-group-items';list.id=listId;list.setAttribute('role','group');list.setAttribute('aria-label',spec.title);
    entries.forEach(function(key){list.appendChild(buildItem(key,byPage.get(key)));});
    section.appendChild(head);section.appendChild(list);nav.appendChild(section);sectionNodes.push(section);
    head.addEventListener('click',function(){
      var shouldOpen=section.classList.contains('is-collapsed');
      sectionNodes.forEach(function(group){setOpen(group,false);});
      if(shouldOpen)setOpen(section,true);
      updateVisibility();
    });
  });
  var assigned=new Set(groups.reduce(function(a,g){return a.concat(g.pages);},[]));
  var extras=Array.from(byPage.keys()).filter(function(key){return !assigned.has(key);});
  if(extras.length){
    var section=document.createElement('section');section.className='nav-group is-collapsed';section.dataset.v1449Group='extras';
    var head=document.createElement('button');head.type='button';head.className='nav-group-toggle';head.setAttribute('aria-expanded','false');
    head.innerHTML='<span class="nav-group-icon">'+icon('layout')+'</span><span class="nav-group-title">Tiện ích khác</span><span class="nav-group-arrow" aria-hidden="true"></span>';
    var list=document.createElement('div');list.className='nav-group-items';list.setAttribute('role','group');
    extras.forEach(function(key){list.appendChild(buildItem(key,byPage.get(key)));});
    section.appendChild(head);section.appendChild(list);nav.appendChild(section);sectionNodes.push(section);
    head.addEventListener('click',function(){var open=section.classList.contains('is-collapsed');sectionNodes.forEach(function(g){setOpen(g,false);});if(open)setOpen(section,true);updateVisibility();});
  }
  function setOpen(section,open){section.classList.toggle('is-collapsed',!open);var h=section.querySelector('.nav-group-toggle');if(h)h.setAttribute('aria-expanded',String(!!open));}
  function itemVisible(button){return !!button && !button.hidden && getComputedStyle(button).display!=='none';}
  function updateVisibility(){
    sectionNodes.forEach(function(section){var hasVisible=Array.from(section.querySelectorAll('.nav-item')).some(itemVisible);section.hidden=!hasVisible;});
    nav.querySelectorAll('.nav-item').forEach(function(button){if(button.classList.contains('active')&&itemVisible(button))button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');});
  }
  function openActiveGroup(fallback){
    var active=nav.querySelector('.nav-item.active');
    var target=active&&active.closest('.nav-group');
    if(target&&target.hidden)target=null;
    if(!target && fallback){target=sectionNodes.find(function(group){return !group.hidden;})||null;}
    if(target)sectionNodes.forEach(function(group){setOpen(group,group===target);});
    updateVisibility();
  }
  function sync(openCurrentRoute){
    updateVisibility();
    if(openCurrentRoute===true){openActiveGroup(true);return;}
    /* Preserve a deliberate user collapse. Only collapse a group if permission filtering hides it. */
    sectionNodes.forEach(function(group){if(group.hidden)setOpen(group,false);});
  }

  window.__v1449Navigation={groups:groups,allPages:Array.from(byPage.keys()),sync:function(){sync(false);},openActive:function(){sync(true);}};
  /* Replace the legacy v13 sync hook: it used to reopen the active group on every refresh. */
  window.__balangSyncGroupedNav=function(){sync(false);};
  nav.dataset.v1449Ready='1';
  var route=window.page||'dashboard';
  var activeButton=nav.querySelector('.nav-item[data-page="'+route.replace(/[^a-z0-9_-]/gi,'')+'"]');
  if(activeButton)activeButton.classList.add('active');
  if(typeof window.applyRoleVisibility==='function')window.applyRoleVisibility();
  if(typeof window.setActive==='function')window.setActive();
  sync(true);

  /* Keep the active group in sync when app code changes route or role. */
  if(typeof window.setActive==='function'&&!window.setActive.__v1449Wrapped){
    var previousSetActive=window.setActive;
    var wrappedSetActive=function(){var result=previousSetActive.apply(this,arguments);sync(true);return result;};
    wrappedSetActive.__v1449Wrapped=true;window.setActive=wrappedSetActive;
  }
  if(typeof window.applyRoleVisibility==='function'&&!window.applyRoleVisibility.__v1449Wrapped){
    var previousApply=window.applyRoleVisibility;
    var wrappedApply=function(){var result=previousApply.apply(this,arguments);sync(false);return result;};
    wrappedApply.__v1449Wrapped=true;window.applyRoleVisibility=wrappedApply;
  }

  /* Mobile drawer: original route handlers and permission checks remain untouched. */
  var sidebar=document.querySelector('.sidebar');
  var topLeft=document.querySelector('.topbar > div:first-child');
  var backdrop=document.getElementById('v1448SidebarBackdrop');
  if(!backdrop){backdrop=document.createElement('button');backdrop.type='button';backdrop.id='v1448SidebarBackdrop';backdrop.setAttribute('aria-label','Đóng menu điều hướng');document.body.appendChild(backdrop);}
  function closeMenu(){document.body.classList.remove('v1448-menu-open');if(sidebar)sidebar.classList.remove('v1448-open');var toggle=document.getElementById('v1448MenuToggle');if(toggle)toggle.setAttribute('aria-expanded','false');}
  function openMenu(){document.body.classList.add('v1448-menu-open');if(sidebar)sidebar.classList.add('v1448-open');var toggle=document.getElementById('v1448MenuToggle');if(toggle)toggle.setAttribute('aria-expanded','true');}
  if(topLeft&&!document.getElementById('v1448MenuToggle')){
    topLeft.classList.add('v1448-top-left');
    var toggle=document.createElement('button');toggle.type='button';toggle.id='v1448MenuToggle';toggle.className='v1448-menu-toggle';toggle.setAttribute('aria-label','Mở menu điều hướng');toggle.setAttribute('aria-controls','nav');toggle.setAttribute('aria-expanded','false');toggle.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
    topLeft.insertBefore(toggle,topLeft.firstChild);toggle.addEventListener('click',function(){document.body.classList.contains('v1448-menu-open')?closeMenu():openMenu();});
  }
  backdrop.addEventListener('click',closeMenu);
  nav.querySelectorAll('.nav-item').forEach(function(button){button.addEventListener('click',function(){setTimeout(function(){sync();if(window.matchMedia('(max-width: 720px)').matches)closeMenu();},80);});});
  document.addEventListener('keydown',function(event){if(event.key==='Escape')closeMenu();});
  window.addEventListener('resize',function(){if(!window.matchMedia('(max-width: 720px)').matches)closeMenu();});
})();
