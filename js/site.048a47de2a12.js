// Общие переходы страницы и меню ждут завершения CSS-анимации.
const siteTransition = {
  find(element, name) {
    return element.getAnimations().find(animation => animation.animationName === name);
  },
  anchor(element) {
    element.style.setProperty('--page-exit-origin', `${-element.getBoundingClientRect().top}px`);
  },
  finish(animation) {
    if (!animation) return;
    return new Promise(resolve => {
      const timeout = setTimeout(resolve, animation.effect.getComputedTiming().endTime + 80);
      animation.finished.catch(() => {}).then(() => {
        clearTimeout(timeout);
        resolve();
      });
    });
  },
  wait(element, name) {
    return this.finish(this.find(element, name));
  },
  navigate(url, restore) {
    // Если браузер остался на этой странице, возвращаем ей видимость.
    const timeout = setTimeout(restore, 1600);
    window.addEventListener('pagehide', () => clearTimeout(timeout), { once: true });
    try {
      location.assign(url.href);
    } catch {
      clearTimeout(timeout);
      restore();
    }
  }
};

// Preserve source navigation and the source's visible desktop/mobile menu.
document.querySelectorAll('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{const id=a.getAttribute('href').slice(1);const target=document.getElementById(id);if(target){e.preventDefault();if(a.classList.contains('skip-link'))target.focus({preventScroll:true});target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})}}));
// Source cursor styling is retained; initialization is independent of Taptop.
if(matchMedia('(hover:hover) and (pointer:fine)').matches&&!document.querySelector('.custom-cursor')){
 const cursor=document.createElement('div');
 cursor.className='custom-cursor hidden';cursor.setAttribute('aria-hidden','true');
 document.body.append(cursor);
 const clickable=el=>el?.closest?.('a,button,input,textarea,select,[role="button"],[role="scrollbar"],[onclick],[tabindex]:not([tabindex="-1"])');
 document.addEventListener('pointermove',e=>{
  cursor.style.left=e.clientX+'px';
  cursor.style.top=e.clientY+'px';
  cursor.classList.remove('hidden');document.documentElement.classList.add('custom-cursor-ready');
 },{passive:true});
 document.addEventListener('mouseover',e=>cursor.classList.toggle('hovered',!!clickable(e.target)),{passive:true});
 document.addEventListener('mousedown',e=>{if(e.button===0)cursor.classList.add('pressed');if(e.button===2)cursor.classList.add('right-pressed')});
 document.addEventListener('mouseup',()=>cursor.classList.remove('pressed','right-pressed'));
 document.addEventListener('mouseleave',()=>{cursor.classList.add('hidden');document.documentElement.classList.remove('custom-cursor-ready')});
 window.addEventListener('blur',()=>{cursor.classList.add('hidden');cursor.classList.remove('pressed','right-pressed');document.documentElement.classList.remove('custom-cursor-ready')});
}
// Desktop scrollbar lives in the page so the custom cursor can render above it.
(()=>{
 const media=matchMedia('(hover:hover) and (pointer:fine)');
 const root=document.documentElement;
 const track=document.createElement('div');track.className='portfolio-scrollbar';
 track.setAttribute('role','scrollbar');track.setAttribute('aria-label','Прокрутка страницы');
 track.setAttribute('aria-orientation','vertical');track.setAttribute('aria-controls','top');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');track.tabIndex=0;
 const thumb=document.createElement('div');thumb.className='portfolio-scrollbar-thumb';track.append(thumb);document.body.append(track);
 let dragging=false,startY=0,startScroll=0,travel=0,maxScroll=0,frame=0;
 function update(){
  frame=0;const enabled=media.matches;const height=window.innerHeight;
  maxScroll=Math.max(0,root.scrollHeight-height);
  const visible=enabled&&maxScroll>0;
  root.classList.toggle('custom-scroll-ready',visible);track.hidden=!visible;
  if(!visible)return;
  const thumbHeight=Math.min(height,Math.max(40,height*height/root.scrollHeight));
  travel=height-thumbHeight;
  thumb.style.height=thumbHeight+'px';thumb.style.transform='translateY('+(Math.min(maxScroll,Math.max(0,window.scrollY))/maxScroll*travel)+'px)';
  track.setAttribute('aria-valuenow',String(Math.round(window.scrollY/maxScroll*100)));
 }
 const schedule=()=>{if(!frame)frame=requestAnimationFrame(update)};
 const jump=y=>window.scrollTo({top:Math.max(0,Math.min(maxScroll,y)),behavior:'instant'});
 track.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;e.preventDefault();update();
  if(e.target!==thumb)jump((e.clientY-thumb.offsetHeight/2)/Math.max(1,travel)*maxScroll);
  dragging=true;startY=e.clientY;startScroll=window.scrollY;
  track.classList.add('dragging');track.setPointerCapture(e.pointerId);
 });
 track.addEventListener('pointermove',e=>{if(dragging)jump(startScroll+(e.clientY-startY)/Math.max(1,travel)*maxScroll)});
 const end=()=>{dragging=false;track.classList.remove('dragging')};
 track.addEventListener('pointerup',end);track.addEventListener('pointercancel',end);track.addEventListener('lostpointercapture',end);window.addEventListener('blur',end);
 track.addEventListener('keydown',e=>{
  const amount={ArrowDown:40,ArrowUp:-40,PageDown:innerHeight*.9,PageUp:-innerHeight*.9};
  if(e.key in amount){e.preventDefault();jump(scrollY+amount[e.key])}
  else if(e.key==='Home'){e.preventDefault();jump(0)}else if(e.key==='End'){e.preventDefault();jump(maxScroll)}
 });
 window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);window.addEventListener('load',schedule);media.addEventListener('change',schedule);
 new ResizeObserver(schedule).observe(document.body);update();
})();
// Original Taptop page transition: scale/fade out, then scale/fade in.
(()=>{
 const main=document.querySelector('.main');if(!main)return;
 let navigating=false;
 function restore() {
  main.classList.remove('leaving');
  main.style.removeProperty('--page-exit-origin');
  navigating=false;
 }
 function enter(atScroll=false) {
  if(atScroll) siteTransition.anchor(main);
  main.classList.add('page-returning');
  Promise.resolve(siteTransition.wait(main, 'scaleUp')).then(()=>{
   main.classList.remove('page-returning');
   main.style.removeProperty('--page-exit-origin');
  });
 }
 // Снимаем завершённую анимацию, чтобы карточки скроллились без трансформации всей страницы.
 Promise.resolve(siteTransition.wait(main, 'scaleUp')).then(()=>main.classList.add('page-arrived'));
 document.addEventListener('click',async event=>{
  const link=event.target.closest?.('a[href]');
  if(!link||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||link.hasAttribute('download')||(link.target&&link.target!=='_self'))return;
  const href=link.getAttribute('href');
  if(!href||href.startsWith('#'))return;
  const url=new URL(link.href,location.href);
  const localPage=location.protocol==='file:'&&url.protocol==='file:'&&/\.html$/i.test(url.pathname);
  const hostedPage=['http:','https:'].includes(url.protocol)&&url.origin===location.origin;
  if(!localPage&&!hostedPage)return;
  const pagePath=path=>path.replace(/\/index\.html$/i,'/');
  const samePage=pagePath(url.pathname)===pagePath(location.pathname)&&url.search===location.search;
  if(navigating){event.preventDefault();return;}
  const handled=!document.dispatchEvent(new CustomEvent('site:navigate',{cancelable:true,detail:{link,url,samePage}}));
  if(handled){event.preventDefault();return;}
  if(samePage&&!link.classList.contains('person'))return;
  if(matchMedia('(prefers-reduced-motion:reduce)').matches){
   if(samePage){event.preventDefault();window.scrollTo({top:0,behavior:'instant'});}
   return;
  }
  event.preventDefault();
  navigating=true;
  main.classList.remove('page-returning');
  siteTransition.anchor(main);
  main.classList.add('leaving');
  await siteTransition.wait(main,'scaleDown');
  if(!samePage){siteTransition.navigate(url,restore);return;}
  window.scrollTo({top:0,behavior:'instant'});
  restore();
  enter();
 });
 window.addEventListener('pageshow',event=>{
  restore();
  if(event.persisted)requestAnimationFrame(()=>{
   if(!navigating&&!document.documentElement.dataset.menuStage)enter(true);
  });
 });
})();

