/* fieldpacket:house-js field-book/1
   The Fieldpacket house script. Canonical copy: templates/packet.js.
   Inlined verbatim into every packet by `fieldpacket stamp`; never edit it inside a packet.
   Progressive enhancement only: reading progress, contents, source names, print,
   copy-link and the sideways-scroll note. The packet reads and navigates without it. */
(function(){
  var d=document, root=d.documentElement;
  root.classList.add('js');
  var store={get:function(k){try{return localStorage.getItem(k)}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}}};

  function init(){
    var body=d.body;

    // Reading progress.
    var bar=d.querySelector('.progress i'), ticking=false;
    function progress(){
      var h=root.scrollHeight-window.innerHeight;
      bar.style.width=(h>0?Math.min(100,Math.max(0,window.scrollY/h*100)):0)+'%';
      ticking=false;
    }
    if(bar){
      window.addEventListener('scroll',function(){if(!ticking){ticking=true;requestAnimationFrame(progress)}},{passive:true});
      progress();
    }

    // Contents: current section, and the fold-down panel on narrow screens.
    var toc=d.getElementById('toc'), tocBtn=d.getElementById('tocBtn');
    if(toc&&tocBtn){
      var tocLabel=tocBtn.querySelector('.txt'), links={};
      [].forEach.call(toc.querySelectorAll('a[href^="#"]'),function(a){links[a.getAttribute('href').slice(1)]=a});
      var setOpen=function(open){toc.classList.toggle('open',open);tocBtn.setAttribute('aria-expanded',open?'true':'false')};
      tocBtn.addEventListener('click',function(){setOpen(!toc.classList.contains('open'))});
      toc.addEventListener('click',function(e){if(e.target.closest('a'))setOpen(false)});
      d.addEventListener('keydown',function(e){if(e.key==='Escape'&&toc.classList.contains('open')){setOpen(false);tocBtn.focus()}});
      if('IntersectionObserver' in window){
        var io=new IntersectionObserver(function(entries){
          entries.forEach(function(en){
            if(!en.isIntersecting)return;
            var a=links[en.target.id]; if(!a)return;
            Object.keys(links).forEach(function(k){links[k].removeAttribute('aria-current')});
            a.setAttribute('aria-current','true');
            if(tocLabel)tocLabel.textContent=(a.getAttribute('data-n')||'')+' '+a.textContent;
          });
        },{rootMargin:'-15% 0px -75% 0px'});
        [].forEach.call(d.querySelectorAll('.body section[id]'),function(s){io.observe(s)});
      }
    }

    // Citations: full source names, or numbers only. Offered only when the packet numbers its citations.
    var citeBtn=d.getElementById('citeBtn');
    if(citeBtn){
      if(!d.querySelector('a.cite[data-n]')){citeBtn.hidden=true}
      else{
        var setCites=function(names){
          body.classList.toggle('cites-compact',!names);
          citeBtn.setAttribute('aria-pressed',names?'true':'false');
        };
        setCites(store.get('fp-cites')!=='compact');
        citeBtn.addEventListener('click',function(){
          var names=citeBtn.getAttribute('aria-pressed')!=='true';
          setCites(names); store.set('fp-cites',names?'names':'compact');
        });
      }
    }

    var printBtn=d.getElementById('printBtn');
    if(printBtn)printBtn.addEventListener('click',function(){window.print()});

    // Copy a link to a section.
    [].forEach.call(d.querySelectorAll('.copy-link[data-copy]'),function(btn){
      btn.addEventListener('click',function(){
        var id=btn.getAttribute('data-copy'), url=location.href.split('#')[0]+'#'+id, label=btn.textContent;
        function done(){btn.textContent='Copied';setTimeout(function(){btn.textContent=label},1400)}
        if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(url).then(done,function(){location.hash='#'+id})}
        else{location.hash='#'+id}
      });
    });

    // Flag matrices that really do scroll sideways.
    function flag(){
      [].forEach.call(d.querySelectorAll('.tablewrap'),function(w){w.classList.toggle('scrolls',w.scrollWidth>w.clientWidth+4)});
    }
    flag(); window.addEventListener('resize',flag);
    if(d.fonts&&d.fonts.ready)d.fonts.ready.then(flag);
  }

  if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init);else init();
})();
/* /fieldpacket:house-js */
