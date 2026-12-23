
(()=>{
'use strict';
const canvas=document.getElementById('game'),ctx=canvas.getContext('2d'),overlay=document.getElementById('overlay');
const $=id=>document.getElementById(id);
let W=800,H=500,dpr=1,raf=0,last=0,active=false,paused=false,over=false;
let player,boss,shots=[],enemyShots=[],particles=[],score=0,wave=1,tick=0,spawn=0,fireCooldown=0;
const keys={up:false,down:false,left:false,right:false,fire:false};
const habits={up:0,down:0,left:0,right:0,fire:0};
let dominant='none',adapt=0,trail=[],messageTimer=0,bestScore=0,soundEnabled=true,audioCtx=null,platformAudioEnabled=window.HABIT_AUDIO_ENABLED!==false,hostPaused=false;
let rewardedBonusReady=false,rewardedRequestPending=false,rewardedPurpose='',bossDefeatedAt=0,continueUsed=false;
const savedProgress=window.HABIT_SAVE||{};bestScore=Number(savedProgress.bestScore)||0;soundEnabled=savedProgress.soundEnabled!==false;

function tone(freq,duration=.07,wave='sine',volume=.025){if(!soundEnabled||!platformAudioEnabled)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;audioCtx=audioCtx||new AC();if(audioCtx.state==='suspended')audioCtx.resume();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=wave;o.frequency.setValueAtTime(freq,audioCtx.currentTime);g.gain.setValueAtTime(volume,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration);}catch(_){}}
function resize(){const r=canvas.getBoundingClientRect();dpr=Math.min(devicePixelRatio||1,2);W=Math.max(300,r.width);H=Math.max(180,r.height);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);if(player){player.x=Math.min(W-24,Math.max(24,player.x));player.y=Math.min(H-24,Math.max(24,player.y));}}
new ResizeObserver(resize).observe(canvas);resize();
function reset(){player={x:W/2,y:H*.78,r:10,hp:100,speed:230,inv:2.0,power:1};boss={x:W/2,y:H*.2,r:22,hp:100,max:100,phase:0,attack:1.0,adaptClock:0,form:1};shots=[];enemyShots=[];particles=[];score=0;wave=1;tick=0;spawn=0;fireCooldown=0;bossDefeatedAt=0;continueUsed=false;for(const k in habits)habits[k]=0;dominant='none';adapt=0;trail=[];over=false;updateHud();}
function say(s){$('message').textContent=s;messageTimer=2.6;}
function saveProgress(){try{window.bridge.storage.set(['habit_exe_best','habit_exe_sound'],[bestScore,soundEnabled]).catch(()=>{});}catch(_){}}
function updateHud(){const best=$('best');if(best)best.textContent=String(bestScore).padStart(4,'0');$('hp').textContent=Math.max(0,Math.ceil(player?.hp||0));$('wave').textContent=String(wave).padStart(2,'0');$('score').textContent=String(score).padStart(4,'0');$('adapt').textContent=Math.round(adapt*100)+'%';$('bossHp').textContent=Math.max(0,Math.ceil((boss?.hp||0)/(boss?.max||100)*100))+'%';}
function burst(x,y,color,n=8){for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,v=35+Math.random()*150;particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.35+Math.random()*.45,color});}}
function moveVector(){let x=(keys.right?1:0)-(keys.left?1:0),y=(keys.down?1:0)-(keys.up?1:0);if(x&&y){x*=.707;y*=.707}return{x,y};}
function shoot(){if(fireCooldown>0||bossDefeatedAt>0)return;fireCooldown=.105;tone(420,.045,'square',.018);const dx=boss.x-player.x,dy=boss.y-player.y,len=Math.hypot(dx,dy)||1;shots.push({x:player.x,y:player.y-12,vx:dx/len*900,vy:dy/len*900,r:6,life:1.5});habits.fire+=.12;}
function adaptBrain(dt){
 const total=habits.up+habits.down+habits.left+habits.right;
 if(total>.12){const previous=adapt;let k=Object.keys(habits).filter(k=>k!=='fire').sort((a,b)=>habits[b]-habits[a])[0];dominant=k;const share=habits[k]/total;adapt=Math.max(0,Math.min(.95,(share-.25)*1.7));if(adapt>.18&&previous<=.18)say('PATTERN DETECTED // '+k.toUpperCase());}
 for(const k in habits)habits[k]*=Math.pow(.9995,dt*60);
}
function bossAttack(dt){
 if(bossDefeatedAt>0)return;
 boss.phase+=dt;boss.attack-=dt;boss.adaptClock+=dt;
 if(boss.attack<=0){const dx=player.x-boss.x,dy=player.y-boss.y,len=Math.hypot(dx,dy)||1;
   const speed=95+wave*4;
   if(adapt>.18&&dominant!=='none'){
    // Predict the escape lane the player keeps choosing, then cover it with a three-shot spread.
    let tx=player.x,ty=player.y;
    const lead=105+Math.min(55,wave*7);
    if(dominant==='left')tx-=lead;if(dominant==='right')tx+=lead;if(dominant==='up')ty-=lead;if(dominant==='down')ty+=lead;
    const a=Math.atan2(ty-boss.y,tx-boss.x),spread=.16+adapt*.10;
    const counterSpeed=speed*(1+adapt*.16);
    for(let i=-1;i<=1;i++){let q=a+i*spread;enemyShots.push({x:boss.x,y:boss.y,vx:Math.cos(q)*counterSpeed,vy:Math.sin(q)*counterSpeed,r:6,life:4});}
    say('HUNTER LEARNED: '+dominant.toUpperCase()+' // ESCAPE LANE DENIED');
   }else if(wave>=3){
    // Later waves add a readable fan even before the hunter has learned a strong habit.
    const a=Math.atan2(dy,dx),spread=.24;
    for(let i=-1;i<=1;i++){let q=a+i*spread;enemyShots.push({x:boss.x,y:boss.y,vx:Math.cos(q)*speed,vy:Math.sin(q)*speed,r:6,life:4});}
    say('HUNTER PATTERN SHIFT // BREAK YOUR RHYTHM');
   }else{
    enemyShots.push({x:boss.x,y:boss.y,vx:dx/len*speed,vy:dy/len*speed,r:6,life:4});
   }
   boss.attack=Math.max(1.05,2.35-wave*.075);
 }
 // The boss slowly drifts to keep the arena alive, but does not instantly track the player.
 const targetX=player.x+(dominant==='left'?90:dominant==='right'?-90:0);
 boss.x+=(Math.max(45,Math.min(W-45,targetX))-boss.x)*dt*.22;
 boss.y=H*.18+Math.sin(boss.phase*1.2)*H*.035;
}
function update(dt){
 tick+=dt;fireCooldown-=dt;if(bossDefeatedAt>0){bossDefeatedAt-=dt;for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;if(p.life<=0)particles.splice(i,1);}if(bossDefeatedAt<=0){wave++;boss={x:W/2,y:H*.18,r:Math.min(34,22+Math.floor((wave-1)/2)*3),hp:100+(wave-1)*18,max:100+(wave-1)*18,phase:0,attack:1.1,adaptClock:0,form:wave};enemyShots=[];player.power=Math.min(4,player.power+1);player.hp=Math.min(100,player.hp+15);player.inv=1.4;shots=[];say('LEVEL '+wave+' // HUNTER MUTATED // WEAPON POWER '+player.power);tone(560,.2,'sine',.04);}updateHud();return;}if(messageTimer>0)messageTimer-=dt;else $('message').textContent='The hunter is watching your movement.';
 const v=moveVector();player.x=Math.max(16,Math.min(W-16,player.x+v.x*player.speed*dt));player.y=Math.max(16,Math.min(H-16,player.y+v.y*player.speed*dt));
 if(v.x<0)habits.left+=dt;if(v.x>0)habits.right+=dt;if(v.y<0)habits.up+=dt;if(v.y>0)habits.down+=dt;
 // Reward staying alive, but keep the main score tied to accurate hits and cleared waves.
 if(Math.floor(tick)!==Math.floor(tick-dt))score+=1;
 if(keys.fire)shoot();adaptBrain(dt);bossAttack(dt);
 if(player.inv>0)player.inv-=dt;
 for(let i=shots.length-1;i>=0;i--){let s=shots[i];if(bossDefeatedAt<=0){const aim=Math.atan2(boss.y-s.y,boss.x-s.x),speed=900;s.vx=Math.cos(aim)*speed;s.vy=Math.sin(aim)*speed;}s.x+=s.vx*dt;s.y+=s.vy*dt;s.life-=dt;if(s.life<=0||s.x<0||s.x>W||s.y<0||s.y>H){shots.splice(i,1);continue;}if(Math.hypot(s.x-boss.x,s.y-boss.y)<s.r+boss.r+15){boss.hp-=25+(player.power-1)*4;score+=10;tone(185,.035,'triangle',.012);burst(s.x,s.y,'#67e8f9',7);shots.splice(i,1);if(boss.hp<=0&&bossDefeatedAt<=0){boss.hp=0;bossDefeatedAt=1.35;enemyShots=[];score+=250+wave*75;tone(520,.16,'sine',.04);say('HUNTER DEFEATED // LEVEL CLEAR');burst(boss.x,boss.y,'#a78bfa',42);}}}
 for(let i=enemyShots.length-1;i>=0;i--){let s=enemyShots[i];s.x+=s.vx*dt;s.y+=s.vy*dt;s.life-=dt;if(s.life<=0||s.x< -20||s.x>W+20||s.y< -20||s.y>H+20){enemyShots.splice(i,1);continue;}if(Math.hypot(s.x-player.x,s.y-player.y)<s.r+player.r&&player.inv<=0){player.hp-=34;tone(95,.18,'sawtooth',.045);player.inv=.55;burst(player.x,player.y,'#fb7185',15);enemyShots.splice(i,1);say('HIT // '+Math.max(0,player.hp)+' CORE LEFT');if(player.hp<=0){player.hp=0;updateHud();endGame();return;}}}
 for(let i=particles.length-1;i>=0;i--){let p=particles[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;if(p.life<=0)particles.splice(i,1);}
 updateHud();
}
function draw(){
 ctx.clearRect(0,0,W,H);ctx.fillStyle='#080d19';ctx.fillRect(0,0,W,H);
 // grid and ambient scanlines
 ctx.strokeStyle='#17243a';ctx.lineWidth=1;for(let x=0;x<W;x+=34){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()}for(let y=0;y<H;y+=34){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}
 const glow=ctx.createRadialGradient(W/2,H*.3,5,W/2,H*.3,Math.max(W,H)*.65);glow.addColorStop(0,'#162b4855');glow.addColorStop(1,'#080d1900');ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
 // Show the hunter's wind-up so counterattacks feel readable, not random.
 if(boss&&boss.attack<.48){ctx.save();ctx.globalAlpha=.22+(1-boss.attack/.48)*.38;ctx.strokeStyle=adapt>.18?'#fb7185':'#a78bfa';ctx.lineWidth=2;ctx.setLineDash([5,6]);ctx.beginPath();ctx.moveTo(boss.x,boss.y);ctx.lineTo(player.x,player.y);ctx.stroke();ctx.beginPath();ctx.arc(boss.x,boss.y,30+(1-boss.attack/.48)*22,0,Math.PI*2);ctx.stroke();ctx.restore();}
 // Adaptive state is visible as a separate warning ring.
 if(adapt>.18&&dominant!=='none'){ctx.save();ctx.globalAlpha=.10+adapt*.12;ctx.strokeStyle='#fb7185';ctx.setLineDash([7,8]);ctx.lineWidth=2;ctx.beginPath();ctx.arc(boss.x,boss.y,75+adapt*60,0,Math.PI*2);ctx.stroke();ctx.restore();}
 // Adaptive biological monster: hunched torso, skull, shoulders, long arms and glowing eyes.
 if(boss){ctx.save();ctx.translate(boss.x,boss.y);const pulse=1+Math.sin(boss.phase*3)*.025;ctx.scale(pulse,pulse);ctx.shadowBlur=24;ctx.shadowColor='#b85d58';
 const skins=[['#302d32','#62534e','#f16b57'],['#283b35','#547968','#a8f078'],['#382d43','#76517f','#e7a3ff'],['#3c2929','#87504a','#ffd166']];const skin=skins[(Math.max(1,boss.form||1)-1)%skins.length];ctx.globalAlpha=bossDefeatedAt>0?Math.max(.12,bossDefeatedAt/1.35):1;ctx.fillStyle=skin[0];ctx.beginPath();ctx.ellipse(0,8,boss.r*1.08,boss.r*1.38,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle=skin[1];ctx.beginPath();ctx.ellipse(0,-boss.r*.62,boss.r*.68,boss.r*.75,-.08,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#171a22';ctx.beginPath();ctx.moveTo(-boss.r*.48,-boss.r*.92);ctx.lineTo(-boss.r*.95,-boss.r*1.65);ctx.lineTo(-boss.r*.18,-boss.r*1.22);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(boss.r*.48,-boss.r*.92);ctx.lineTo(boss.r*.95,-boss.r*1.65);ctx.lineTo(boss.r*.18,-boss.r*1.22);ctx.closePath();ctx.fill();
 ctx.strokeStyle='#51423f';ctx.lineWidth=Math.max(6,boss.r*.38);ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-boss.r*.72,-2);ctx.lineTo(-boss.r*1.35,boss.r*.9);ctx.moveTo(boss.r*.72,-2);ctx.lineTo(boss.r*1.35,boss.r*.9);ctx.stroke();
 ctx.fillStyle=skin[2];ctx.shadowBlur=14;ctx.shadowColor=skin[2];ctx.fillRect(-boss.r*.43,-boss.r*.72,5,3);ctx.fillRect(boss.r*.18,-boss.r*.72,5,3);
 ctx.restore();ctx.globalAlpha=1;ctx.fillStyle='#293650';ctx.fillRect(boss.x-35,boss.y-boss.r-25,70,5);ctx.fillStyle='#e27a68';ctx.fillRect(boss.x-35,boss.y-boss.r-25,70*Math.max(0,boss.hp/boss.max),5);}
 // Human survivor: layered silhouette with head, torso, limbs and field gear.
 if(player){ctx.save();ctx.translate(player.x,player.y);ctx.globalAlpha=player.inv>0&&Math.floor(tick*18)%2===0?.38:1;ctx.shadowBlur=18;ctx.shadowColor='#b9d7e8';ctx.fillStyle='#293745';ctx.beginPath();ctx.ellipse(0,2,10,15,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#78858c';ctx.beginPath();ctx.ellipse(0,-11,6,7,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#121a24';ctx.fillRect(-8,-1,16,5);ctx.strokeStyle='#a5b5bd';ctx.lineWidth=4;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-6,-2);ctx.lineTo(-11,8);ctx.moveTo(6,-2);ctx.lineTo(11,8);ctx.moveTo(-4,12);ctx.lineTo(-6,22);ctx.moveTo(4,12);ctx.lineTo(7,22);ctx.stroke();ctx.fillStyle='#d2b08a';ctx.fillRect(8,-5,5,3);ctx.restore();}

 for(const s of shots){ctx.fillStyle='#67e8f9';ctx.shadowBlur=12;ctx.shadowColor='#67e8f9';ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;}
 for(const s of enemyShots){ctx.fillStyle='#fb7185';ctx.shadowBlur=12;ctx.shadowColor='#fb7185';ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;}
 for(const p of particles){ctx.globalAlpha=Math.max(0,p.life);ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,3,3)}ctx.globalAlpha=1;
 // tiny habit readout
 ctx.fillStyle='#8294b3';ctx.font='9px system-ui';ctx.fillText('PATTERN: '+(dominant==='none'?'NONE':dominant.toUpperCase()+'  '+Math.round(adapt*100)+'%'),12,H-12);
 if(paused){ctx.fillStyle='#050914bb';ctx.fillRect(0,0,W,H);ctx.textAlign='center';ctx.fillStyle='#67e8f9';ctx.font='900 28px system-ui';ctx.fillText('PAUSED',W/2,H/2);ctx.fillStyle='#aebbd1';ctx.font='11px system-ui';ctx.fillText('TAP RESUME OR PRESS P',W/2,H/2+24);ctx.textAlign='left';}
}
function loop(now){if(!active||paused||hostPaused)return;const dt=Math.min(.033,(now-last)/1000||0);last=now;update(dt);draw();if(active)raf=requestAnimationFrame(loop);}
function showMenuPanel(title,body){const p=$('menuSubpanel');p.hidden=false;p.innerHTML='<h2>'+title+'</h2><p>'+body+'</p><button class="secondary" id="closePanel">BACK</button>';$('closePanel').addEventListener('click',()=>p.hidden=true);}
$('how').addEventListener('click',()=>showMenuPanel('SURVIVE THE HUNTER','Move with WASD / arrow keys or the touch pad. Fire with Space or FIRE. Repeating one direction teaches the monster your escape habit. Change direction or deliberately bait its prediction to survive.'));
$('settings').addEventListener('click',()=>{showMenuPanel('FIELD SETTINGS','Sound effects: '+(soundEnabled?'ON':'OFF')+'. Use the touch pad and FIRE button on mobile, or WASD / arrow keys and Space on keyboard.');const p=$('menuSubpanel'),toggle=document.createElement('button');toggle.className='secondary';toggle.textContent=soundEnabled?'MUTE SOUND':'ENABLE SOUND';toggle.addEventListener('click',()=>{soundEnabled=!soundEnabled;toggle.textContent=soundEnabled?'MUTE SOUND':'ENABLE SOUND';p.querySelector('p').textContent='Sound effects: '+(soundEnabled?'ON':'OFF')+'. Use the touch pad and FIRE button on mobile, or WASD / arrow keys and Space on keyboard.';saveProgress();if(soundEnabled)tone(440,.1,'sine',.03);});p.insertBefore(toggle,p.querySelector('button'));});

function requestRewarded(purpose){const ads=window.bridge&&window.bridge.advertisement;if(rewardedRequestPending||!ads||ads.isRewardedSupported!==true||typeof ads.showRewarded!=='function'){say('REWARDED VIDEO NOT AVAILABLE ON THIS PLATFORM');return;}rewardedPurpose=purpose;rewardedRequestPending=true;try{ads.showRewarded(purpose);}catch(_){rewardedRequestPending=false;rewardedPurpose='';say('AD COULD NOT START // TRY AGAIN');}}
function setupRewardedAds(){const button=$('rewardAd');const ads=window.bridge&&window.bridge.advertisement;if(!button||!ads||ads.isRewardedSupported!==true||typeof ads.showRewarded!=='function'){if(button)button.hidden=true;}else{button.hidden=false;button.addEventListener('click',()=>{if(rewardedBonusReady)return;button.disabled=true;button.textContent='AD · LOADING...';requestRewarded('start_bonus');});}try{ads.on(window.bridge.EVENT_NAME.REWARDED_STATE_CHANGED,state=>{if(state==='opened'){hostPaused=true;cancelAnimationFrame(raf);clearInputs();}else if(state==='rewarded'&&rewardedRequestPending){const purpose=rewardedPurpose;rewardedRequestPending=false;rewardedPurpose='';if(purpose==='continue_run'){continueUsed=true;player.hp=100;player.inv=2;over=false;active=true;paused=false;overlay.style.display='none';$('pause').style.display='inline-block';$('mute').style.display='inline-block';hostPaused=false;last=performance.now();say('CONTINUE GRANTED // SURVIVE');raf=requestAnimationFrame(loop);}else{rewardedBonusReady=true;const b=$('rewardAd');if(b){b.disabled=true;b.textContent='AD · BONUS READY';}say('AD COMPLETE // +250 BONUS READY');}}else if(state==='failed'){const purpose=rewardedPurpose;rewardedRequestPending=false;rewardedPurpose='';hostPaused=false;if(purpose==='continue_run'){const c=$('continueAd');if(c){c.disabled=false;c.textContent='WATCH AD · CONTINUE RUN';}}else{const b=$('rewardAd');if(b){b.disabled=false;b.textContent='AD · WATCH: +250 BONUS';}}say('AD FAILED // NO REWARD GRANTED');}else if(state==='closed'){const purpose=rewardedPurpose;hostPaused=false;if(purpose==='continue_run'){const c=$('continueAd');if(c){c.disabled=false;c.textContent='WATCH AD · CONTINUE RUN';}}else if(purpose==='start_bonus'&&!rewardedBonusReady){const b=$('rewardAd');if(b){b.disabled=false;b.textContent='AD · WATCH: +250 BONUS';}}if(active&&!paused){last=performance.now();raf=requestAnimationFrame(loop);}rewardedRequestPending=false;rewardedPurpose='';}});}catch(_){if(button)button.hidden=true;}}

function start(){ const sub=$('menuSubpanel');if(sub)sub.hidden=true;tone(330,.09,'sine',.03);try{window.bridge.platform.sendMessage('level_started');}catch(_){}cancelAnimationFrame(raf);clearInputs();resize();reset();if(rewardedBonusReady){score+=250;rewardedBonusReady=false;}updateHud();paused=false;$('pause').style.display='inline-block';$('pause').textContent='PAUSE';$('mute').style.display='inline-block';syncMuteButton();overlay.style.display='none';active=true;last=performance.now();say('SURVIVE. AND STOP BEING PREDICTABLE.');raf=requestAnimationFrame(loop);}
function endGame(){active=false;paused=false;tone(78,.42,'sawtooth',.05);$('pause').style.display='none';$('mute').style.display='none';over=true;bestScore=Math.max(bestScore,score);saveProgress();try{window.bridge.platform.sendMessage('level_failed');}catch(_){}draw();overlay.style.display='flex';overlay.innerHTML='<div class="panel"><div class="kicker">SESSION TERMINATED</div><h1>IT KNOWS<br><span>YOU.</span></h1><p>Score: <b>'+score+'</b> · Best: <b>'+bestScore+'</b> · Level reached: <b>'+wave+'</b><br>'+(continueUsed?'Continue already used this run.':'Watch one rewarded video to continue this run once.')+'</p><div class="actions">'+(!continueUsed?'<button id="continueAd">WATCH AD · CONTINUE RUN</button>':'')+'<button id="again">RUN IT BACK</button></div></div>';$('again').addEventListener('click',start);const c=$('continueAd');if(c)c.addEventListener('click',()=>{c.disabled=true;c.textContent='LOADING REWARDED VIDEO...';requestRewarded('continue_run');});}
$('start').addEventListener('click',start);
function togglePause(){if(!active)return;paused=!paused;clearInputs();if(paused){cancelAnimationFrame(raf);$('pause').textContent='RESUME';say('PAUSED // TAKE A BREATH');draw();}else{$('pause').textContent='PAUSE';if(!hostPaused){last=performance.now();raf=requestAnimationFrame(loop);}}}
$('pause').addEventListener('click',togglePause);
function syncMuteButton(){const b=$('mute');if(b){b.textContent=soundEnabled?'SOUND: ON':'SOUND: OFF';b.setAttribute('aria-label',soundEnabled?'Mute sound':'Enable sound');}}
$('mute').addEventListener('click',()=>{soundEnabled=!soundEnabled;saveProgress();syncMuteButton();if(soundEnabled)tone(440,.08,'sine',.025);});
syncMuteButton();
window.addEventListener('keydown',e=>{if((e.key==='p'||e.key==='P')&&active){if(!e.repeat)togglePause();e.preventDefault();return;}if(!active||paused)return;const map={ArrowUp:'up',w:'up',ArrowDown:'down',s:'down',ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',' ':'fire'};const k=map[e.key]||map[e.key.toLowerCase()];if(k){if(!keys[k]&&k!=='fire')habits[k]+=.06;keys[k]=true;if(k==='fire'&&active)shoot();e.preventDefault();}});
window.addEventListener('keyup',e=>{const map={ArrowUp:'up',w:'up',ArrowDown:'down',s:'down',ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',' ':'fire'};const k=map[e.key]||map[e.key.toLowerCase()];if(k)keys[k]=false;});
function bindHold(button,key){
 let pointer=null;
 button.addEventListener('pointerdown',e=>{e.preventDefault();if(!active||paused)return;pointer=e.pointerId;if(!keys[key]&&key!=='fire')habits[key]+=.06;keys[key]=true;if(key==='fire'&&active)shoot();try{button.setPointerCapture(pointer)}catch(_){}});
 const release=e=>{if(pointer===null||e.pointerId===pointer){keys[key]=false;pointer=null;}};
 button.addEventListener('pointerup',release);
 button.addEventListener('pointercancel',release);
 button.addEventListener('lostpointercapture',()=>{keys[key]=false;pointer=null;});
}
document.querySelectorAll('[data-dir]').forEach(b=>bindHold(b,b.dataset.dir));
bindHold($('fire'),'fire');
function clearInputs(){for(const k in keys)keys[k]=false;}
window.addEventListener('blur',clearInputs);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){clearInputs();if(active&&!paused){cancelAnimationFrame(raf);}if(audioCtx&&audioCtx.state==='running')audioCtx.suspend().catch(()=>{});}
 else {if(soundEnabled&&platformAudioEnabled&&audioCtx&&audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});if(active&&!paused&&!hostPaused){last=performance.now();raf=requestAnimationFrame(loop);}}
});
if('serviceWorker' in navigator && location.protocol.startsWith('http'))window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
draw();updateHud();setupRewardedAds();
try{window.bridge.platform.on(window.bridge.EVENT_NAME.PAUSE_STATE_CHANGED,isPaused=>{hostPaused=!!isPaused;clearInputs();if(hostPaused){cancelAnimationFrame(raf);if(active&&!paused)draw();}else if(active&&!paused){last=performance.now();raf=requestAnimationFrame(loop);}});window.bridge.platform.on(window.bridge.EVENT_NAME.AUDIO_STATE_CHANGED,isEnabled=>{platformAudioEnabled=!!isEnabled;if(audioCtx){if(platformAudioEnabled&&audioCtx.state==='suspended')audioCtx.resume();if(!platformAudioEnabled&&audioCtx.state==='running')audioCtx.suspend();}});}catch(_){}
requestAnimationFrame(()=>{document.getElementById('app').style.visibility='visible';requestAnimationFrame(()=>{try{window.bridge.setGameLoadingProgress(100);window.bridge.platform.sendMessage('game_ready');}catch(_){}});});
})();