// Silent inline demos: no wrappers, overlays or native controls.
(()=>{
 const videos=[...document.querySelectorAll('video.article-demo')];
 if(!videos.length)return;
 const reduced=matchMedia('(prefers-reduced-motion:reduce)'),visible=new Set(),pending=new WeakSet(),posterReset=new WeakSet();
 const mayPlay=video=>!document.hidden&&!document.documentElement.classList.contains('menu-lock')&&visible.has(video)&&!reduced.matches;
 function stop(video,poster=false){
  video.pause();
  if(poster&&!posterReset.has(video)){posterReset.add(video);video.load()}
 }
 async function play(video){
  if(!mayPlay(video)||pending.has(video))return;
  pending.add(video);
  try{await video.play();posterReset.delete(video);if(!mayPlay(video))stop(video)}
  catch{if(mayPlay(video))stop(video,true)}finally{pending.delete(video)}
 }
 function sync(){for(const video of videos)if(reduced.matches)stop(video,true);else if(mayPlay(video))play(video);else stop(video)}
 const observer=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting&&entry.intersectionRatio>=.25)visible.add(entry.target);else visible.delete(entry.target)}sync()},{threshold:.25});
 for(const video of videos){
  video.muted=true;video.pause();
  video.addEventListener('play',()=>{if(!mayPlay(video))stop(video)});
  observer.observe(video);
 }
 reduced.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);
 document.addEventListener('site:menu-lock',sync);
 if(reduced.matches)sync();
})();

