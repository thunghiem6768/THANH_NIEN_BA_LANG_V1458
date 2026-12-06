
(function(){
  'use strict';
  function setupMobileMenu(){
    /* Remove the non-working topbar menu; V1452 supplies one working floating control. */
    var oldTopbar=document.getElementById('v1448MenuToggle');
    if(oldTopbar) oldTopbar.remove();
    var oldBackdrop=document.getElementById('v1448SidebarBackdrop');
    if(oldBackdrop) oldBackdrop.remove();
    document.querySelectorAll('.v67-menu-button,.v67-menu-scrim,#v67MenuToggle,[data-v67-menu-toggle]').forEach(function(node){node.remove();});

    var sidebar=document.querySelector('.layout aside.sidebar')||document.querySelector('.sidebar');
    if(!sidebar) return;
    var toggle=document.getElementById('v1452MenuToggle');
    if(!toggle){
      toggle=document.createElement('button');toggle.type='button';toggle.id='v1452MenuToggle';
      toggle.setAttribute('aria-label','Mở thanh điều hướng');toggle.setAttribute('aria-controls','nav');toggle.setAttribute('aria-expanded','false');
      toggle.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
      document.body.appendChild(toggle);
    }
    var backdrop=document.getElementById('v1452SidebarBackdrop');
    if(!backdrop){backdrop=document.createElement('button');backdrop.type='button';backdrop.id='v1452SidebarBackdrop';backdrop.setAttribute('aria-label','Đóng thanh điều hướng');document.body.appendChild(backdrop);}
    function closeMenu(){document.body.classList.remove('v1448-menu-open');sidebar.classList.remove('v1448-open');toggle.setAttribute('aria-expanded','false');}
    function openMenu(){document.body.classList.add('v1448-menu-open');sidebar.classList.add('v1448-open');toggle.setAttribute('aria-expanded','true');}
    toggle.addEventListener('click',function(){if(document.body.classList.contains('v1448-menu-open'))closeMenu();else openMenu();});
    backdrop.addEventListener('click',closeMenu);
    sidebar.addEventListener('click',function(event){
      var route=event.target&&event.target.closest?event.target.closest('.nav-group-items .nav-item'):null;
      if(route) window.setTimeout(closeMenu,120);
    });
    document.addEventListener('keydown',function(event){if(event.key==='Escape')closeMenu();});
    window.addEventListener('resize',function(){if(!window.matchMedia('(max-width:720px), (pointer:coarse) and (max-width:1050px)').matches)closeMenu();});
  }

  function decorateQuizModal(){
    var modal=document.querySelector('#modalRoot .modal');
    if(!modal) return;
    modal.classList.add('v1452-quiz-modal');
    var formGrid=modal.querySelector('form>.formgrid')||modal.querySelector('form .formgrid');
    if(!formGrid) return;
    Array.prototype.slice.call(formGrid.children).forEach(function(field){
      if(!field.classList||!field.classList.contains('field')) return;
      var questionTitle=Array.prototype.slice.call(field.children).find(function(child){
        return child.tagName==='LABEL'&&!child.querySelector('input[type=radio],input[type=checkbox]');
      });
      if(questionTitle){field.classList.add('v1452-question-card');questionTitle.classList.add('v1452-question-title');}
      var choiceInputs=field.querySelectorAll('input[type=radio],input[type=checkbox]');
      if(!choiceInputs.length) return;
      field.classList.add('v1452-question-card');
      var list=field.querySelector(':scope > .v1452-answer-options');
      if(!list){list=document.createElement('div');list.className='v1452-answer-options';
        var optionLabels=Array.prototype.slice.call(field.querySelectorAll('label')).filter(function(label){return !!label.querySelector('input[type=radio],input[type=checkbox]');});
        optionLabels.forEach(function(label){list.appendChild(label);});
        field.appendChild(list);
      }
      list.querySelectorAll('label').forEach(function(label){
        var input=label.querySelector('input[type=radio],input[type=checkbox]');
        if(!input) return;
        label.classList.add('v1452-answer-option');label.removeAttribute('style');
        var textSpan=label.querySelector(':scope > .v1452-answer-text');
        if(!textSpan){
          var answerText=Array.prototype.slice.call(label.childNodes).filter(function(node){return node!==input;}).map(function(node){return node.textContent||'';}).join('').trim();
          label.textContent='';label.appendChild(input);
          textSpan=document.createElement('span');textSpan.className='v1452-answer-text';textSpan.textContent=answerText;label.appendChild(textSpan);
        }
        label.classList.toggle('is-selected',!!input.checked);
      });
    });
    if(modal.dataset.v1452AnswerEvents!=='1'){
      modal.dataset.v1452AnswerEvents='1';
      modal.addEventListener('change',function(event){
        var input=event.target;if(!input||!input.matches('input[type=radio],input[type=checkbox]'))return;
        if(input.type==='radio'){
          modal.querySelectorAll('input[type=radio]').forEach(function(other){if(other.name===input.name){var label=other.closest('label');if(label)label.classList.toggle('is-selected',other.checked);}});
        }else{var label=input.closest('label');if(label)label.classList.toggle('is-selected',input.checked);}
      });
    }
  }

  function hookQuizModal(){
    if(typeof window.modal!=='function'||window.modal.__v1452QuizHook)return;
    var original=window.modal;
    var wrapped=function(title){
      var result=original.apply(this,arguments);
      if(/^\s*Bài thi\s*:/i.test(String(title||'').replace(/<[^>]*>/g,''))){
        decorateQuizModal();
        if(window.requestAnimationFrame)window.requestAnimationFrame(decorateQuizModal);
        window.setTimeout(decorateQuizModal,40);
      }
      return result;
    };
    wrapped.__v1452QuizHook=true;window.modal=wrapped;
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setupMobileMenu();hookQuizModal();},{once:true});
  else{setupMobileMenu();hookQuizModal();}
})();
