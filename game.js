const socket=io();
const $=id=>document.getElementById(id);
let state=null,me=null,keys={},lastMove=0,attackCooldown=0,stickVec={x:0,y:0};
const canvas=$("arena"),ctx=canvas.getContext("2d");
socket.on("connect",()=>$("lobbyMsg").textContent="서버 연결 완료");
socket.on("connect_error",()=>$("lobbyMsg").textContent="서버 연결 실패 — 서버를 실행해 주세요.");
$("create").onclick=()=>socket.emit("createRoom",{name:$("name").value},result);
$("join").onclick=()=>socket.emit("joinRoom",{name:$("name").value,code:$("roomCode").value},result);
function result(r){if(!r.ok){$("lobbyMsg").textContent=r.error;return}me=r.playerId;$("lobby").hidden=true;$("game").hidden=false;$("roomLabel").textContent=r.code}
socket.on("state",s=>{state=s;renderHud()});
function renderHud(){if(!state)return;$("wave").textContent=state.level;$("players").textContent=`${state.players.length} / 5`;$("party").innerHTML=state.players.map(p=>`<div class="member">✦ ${esc(p.name)} <b>${p.hp}/${p.maxHp} HP</b></div>`).join("");const p=state.players.find(x=>x.id===me);$("coins").textContent=p?.coins||0}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
window.addEventListener("keydown",e=>{keys[e.key.toLowerCase()]=true;if([" ","arrowup","arrowdown","arrowleft","arrowright"].includes(e.key.toLowerCase()))e.preventDefault();if(e.code==="Space")attack()});
window.addEventListener("keyup",e=>keys[e.key.toLowerCase()]=false);
function attack(){if(!state||Date.now()<attackCooldown)return;attackCooldown=Date.now()+350;const p=state.players.find(x=>x.id===me);if(!p)return;const target=state.enemies.filter(e=>Math.hypot(e.x-p.x,e.y-p.y)<145).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];if(target)socket.emit("attack",{targetId:target.id})}
$("attack").onclick=attack;
const stick=$("stick"),knob=$("knob");let dragging=false;
function stickMove(e){const r=stick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy,len=Math.hypot(dx,dy),max=35;if(len>max){dx=dx/len*max;dy=dy/len*max}stickVec={x:dx/max,y:dy/max};knob.style.transform=`translate(${dx}px,${dy}px)`}
stick.addEventListener("pointerdown",e=>{dragging=true;stick.setPointerCapture(e.pointerId);stickMove(e)});
stick.addEventListener("pointermove",e=>{if(dragging)stickMove(e)});
function release(){dragging=false;stickVec={x:0,y:0};knob.style.transform="translate(0,0)"}
stick.addEventListener("pointerup",release);stick.addEventListener("pointercancel",release);
function loop(){requestAnimationFrame(loop);if(!state||!me)return;let dx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0)+stickVec.x,dy=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0)+stickVec.y;let len=Math.hypot(dx,dy);if(len>1){dx/=len;dy/=len}const p=state.players.find(x=>x.id===me);if(p&&(dx||dy)&&Date.now()-lastMove>45){lastMove=Date.now();socket.emit("move",{x:p.x+dx*8,y:p.y+dy*8})}draw()}
function draw(){ctx.clearRect(0,0,900,600);ctx.fillStyle="#1c2c47";ctx.fillRect(0,0,900,600);
ctx.strokeStyle="#2c3e5d";ctx.lineWidth=1;for(let x=0;x<900;x+=50){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,600);ctx.stroke()}for(let y=0;y<600;y+=50){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(900,y);ctx.stroke()}
ctx.fillStyle="#314a62";for(let i=0;i<14;i++){let x=(i*137+40)%880,y=(i*83+60)%580;ctx.beginPath();ctx.arc(x,y,3+(i%3),0,Math.PI*2);ctx.fill()}
if(!state)return;const meP=state.players.find(p=>p.id===me),camX=meP?Math.max(0,Math.min(900,meP.x/2-450)):0,camY=meP?Math.max(0,Math.min(600,meP.y/2-300)):0;
function pos(o){return {x:o.x/2-camX,y:o.y/2-camY}}
for(const e of state.enemies){const q=pos(e);ctx.fillStyle=e.kind==="elite"?"#e68bff":"#74d9a0";ctx.beginPath();ctx.arc(q.x,q.y,e.kind==="elite"?18:13,0,Math.PI*2);ctx.fill();ctx.fillStyle="#20334a";ctx.fillRect(q.x-17,q.y-25,34,5);ctx.fillStyle="#ff758d";ctx.fillRect(q.x-17,q.y-25,34*e.hp/e.maxHp,5);ctx.fillStyle="#fff";ctx.font="10px sans-serif";ctx.textAlign="center";ctx.fillText(e.kind==="elite"?"ELITE":"슬라임",q.x,q.y+29)}
for(const p of state.players){const q=pos(p);ctx.fillStyle=p.id===me?"#ffd36f":"#91a5ff";ctx.beginPath();ctx.arc(q.x,q.y,14,0,Math.PI*2);ctx.fill();ctx.fillStyle="#26314a";ctx.beginPath();ctx.arc(q.x,q.y-4,5,0,Math.PI*2);ctx.fill();ctx.fillStyle="#fff";ctx.font="bold 11px sans-serif";ctx.fillText(p.name,q.x,q.y-23)}
}
loop();