// A local symbol cloud forms an extruded 404; no external graphics libraries.
(()=>{
 const canvas=document.querySelector('.error-orbit');if(!canvas)return;
 const ctx=canvas.getContext('2d');if(!ctx)return;
 const mask=document.createElement('canvas');mask.width=360;mask.height=140;
 const pen=mask.getContext('2d');pen.font='900 128px monospace';pen.textAlign='center';pen.textBaseline='middle';pen.fillText('404',180,74);
 const pixels=pen.getImageData(0,0,360,140).data;
 const solid=(x,y)=>x>=0&&x<360&&y>=0&&y<140&&pixels[(y*360+x)*4+3]>100;
 const points=[];
 for(let y=0;y<140;y+=4)for(let x=0;x<360;x+=4)if(solid(x,y)){
  points.push([x-180,y-70,-16],[x-180,y-70,16]);
  if(!solid(x-4,y)||!solid(x+4,y)||!solid(x,y-4)||!solid(x,y+4))
   for(let z=-12;z<16;z+=4)points.push([x-180,y-70,z]);
 }
 // Границы фигуры для любого угла вращения вокруг вертикальной оси.
 let extentX=0,extentY=0;
 const cloud=points.map(([x,y,z])=>{
  const radius=Math.hypot(x,z);
  extentX=Math.max(extentX,radius/Math.sqrt(1-(radius/600)**2));
  extentY=Math.max(extentY,Math.abs(y)*600/(600-radius));
  return {x,y,z,screenX:0,depth:0};
 });
 const reduced=matchMedia('(prefers-reduced-motion:reduce)');
 let width=0,height=0,angle=-.35,last=0,frame=0,visible=false;
 function draw(){
  const dpr=Math.min(devicePixelRatio||1,2);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.globalAlpha=1;ctx.clearRect(0,0,width,height);
  const scale=Math.min(width/(2*extentX+5),height/(2*extentY+5)),co=Math.cos(angle),si=Math.sin(angle);
  for(const point of cloud){
   point.screenX=point.x*co+point.z*si;
   point.depth=-point.x*si+point.z*co;
  }
  cloud.sort((a,b)=>a.depth-b.depth);
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=Math.max(3,scale*4.3)+'px monospace';
  ctx.fillStyle='#7634e2';
  for(const {screenX,y,depth} of cloud){
   const perspective=600/(600-depth);
   ctx.globalAlpha=.55+(depth+190)/900;
   ctx.fillText(depth>0?'#':'+',width/2+screenX*scale*perspective,height/2+y*scale*perspective);
  }
 }
 function tick(now){frame=0;if(!visible||document.hidden||reduced.matches)return;if(now-last>=33){angle+=(Math.min(now-last,66)/1000)*.32;last=now;draw()}frame=requestAnimationFrame(tick)}
 function sync(){cancelAnimationFrame(frame);frame=0;last=performance.now();if(reduced.matches){angle=-.35;draw()}else if(visible&&!document.hidden)frame=requestAnimationFrame(tick)}
 new ResizeObserver(()=>{width=canvas.clientWidth;height=canvas.clientHeight;const dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);draw()}).observe(canvas);
 new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync()}).observe(canvas);
 reduced.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);
})();
