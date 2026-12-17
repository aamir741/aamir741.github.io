(function(){
var root=document.querySelector('.hm-slider .slider');if(!root)return;
var tr=root.querySelector('.track');
// signed-in students (nav.js state): no teacher slide or teacher buttons
try{var me=JSON.parse(localStorage.getItem('caf3:student'));if(me&&me.google&&JSON.parse(localStorage.getItem('mx:signed'))!==0){
 [].slice.call(tr.children).forEach(function(s){if(s.dataset.name==='For teachers')s.remove()});
 [].slice.call(root.querySelectorAll('a[href$="#teachers"]')).forEach(function(a){a.remove()})}}catch(e){}
var sl=[].slice.call(tr.children),dots=root.querySelector('.dots'),
 still=matchMedia('(prefers-reduced-motion:reduce)').matches,N=sl.length,cur=0,el=0,hold=false,T=6000,t;
document.documentElement.classList.add('js');
sl.forEach(function(s,i){var b=document.createElement('button');b.type='button';b.className='dot';
 b.setAttribute('aria-label','Show slide '+(i+1)+': '+s.dataset.name);b.onclick=function(){go(i)};dots.appendChild(b)});
var ds=[].slice.call(dots.children);
function mark(i){cur=i;el=0;sl.forEach(function(s,k){s.classList.toggle('on',k===i);s.inert=k!==i});
 ds.forEach(function(d,k){d.classList.toggle('on',k===i);d.setAttribute('aria-current',k===i?'true':'false');d.style.setProperty('--p',still&&k===i?1:0)})}
function go(i){i=(i+N)%N;tr.scrollTo({left:i*tr.clientWidth,behavior:still?'auto':'smooth'});mark(i)}
root.querySelector('.prev').onclick=function(){go(cur-1)};root.querySelector('.next').onclick=function(){go(cur+1)};
tr.addEventListener('scroll',function(){clearTimeout(t);t=setTimeout(function(){var i=Math.round(tr.scrollLeft/tr.clientWidth);if(i!==cur)mark(i)},90)},{passive:true});
function chk(){setTimeout(function(){hold=!!root.querySelector(':focus-visible')},0)}
['mouseenter','mouseleave','focusin','focusout'].forEach(function(e){root.addEventListener(e,chk)});
setInterval(function(){if(hold||document.hidden)return;el+=60;ds[cur].style.setProperty('--p',Math.min(el/T,1));if(el>=T)go(cur+1)},60);
addEventListener('resize',function(){tr.scrollTo({left:cur*tr.clientWidth,behavior:'auto'})});
mark(0);
})();
