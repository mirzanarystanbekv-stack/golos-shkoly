/* One explicit appearance preference for the landing, auth and workspace. */
(function(){
 if(typeof window==='undefined'||window.KasipTheme)return;
 const key='kasip-theme',eventName='kasip-theme-changed',root=document.documentElement;
 function readStored(){try{const value=localStorage.getItem(key)||localStorage.getItem('folio-theme');if(value==='dark'||value==='light')return value}catch{}return 'light'}
 let current=readStored();
 function get(){return current}
 function apply(value){const theme=value==='dark'?'dark':'light';current=theme;root.dataset.theme=theme;root.dataset.kasipThemeReady='true';root.style.colorScheme=theme;const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=theme==='dark'?'#1c211c':'#f7f5ee';window.dispatchEvent(new CustomEvent(eventName,{detail:theme}));return theme}
 function set(value){const theme=value==='dark'?'dark':'light';try{localStorage.setItem(key,theme);localStorage.setItem('folio-theme',theme)}catch{}return apply(theme)}
 function subscribe(listener){const onChange=e=>listener(e.detail);window.addEventListener(eventName,onChange);return()=>window.removeEventListener(eventName,onChange)}
 window.KasipTheme={get,set,subscribe};
 apply(get());
 window.addEventListener('storage',e=>{if(e.key===key||e.key==='folio-theme'||e.key===null)apply(readStored())});
 window.addEventListener('pageshow',()=>apply(readStored()));
 // Route commits restore the server's <html> attributes. They can remove the
 // ready marker without changing data-theme; the pre-boot CSS then turns light.
 // Restore both attributes from the existing preference after every such commit.
 new MutationObserver(()=>{if(root.dataset.theme!==get()||root.dataset.kasipThemeReady!=='true')apply(get())}).observe(root,{attributes:true,attributeFilter:['data-theme','data-kasip-theme-ready']});
})();

