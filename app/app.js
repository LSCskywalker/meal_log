"use strict";
const meals=["1끼","2끼","3끼","4끼","간식"], defaultTargets={k:2390,c:300,p:140,f:70}, key="daily-meal-log-2390-v1";
const seeds=[
{id:"steak",name:"메디쏠라 부채살앤치킨스테이크",unit:"pack",base:1,k:470,c:48,p:29,f:18,sugar:1,carb:"label"},
{id:"rice",name:"햇반 흰쌀밥",unit:"g",base:210,k:315,c:70,p:5,f:1.5,carb:"label"},
{id:"chicken",name:"하림 닭가슴살",unit:"g",base:100,k:108,c:1,p:23,f:1.3,carb:"label"},
{id:"bread",name:"널담 고단백 저당 네모바게트",unit:"g",base:90,k:206,c:31,p:15,f:1.2,carb:"net"}];
const defaultFolders=[{id:"home",name:"집"},{id:"work",name:"회사"}];
const folderAll="@all",folderNone="@none";
const folderNameKey=s=>String(s??"").trim().normalize("NFKC").toLocaleLowerCase("ko-KR");
const validFolder=f=>f&&typeof f.id==="string"&&/^[a-zA-Z0-9_-]{1,100}$/.test(f.id)&&typeof f.name==="string"&&f.name.trim()&&f.name.length<=35;
const filteredFoods=(foods,query,folder)=>foods.filter(f=>(!folder||folder===folderAll||(folder===folderNone?!f.folderId:f.folderId===folder))&&foodMatches(f,query));
const metrics=["k","c","p","f"], exampleDay="2026-12-20";
const examples=[
 ["1끼",seeds[0],1],["1끼",seeds[1],210],
 ["2끼",seeds[0],1],["2끼",seeds[1],210],
 ["3끼",seeds[2],150],["3끼",{id:"sample-oil",name:"조리유 (예시)",unit:"g",base:20,k:180,c:0,p:0,f:20,carb:"label"},20],
 ["4끼",seeds[3],90],
 ["간식",{id:"sample-almond",name:"아몬드 (예시)",unit:"g",base:60,k:350,c:13,p:13,f:30,carb:"label"},60]
].map(([meal,food,amount],i)=>({id:"example-"+i,day:exampleDay,meal,food,amount}));
const scale=(food, amount)=>Object.fromEntries(metrics.map(k=>[k,food[k]*amount/food.base]));
const sum=entries=>entries.reduce((a,e)=>{const v=scale(e.food,e.amount);for(const k of metrics)a[k]+=v[k];return a},{k:0,c:0,p:0,f:0});
const dayStr=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
const shift=(s,n)=>{const [y,m,d]=s.split("-").map(Number);return dayStr(new Date(y,m-1,d+n,12));};
const koDays=["일","월","화","수","목","금","토"];
const fromDay=s=>{const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d,12);};
const weekOf=s=>Array.from({length:7},(_,i)=>shift(s,i-fromDay(s).getDay()));
const monthDays=(y,m)=>({leading:new Date(y,m,1,12).getDay(),length:new Date(y,m+1,0,12).getDate()});
const swipeDirection=(x,y)=>Math.abs(x)>=44&&Math.abs(x)>Math.abs(y)*1.2?(x<0?1:-1):0;
const searchKey=s=>String(s??"").normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}]/gu,"");
const foodMatches=(food,query)=>String(query??"").trim().split(/\s+/u).map(searchKey).filter(Boolean).every(t=>searchKey(food.name).includes(t));
const validN=(x,max=1000000)=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=max;
const wellFood=f=>f&&typeof f.id==="string"&&typeof f.name==="string"&&f.name.trim()&&f.name.length<=100&&["g","pack"].includes(f.unit)&&validN(f.base)&&f.base>0&&metrics.every(k=>validN(f[k]))&&["label","net"].includes(f.carb)&&(f.sugar==null||validN(f.sugar))&&(f.folderId==null||typeof f.folderId==="string");
const validPortion=e=>e&&wellFood(e.food)&&validN(e.amount)&&e.amount>0;
function buildMeal(items,day,meal,idFactory){
 if(!items.length||!items.every(validPortion)||!meals.includes(meal))throw Error("음식이나 끼니를 확인해 주세요.");
 return items.map(e=>({id:idFactory(),day,meal,food:{...e.food},amount:e.amount}));
}
const validDate=s=>typeof s==="string"&&/^\d{4}-\d\d-\d\d$/.test(s)&&dayStr(fromDay(s))===s;
const macroKeys=["c","p","f"];
const macroEnergy=g=>Math.round(4*g.c+4*g.p+9*g.f);
const validMacros=g=>macroKeys.every(k=>validN(g[k],10000)&&Math.abs(g[k]*10-Math.round(g[k]*10))<1e-7);
const validGoal=g=>g&&validDate(g.effective)&&validMacros(g)&&macroEnergy(g)>=1&&macroEnergy(g)<=100000;
const goalEnergy=g=>({...g,k:macroEnergy(g)});
function targetsOn(goals,day){
 let match=null;
 for(const goal of goals??[])if(goal.effective<=day&&(!match||goal.effective>match.effective))match=goal;
 return goalEnergy(match??defaultTargets);
}
function validated(v){
 if(!v||v.version!==1||!Array.isArray(v.foods)||!Array.isArray(v.entries)||v.foods.length>1000||v.entries.length>100000||!v.foods.every(wellFood)||!v.entries.every(e=>e&&typeof e.id==="string"&&typeof e.day==="string"&&/^\d{4}-\d\d-\d\d$/.test(e.day)&&meals.includes(e.meal)&&wellFood(e.food)&&validN(e.amount)&&e.amount>0)||new Set(v.entries.map(e=>e.id)).size!==v.entries.length||new Set(v.foods.map(f=>f.id)).size!==v.foods.length)throw Error("올바른 식단 백업 파일이 아닙니다.");
 const combos=v.combos??[];
 if(!Array.isArray(combos)||combos.length>500||!combos.every(c=>c&&typeof c.id==="string"&&typeof c.name==="string"&&c.name.trim()&&c.name.length<=70&&Array.isArray(c.items)&&c.items.length>0&&c.items.length<=100&&c.items.every(validPortion))||new Set(combos.map(c=>c.id)).size!==combos.length)throw Error("조합 백업 형식을 확인해 주세요.");
 const goals=v.goals??[];
 if(!Array.isArray(goals)||goals.length>10000||!goals.every(validGoal)||new Set(goals.map(g=>g.effective)).size!==goals.length)throw Error("목표 백업 형식을 확인해 주세요.");
 const folders=v.folders??defaultFolders;
 if(!Array.isArray(folders)||folders.length>100||!folders.every(validFolder)||new Set(folders.map(f=>f.id)).size!==folders.length||new Set(folders.map(f=>folderNameKey(f.name))).size!==folders.length)throw Error("음식 폴더 백업 형식을 확인해 주세요.");
 const ids=new Set(folders.map(f=>f.id)),foods=v.foods.map(f=>{if(!f.folderId||ids.has(f.folderId))return f;const {folderId,...rest}=f;return rest;});
 return {...v,foods,combos,folders,goals:goals.map(({effective,c,p,f})=>({effective,c,p,f}))};
}
// Reconcile independent changes by record identity, not by replacing the whole
// snapshot. A same-record conflict requires the user to review the latest data.
const collections={foods:"id",entries:"id",combos:"id",goals:"effective",folders:"id"};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function mergeChanges(base,next,latest){
 const merged={...latest};
 for(const [name,identity] of Object.entries(collections)){
  const b=new Map(base[name].map(x=>[x[identity],x]));
  const n=new Map(next[name].map(x=>[x[identity],x]));
  const l=new Map(latest[name].map(x=>[x[identity],x]));
  for(const id of new Set([...b.keys(),...n.keys()])){
   if(same(b.get(id),n.get(id)))continue;
   if(!same(b.get(id),l.get(id))&&!same(n.get(id),l.get(id)))throw Error("conflict");
   if(n.has(id))l.set(id,n.get(id));else l.delete(id);
  }
  merged[name]=[...l.values()];
 }
 return validated(merged);
}
function prepareSave(base,next,baseRaw,raw,replace=false){
 if(raw===baseRaw)return validated(next);
 if(replace||raw===null)throw Error("conflict");
 return mergeChanges(base,next,validated(JSON.parse(raw)));
}
const pickerQuantity=(food,mode,n)=>mode==="serving"?n*food.base:n;
if(typeof module!=="undefined")module.exports={scale,sum,seeds,shift,validated,buildMeal,monthDays,swipeDirection,exampleDay,examples,targetsOn,validGoal,macroEnergy,foodMatches,pickerQuantity,weekOf,filteredFoods,defaultFolders,mergeChanges,prepareSave};
if(typeof document!=="undefined"){
const $=id=>document.getElementById(id),el=(tag,s,cls)=>{const a=document.createElement(tag);if(s!=null)a.textContent=s;if(cls)a.className=cls;return a;};
const fmt=(n,d=1)=>n.toLocaleString("ko-KR",{maximumFractionDigits:d});
const unit=f=>f.unit==="pack"?"팩":"g", serving=f=>fmt(f.base,2)+unit(f);
const preview=v=>fmt(v.k)+" kcal · 탄수 "+fmt(v.c)+"g · 단백질 "+fmt(v.p)+"g · 지방 "+fmt(v.f)+"g";
let day=dayStr(),editing=null,view="day",calendarMonth=fromDay(day),examplePreference=null,state={version:1,foods:seeds,entries:[],combos:[],goals:[],folders:defaultFolders},basket=[],pickedFood=null,editingFoodId=null,detailMeal=null,timer;
function note(s){$("notice").textContent=s;$("notice").hidden=false;clearTimeout(timer);timer=setTimeout(()=>$("notice").hidden=true,4200);}
let stateRaw=null,storageReadable=true,storageAccessed=false,saving=false;
try{stateRaw=localStorage.getItem(key);storageAccessed=true;if(stateRaw!==null)state=validated(JSON.parse(stateRaw));}catch{storageReadable=false;note("기존 기록을 읽지 못했어요. 백업 파일을 확인해 주세요.");}
function conflictNotice(){
 $("notice").textContent="다른 탭에서 같은 기록을 변경했어요. 기존 기록과 지금 입력한 내용은 그대로예요. 최신 기록을 확인하고 다시 입력해 주세요.";
 $("notice").hidden=false;clearTimeout(timer);
 $("storage-conflict").hidden=false;
 if(document.querySelector("dialog[open]"))alert("다른 탭과 저장 내용이 충돌했어요. 기록은 덮어쓰지 않았어요. 팝업을 닫으면 최신 기록 불러오기 안내를 확인할 수 있어요.");
}
$("conflict-reload").onclick=()=>{if(confirm("최신 기록을 불러오면 저장하지 않은 입력은 초기화돼요. 계속할까요?"))location.reload();};
async function commit(next,{replace=false}={}){
 if(saving){note("저장 중이에요. 잠시 후 다시 시도해 주세요.");return false;}
 if(!storageReadable&&!(replace&&storageAccessed)){note("기존 기록을 읽지 못해 저장을 중단했어요. 기록은 덮어쓰지 않았어요.");return false;}
 saving=true;
 const base=state,baseRaw=stateRaw;
 // The lock serializes updated clients sharing the same origin. Older browsers
 // without Web Locks still compare the raw saved value immediately before write.
 const write=()=>{
  const raw=localStorage.getItem(key);
  let value;
  try{value=prepareSave(base,next,baseRaw,raw,replace);}catch{if(raw!==baseRaw)conflictNotice();else note("저장할 기록의 형식 또는 개수를 확인해 주세요.");return false;}
  if(localStorage.getItem(key)!==raw){conflictNotice();return false;}
  const serialized=JSON.stringify(value);
  localStorage.setItem(key,serialized);stateRaw=serialized;state=value;storageReadable=true;
  if(raw!==baseRaw){try{render();renderGoalHistory();}catch{/* A successful save must never be reported as failed. */}}
  $("storage-conflict").hidden=true;
  return true;
 };
 try{
  if(navigator.locks?.request)return await navigator.locks.request(key+"-write",{mode:"exclusive",ifAvailable:true},lock=>{
   if(!lock){note("다른 탭에서 저장 중이에요. 입력은 그대로 있으니 다시 저장해 주세요.");return false;}
   return write();
  });
  return write();
 }catch{note("기록을 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.");return false;}
 finally{saving=false;}
}

function uid(){return globalThis.crypto?.randomUUID?.()??Date.now().toString(36)+Math.random().toString(36).slice(2);}
function lookup(){
 const original=editing&&state.entries.find(e=>e.id===editing)?.food;
 return original&&original.id===$("food").value?original:state.foods.find(f=>f.id===$("food").value);
}
function options(prefer){
 const old=prefer??$("food").value,all=[...state.foods];
 const entry=state.entries.find(e=>e.id===editing);
 if(entry){const i=all.findIndex(f=>f.id===entry.food.id);if(i===-1)all.push(entry.food);else all[i]=entry.food;}
 $("food").replaceChildren(...all.map(f=>new Option(f.name,f.id)));
 if(all.some(f=>f.id===old))$("food").value=old;
 amountPreview();
}
function amountPreview(reset=false){const f=lookup();if(!f){$("portion").textContent="음식을 먼저 추가해 주세요.";$("add").disabled=true;return;}$("add").disabled=false;$("unit").textContent="먹은 양 ("+unit(f)+")";if(reset||!$("amount").value)$("amount").value=f.base;const n=$("amount").valueAsNumber;$("portion").textContent=n>0?preview(scale(f,n))+" · 기준 "+serving(f):"기준 "+serving(f);}
function resetEdit(){editing=null;renderEditMode();}
function selectDay(d){if(!d)return;day=d;resetEdit();options();render();}
function renderExtras(){
 const meal=$("meal").value, destination=day+" · "+meal;
 $("basket").hidden=!basket.length||Boolean(editing);renderEditMode();
 $("basket-total").textContent=basket.length+"개 · "+fmt(sum(basket).k)+" kcal";
 $("basket-target").textContent="기록할 날짜와 끼니: "+destination;
 $("basket-rows").replaceChildren(...basket.map((p,i)=>{
   const d=el("div",null,"entry"), label=el("div"), b=el("button","빼기","quiet");b.type="button";b.setAttribute("aria-label",p.food.name+" 담은 목록에서 빼기");
   label.append(el("strong",p.food.name),el("small",fmt(p.amount,2)+unit(p.food)+" · "+fmt(scale(p.food,p.amount).k)+" kcal","sub"));
   b.onclick=()=>{basket.splice(i,1);if(!basket.length)$("combo-form").hidden=true;renderExtras();};d.append(label,b);return d;
 }));
 $("combo-target").textContent=state.combos.length?"기록할 날짜와 끼니: "+destination:"담은 음식에 ‘조합으로 저장’을 누르면 여기서 다시 쓸 수 있어요.";
 $("combo-list").replaceChildren(...state.combos.map(c=>{
  const row=el("div",null,"entry"), label=el("div"), actions=el("div",null,"actions"),add=el("button","한 번에 기록"),del=el("button","삭제","quiet");
  add.disabled=Boolean(editing);add.setAttribute("aria-label",c.name+" 한 번에 기록");del.setAttribute("aria-label",c.name+" 조합 삭제");label.append(el("strong",c.name),el("small",c.items.map(p=>p.food.name+" "+fmt(p.amount,2)+unit(p.food)).join(" + "),"sub"),el("small",preview(sum(c.items)),"sub"));
  add.onclick=()=>saveBatch(c.items,c.name,false);
  del.onclick=async()=>{if(confirm("‘"+c.name+"’ 조합을 삭제할까요? 이미 기록한 식사는 그대로 남아요.")&&await commit({...state,combos:state.combos.filter(x=>x.id!==c.id)})){renderExtras();note("조합을 삭제했어요.");}};
  actions.append(add,del);row.append(label,actions);return row;
 }));
}
async function saveBatch(items,name,consume){
 if(editing||!items.length)return;
 const recordedDay=day,recordedItems=[...items];
 let entries;try{entries=buildMeal(recordedItems,recordedDay,$("meal").value,uid);}catch(err){note(err.message);return;}
 if(await commit({...state,entries:[...state.entries,...entries]})){
   if(recordedDay===exampleDay&&day===recordedDay)examplePreference=false;
   if(consume){basket=basket.filter(p=>!recordedItems.includes(p));$("combo-form").hidden=true;}render();note((name?name+" · ":"")+entries.length+"개 음식을 기록했어요.");
 }
}
function render(){
 renderExtras();
 renderDate();
 const realEntries=state.entries.filter(e=>e.day===day);
 const example=day===exampleDay&&(examplePreference??!realEntries.length);
 const targets=targetsOn(state.goals,day);
 const entries=example?examples:realEntries,v=sum(entries),diff=targets.k-v.k;
 const pPercent=targets.p>0?Math.min(100,100*v.p/targets.p):(v.p>0?100:0);
 $("protein-ring").style.setProperty("--protein-progress",pPercent+"%");
 $("protein-ring").dataset.status=v.p>targets.p?"over":"within";
 $("summary-protein").textContent=fmt(v.p)+" / "+fmt(targets.p)+"g";
 $("summary-kcal").textContent=fmt(v.k)+" / "+fmt(targets.k,0)+" kcal";
 const mixTotal=4*v.c+4*v.p+9*v.f;
 $("macro-mix").replaceChildren(...[["c","탄수",4],["p","단백질",4],["f","지방",9]].map(([k,label,factor])=>{const item=el("div",null,"mix-item");item.dataset.metric=k;item.append(el("span",label),el("strong",mixTotal>0?fmt(100*v[k]*factor/mixTotal)+"%":"–"));return item;}));
 $("example-panel").hidden=day!==exampleDay;
 $("example-copy").textContent=example?"실제 기록에는 저장되지 않아요. 현재 날짜에 적용되는 목표로 비교해요.":"실제 기록을 보고 있어요. 예시는 따로 볼 수 있어요.";
 $("example-toggle").textContent=example?"예시 숨기기":"가상 식단 보기";
 $("example-toggle").onclick=()=>{examplePreference=!example;render();};
 $("remaining").dataset.status=diff<0?"over":"under";$("kcal-target").textContent="/ "+fmt(targets.k,0)+" kcal";$("ring").dataset.status=diff<0?"over":"under";
 $("kcal").textContent=fmt(v.k);const percent=Math.round(v.k/targets.k*100);$("percent").textContent=fmt(percent,0)+"%";$("ring").style.setProperty("--progress",Math.min(100,percent)+"%");$("ring").setAttribute("aria-valuenow",Math.min(100,percent));$("ring").setAttribute("aria-valuetext",fmt(v.k)+" / "+fmt(targets.k,0)+" kcal");$("remaining").textContent=diff>=0?"목표까지 "+fmt(diff)+" kcal 남았어요.":"목표보다 "+fmt(-diff)+" kcal 더 먹었어요.";
 $("macros").replaceChildren(...[["c","탄수화물"],["p","단백질"],["f","지방"]].map(([k,title])=>{const a=el("article",null,"macro"),p=el("progress");a.dataset.metric=k;a.dataset.status=v[k]>targets[k]?"over":"within";p.max=targets[k]||1;p.value=targets[k]?Math.min(v[k],targets[k]):(v[k]>0?1:0);p.setAttribute("aria-label",title+" 목표");const delta=Math.round((v[k]-targets[k])*10)/10, status=el("span",delta===0?"목표 달성":fmt(Math.abs(delta))+"g "+(delta>0?"초과":"부족"),"macro-delta");status.dataset.status=delta>0?"over":delta<0?"under":"met";a.append(el("h3",title),el("b",fmt(v[k])+" g"),p,el("small","목표 "+targets[k]+" g"),status);return a;}));
 $("entrycount").textContent=(example?"예시 ":"")+entries.length+"건";
 renderMealCards(entries,example);
 renderCatalog();
}
function mealIcon(occasion){
 const paths={
  "1끼":[["circle",{cx:12,cy:12,r:4}],["path",{d:"M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"}]],
  "2끼":[["path",{d:"M3 15h18M5 15a7 7 0 0 1 14 0M12 3v2M4.5 7l1.5 1.5m13.5-1.5L18 8.5M6 19h12"}]],
  "3끼":[["path",{d:"M3 12h18M4 12a8 8 0 0 0 16 0M8 20h8M8 8c0-1 1-1.5 1-3m3 3c0-1 1-1.5 1-3m3 3c0-1 1-1.5 1-3"}]],
  "4끼":[["path",{d:"M19.7 15.3A8.8 8.8 0 1 1 8.7 4.2a7.4 7.4 0 0 0 11 11.1ZM16 3v4m-2-2h4"}]],
  "간식":[["path",{d:"M4 8h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Zm13 1h2a2 2 0 0 1 0 4h-2M3 21h17M8 5V3m4 2V3"}]]
 };
 const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");
 for(const [k,v] of Object.entries({viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":"1.7","stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true"}))svg.setAttribute(k,v);
 for(const [tag,attrs] of paths[occasion]){const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);svg.append(e);}
 return svg;
}
function toMealLog(meal){
 if($("meal-detail").open)$("meal-detail").close();
 resetEdit();options();$("meal").value=meal;renderExtras();showView("log",true);
}
function renderMealCards(entries,example){
 $("meals").replaceChildren(...meals.map(meal=>{
  const list=entries.filter(e=>e.meal===meal),k=fmt(sum(list).k);
  const card=el("button",null,meal==="간식"?"meal-tile snack-tile":"meal-tile");
  card.type="button";card.dataset.mealCard=meal;
  card.dataset.filled=String(Boolean(list.length));
  card.setAttribute("aria-label",meal+" · "+(list.length?k+" kcal, "+list.length+"개 음식 보기":"기록 없음, 음식 추가"));
  const icons=el("div",null,"tile-top"),badge=el("span",list.length?"✓":"+","tile-status");
  badge.setAttribute("aria-hidden","true");icons.append(mealIcon(meal),badge);
  const copy=el("div",null,"tile-copy");copy.append(el("span",meal,"tile-name"),el("strong",k+" kcal","tile-kcal"),el("small",list.length?list.length+"개 음식":"기록 없음","tile-count"));
  card.append(icons,copy);
  card.onclick=()=>{if(!list.length){toMealLog(meal);return;}detailMeal=meal;renderMealDetail(list,example);$("meal-detail").showModal();};
  return card;
 }));
 if($("meal-detail").open&&detailMeal)renderMealDetail(entries.filter(e=>e.meal===detailMeal),example);
}
function renderMealDetail(list,example){
 $("meal-detail-title").textContent=detailMeal+(example?" · 예시":"");
 $("meal-detail-total").textContent=fmt(sum(list).k)+" kcal · "+list.length+"개 음식";
 $("meal-detail-add").textContent=example?"실제 음식 기록하기":"+ 음식 추가";
 $("meal-detail-items").replaceChildren(...(list.length?list.map(e=>{
  const line=el("div",null,"entry"),info=el("div"),actions=el("div",null,"actions");
  info.append(el("strong",e.food.name),el("small",fmt(e.amount,2)+unit(e.food)+" · "+preview(scale(e.food,e.amount)),"sub"));
  if(!example)for(const [label,fn] of [["수정",()=>{
   $("meal-detail").close();editing=e.id;options(e.food.id);$("meal").value=e.meal;$("amount").value=e.amount;renderEditMode();renderExtras();amountPreview();showView("log");$("amount").focus();
  }],["삭제",async()=>{
   if(!confirm(e.food.name+" 기록을 삭제할까요?"))return;
   if(await commit({...state,entries:state.entries.filter(x=>x.id!==e.id)})){if(editing===e.id)resetEdit();render();note("기록을 삭제했어요.");}
  }]]){
   const b=el("button",label,"quiet");b.type="button";b.setAttribute("aria-label",e.food.name+" "+label);b.onclick=fn;actions.append(b);
  }
  line.append(info,actions);return line;
 }):[el("p","아직 기록이 없어요.","empty")]));
}
$("meal-detail-close").onclick=()=>$("meal-detail").close();
$("meal-detail-add").onclick=()=>{if(detailMeal)toMealLog(detailMeal);};
$("meal-detail").onclick=e=>{if(e.target===$("meal-detail"))$("meal-detail").close();};
$("meal-detail").onclose=()=>{if(view==="day")Array.from(document.querySelectorAll("[data-meal-card]")).find(b=>b.dataset.mealCard===detailMeal)?.focus();};
function syncFolderSelectors(){
 for(const id of ["catalog-folder","picker-folder","food-folder"]){
  const field=$(id),current=field.value,filter=id!=="food-folder";
  const choices=filter?[new Option("모든 폴더",folderAll),new Option("미분류",folderNone)]:[new Option("미분류","")];
  choices.push(...state.folders.map(f=>new Option(f.name,f.id)));
  field.replaceChildren(...choices);
  if(choices.some(o=>o.value===current))field.value=current;
 }
}
const foodFolderText=f=>state.folders.find(d=>d.id===f.folderId)?.name??"미분류";
function renderCatalog(){
 syncFolderSelectors();
 const list=filteredFoods(state.foods,$("catalog-search").value,$("catalog-folder").value);
 $("catalog-count").textContent=list.length+"개 음식";
 $("catalog").replaceChildren(...(list.length?list.map(f=>{const d=el("div",null,"foodrow"), t=el("div");t.append(el("strong",f.name),el("small",serving(f)+" · "+fmt(f.k)+" kcal"+(f.carb==="net"?" · 순탄수":f.sugar!=null?" · 당류 "+fmt(f.sugar)+"g":"")+" · "+foodFolderText(f),"sub"));const edit=el("button","편집","quiet catalog-edit");edit.type="button";edit.dataset.foodId=f.id;edit.setAttribute("aria-label",f.name+" 편집");edit.onclick=()=>openFoodEdit(f);d.append(t,edit);return d;}):[el("p","일치하는 음식이 없어요. 검색어를 바꿔 보세요.","empty")]));
}
$("meal").replaceChildren(...meals.map(x=>new Option(x,x)));
$("catalog-search").oninput=renderCatalog;$("catalog-folder").onchange=renderCatalog;
const viewHeads={day:"day-head",log:"log-head",foods:"foods-head",settings:"settings-head"};
function showView(name, focus=false, fromTab=false){
 const animate=fromTab&&view!==name;
 view=name;
 document.querySelector(".datebar").hidden=name==="foods"||name==="settings";$("date-hint").hidden=name==="foods"||name==="settings";$("weekstrip").hidden=name==="foods"||name==="settings";
 for(const key of Object.keys(viewHeads)){
  const screen=$("screen-"+key);
  if(key!==name)screen.classList.remove("tab-enter");
  screen.hidden=key!==name;
  if(key===name&&animate)screen.classList.add("tab-enter");
 }
 for(const b of document.querySelectorAll("[data-view]")){if(b.dataset.view===name)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");}
 if(focus){window.scrollTo(0,0);$(viewHeads[name]).focus({preventScroll:true});}
}
function renderDate(){
 const d=fromDay(day), label=(d.getMonth()+1)+"월 "+d.getDate()+"일 "+koDays[d.getDay()]+"요일";
 const current=day===dayStr();
 $("day-title").textContent=d.getFullYear()+"년 "+(d.getMonth()+1)+"월";
 $("day-sub").textContent=current?"오늘 · "+label:label;
 $("summary-date").textContent=day.replaceAll("-",".");
 const written=new Set(state.entries.map(x=>x.day));
 $("weekstrip").setAttribute("aria-label",d.getFullYear()+"년 "+(d.getMonth()+1)+"월 선택 주");
 $("weekstrip").replaceChildren(...weekOf(day).map((k,i)=>{
  const dt=fromDay(k),b=el("button",null,"week-day");b.type="button";b.dataset.day=k;
  b.setAttribute("aria-label",dt.getFullYear()+"년 "+(dt.getMonth()+1)+"월 "+dt.getDate()+"일 "+koDays[i]+"요일"+(k===dayStr()?", 오늘":"")+(written.has(k)?", 기록 있음":""));
  b.setAttribute("aria-pressed",String(k===day));
  if(written.has(k))b.classList.add("marked");
  if(dt.getMonth()!==d.getMonth())b.classList.add("other-month");
  if(k===dayStr())b.classList.add("today-chip");
  b.append(el("span",koDays[i],"weekday"),el("strong",String(dt.getDate()),"day-number"));
  b.onclick=()=>{selectDay(k);$("weekstrip").querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});};
  return b;
 }));
 $("date-open").setAttribute("aria-label","날짜 선택, "+(current?"오늘 ":d.getFullYear()+"년 ")+label);
 $("log-day").textContent="기록할 날짜: "+label;
}
function renderCalendar(focusDay=false){
 const y=calendarMonth.getFullYear(),m=calendarMonth.getMonth(), dates=monthDays(y,m), marks=new Set(state.entries.map(e=>e.day));
 $("month-title").textContent=y+"년 "+(m+1)+"월";
 const nodes=koDays.map(x=>el("span",x,"weeklabel"));
 for(let a=0;a<dates.leading;a++){const pad=el("span");pad.setAttribute("aria-hidden","true");nodes.push(pad);}
 for(let i=1;i<=dates.length;i++){
  const k=dayStr(new Date(y,m,i,12)), b=el("button",String(i),"calendar-day");
  b.type="button";b.dataset.date=k;b.setAttribute("aria-pressed",String(k===day));
  b.setAttribute("aria-label",y+"년 "+(m+1)+"월 "+i+"일"+(k===dayStr()?", 오늘":"")+(marks.has(k)?", 기록 있음":""));
  if(k===dayStr())b.classList.add("today-dot");
  if(marks.has(k))b.classList.add("marked");
  b.onclick=()=>{$("calendar").close();selectDay(k);};nodes.push(b);
 }
 $("calendar-grid").replaceChildren(...nodes);
 if(focusDay)($("calendar-grid").querySelector('[aria-pressed="true"]')??$("calendar-grid").querySelector("button"))?.focus();
}
function moveMonth(n){calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+n,1,12);renderCalendar();}
const dateBar=document.querySelector(".datebar"), dateOpen=$("date-open");
let swipe=null, suppressClickUntil=0;
dateBar.addEventListener("pointerdown",e=>{
 if(!e.isPrimary||e.button!==0)return;
 suppressClickUntil=0;
 swipe={id:e.pointerId,x:e.clientX,y:e.clientY,horizontal:false};
});
dateBar.addEventListener("pointermove",e=>{
 if(!swipe||swipe.id!==e.pointerId)return;
 const x=e.clientX-swipe.x,y=e.clientY-swipe.y;
 if(!swipe.horizontal){
  if(Math.abs(y)>12&&Math.abs(y)>Math.abs(x)){swipe=null;return;}
  if(Math.abs(x)<10||Math.abs(x)<Math.abs(y)*1.2)return;
  swipe.horizontal=true;dateBar.classList.add("dragging");
  dateBar.setPointerCapture(e.pointerId);
 }
 const displacement=Math.max(-32,Math.min(32,x*.4));
 dateOpen.style.setProperty("--drag-x",displacement+"px");
});
function endSwipe(e,cancel=false){
 if(!swipe||swipe.id!==e.pointerId)return;
 const a=swipe;swipe=null;dateBar.classList.remove("dragging");dateOpen.style.removeProperty("--drag-x");
 if(!a.horizontal)return;
 suppressClickUntil=Date.now()+400;
 if(!cancel){const n=swipeDirection(e.clientX-a.x,e.clientY-a.y);if(n)selectDay(shift(day,n));}
}
dateBar.addEventListener("pointerup",e=>endSwipe(e));
dateBar.addEventListener("pointercancel",e=>endSwipe(e,true));
dateBar.addEventListener("lostpointercapture",e=>endSwipe(e,true));
dateBar.addEventListener("pointerleave",e=>{if(swipe&&!swipe.horizontal)endSwipe(e,true);});
dateBar.addEventListener("click",e=>{if(e.detail>0&&Date.now()<suppressClickUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
$("prev").onclick=()=>selectDay(shift(day,-1));$("next").onclick=()=>selectDay(shift(day,1));
$("date-open").onclick=()=>{calendarMonth=fromDay(day);renderCalendar();$("calendar").showModal();$("date-open").setAttribute("aria-expanded","true");renderCalendar(true);};
$("calendar-close").onclick=()=>$("calendar").close();$("calendar").onclose=()=>{$("date-open").setAttribute("aria-expanded","false");$("date-open").focus();};
$("calendar").onclick=e=>{if(e.target===$("calendar"))$("calendar").close();};
$("month-prev").onclick=()=>moveMonth(-1);$("month-next").onclick=()=>moveMonth(1);
$("today").onclick=()=>{$("calendar").close();selectDay(dayStr());};
for(const b of document.querySelectorAll("[data-view]"))b.onclick=()=>showView(b.dataset.view,true,true);
const goalForm=$("goals-form"), goalFields=goalForm.elements;
function setGoalFields(date){
 const t=targetsOn(state.goals,date);
 goalFields.effective.value=date;
 for(const k of macroKeys)goalFields[k].value=t[k];
 renderGoalEnergy();
}
function renderGoalHistory(){
 const base=el("div",null,"foodrow"),wrap=el("div");wrap.append(el("strong","기본 목표"),el("small",preview(defaultTargets),"sub"));base.append(wrap);
 const rows=[...state.goals].sort((a,b)=>b.effective.localeCompare(a.effective)).map(g=>{
  const row=el("div",null,"foodrow"),info=el("div"),b=el("button","편집","quiet");b.type="button";
  info.append(el("strong",g.effective+"부터"),el("small",preview(goalEnergy(g)),"sub"));
  b.setAttribute("aria-label",g.effective+" 목표 편집");b.onclick=()=>{setGoalFields(g.effective);goalFields.c.focus();};row.append(info,b);return row;
 });
 $("goal-history").replaceChildren(...rows,base);
}
$("open-settings").onclick=()=>{setGoalFields(dayStr());renderGoalHistory();showView("settings",true);};
goalFields.effective.onchange=()=>{if(validDate(goalFields.effective.value))setGoalFields(goalFields.effective.value);};
function readGoalForm(){
 const goal={effective:goalFields.effective.value};
 for(const k of macroKeys)goal[k]=goalFields[k].valueAsNumber;
 return goal;
}
function renderGoalEnergy(){
 const g=readGoalForm();
 $("goal-energy").textContent=validMacros(g)?fmt(macroEnergy(g),0)+" kcal":"— kcal";
}
for(const k of macroKeys)goalFields[k].oninput=renderGoalEnergy;
goalForm.onsubmit=async e=>{
 e.preventDefault();const goal=readGoalForm();
 if(!validGoal(goal)){note("적용 날짜와 목표 숫자를 확인해 주세요.");return;}
 const goals=[...(state.goals??[]).filter(g=>g.effective!==goal.effective),goal];
 if(await commit({...state,goals})){render();renderGoalHistory();note(goal.effective+"부터 적용할 목표를 저장했어요.");}
};
$("summary-settings").onclick=()=>$("open-settings").click();
$("quick-add").onclick=()=>{resetEdit();renderExtras();showView("log",true);};
$("food").onchange=()=>amountPreview(true);$("amount").oninput=()=>amountPreview();$("cancel").onclick=()=>{resetEdit();options();amountPreview(true);renderExtras();};
$("logform").onsubmit=async e=>{e.preventDefault();if(!editing)return;const food=lookup(),amount=$("amount").valueAsNumber;if(!food||!validN(amount)||amount<=0)return;const entry={id:editing??uid(),day,meal:$("meal").value,amount,food:{...food}};
 const entries=editing?state.entries.map(x=>x.id===editing?entry:x):[...state.entries,entry];
 if(await commit({...state,entries})){if(day===exampleDay)examplePreference=false;resetEdit();render();note("기록을 저장했어요.");}
};
const foodForm=$("foodform");
function foodFormMode(active){
 $("food-mode-title").textContent=active?"저장된 음식 편집":"음식 직접 추가";
 $("food-save").textContent=active?"변경 저장":"음식 저장";
 $("food-edit-cancel").hidden=!active;
 $("food-edit-hint").hidden=!active;
}
function openFoodEdit(food){
 editingFoodId=food.id;
 syncFolderSelectors();
 for(const k of ["name","unit","base","carb","sugar","folderId",...metrics])foodForm.elements[k].value=food[k]??"";
 foodFormMode(true);
 $("newfood").open=true;
 foodForm.elements.name.focus();
}
function closeFoodForm(){
 editingFoodId=null;foodForm.reset();foodFormMode(false);$("newfood").open=false;
}
$("food-edit-cancel").onclick=()=>{const id=editingFoodId;closeFoodForm();const button=[...document.querySelectorAll(".catalog-edit")].find(b=>b.dataset.foodId===id);button?.focus();};
$("newfood").ontoggle=()=>{
 if(!$("newfood").open&&editingFoodId)closeFoodForm();
 if($("newfood").open&&!editingFoodId){syncFolderSelectors();const folder=$("catalog-folder").value;$("food-folder").value=state.folders.some(f=>f.id===folder)?folder:"";}
};
foodForm.onsubmit=async e=>{
 e.preventDefault();
 const f=new FormData(foodForm),isEdit=editingFoodId!==null,food={id:editingFoodId??uid(),name:String(f.get("name")).trim(),unit:f.get("unit"),carb:f.get("carb")};
 for(const k of ["base",...metrics])food[k]=Number(f.get(k));
 if(String(f.get("sugar")??"").trim())food.sugar=Number(f.get("sugar"));
 const folderId=f.get("folderId");if(state.folders.some(f=>f.id===folderId))food.folderId=folderId;
 if(!wellFood(food)){note("음식 이름과 기준량, 영양값을 확인해 주세요.");return;}
 const foods=isEdit?state.foods.map(x=>x.id===food.id?food:x):[...state.foods,food];
 if(await commit({...state,foods})){closeFoodForm();if(!isEdit){$("log-search").value="";$("catalog-search").value="";}options(food.id);render();note(isEdit?"음식 정보를 수정했어요. 이전 기록은 그대로예요.":"음식을 추가했어요.");}
};
$("meal").onchange=renderExtras;
function renderEditMode(){
 const active=Boolean(editing);
 for(const id of ["edit-fields","portion","add","cancel"])$(id).hidden=!active;
 $("picker-open").hidden=active;
}
function refreshPicker(){
 syncFolderSelectors();
 const list=filteredFoods(state.foods,$("log-search").value,$("picker-folder").value);
 $("picker-count").textContent=list.length+"개 음식";
 $("picker-list").replaceChildren(...(list.length?list.map(f=>{
  const b=el("button",null,"picker-result");b.type="button";
  b.append(el("strong",f.name),el("small","1인분 = "+serving(f)+" · "+fmt(f.k)+" kcal · "+foodFolderText(f),"sub"));
  b.onclick=()=>{pickedFood=f;$("picked-name").textContent=f.name;$("picked-base").textContent="기준 1인분 = "+serving(f);$("picked-unit").querySelector('option[value="g"]').disabled=f.unit!=="g";$("picked-unit").value="serving";$("picked-amount").value=1;$("picked-amount").dataset.mode="serving";$("picker-list-screen").hidden=true;$("picker-portion").hidden=false;refreshPickedPreview();$("picked-amount").focus();};return b;
 }):[el("p","일치하는 음식이 없어요. 검색어를 바꿔 보세요.","empty")]));
}
function refreshPickedPreview(){
 const n=$("picked-amount").valueAsNumber;
 if(!pickedFood||!validN(n)||n<=0){$("picked-preview").textContent="먹은 양을 입력해 주세요.";return;}
 const quantity=pickerQuantity(pickedFood,$("picked-unit").value,n);
 $("picked-preview").textContent=fmt(quantity,2)+unit(pickedFood)+" · "+preview(scale(pickedFood,quantity));
}
function showPickerList(){
 pickedFood=null;$("picker-list-screen").hidden=false;$("picker-portion").hidden=true;refreshPicker();
}
$("picker-open").onclick=()=>{
 if(basket.length>=100){note("한 번에 최대 100개까지 담을 수 있어요.");return;}
 $("log-search").value="";showPickerList();$("food-picker").showModal();$("log-search").focus();
};
$("picker-close").onclick=()=>$("food-picker").close();
$("food-picker").onclick=e=>{if(e.target===$("food-picker"))$("food-picker").close();};
$("food-picker").onclose=()=>$("picker-open").focus();
$("picker-back").onclick=()=>{showPickerList();$("log-search").focus();};
$("log-search").oninput=refreshPicker;$("picker-folder").onchange=refreshPicker;
$("picked-amount").oninput=refreshPickedPreview;
$("picked-unit").onchange=()=>{
 const a=$("picked-amount"), mode=$("picked-unit").value,n=a.valueAsNumber;
 if(pickedFood&&Number.isFinite(n)&&n>0&&a.dataset.mode!==mode){
  const asBase=pickerQuantity(pickedFood,a.dataset.mode,n);
  a.value=Number((mode==="serving"?asBase/pickedFood.base:asBase).toFixed(4));
 }
 a.dataset.mode=mode;refreshPickedPreview();
};
$("picker-portion").onsubmit=e=>{
 e.preventDefault();
 const mode=$("picked-unit").value,n=$("picked-amount").valueAsNumber;
 if(!pickedFood||(mode==="g"&&pickedFood.unit!=="g")||!validN(n)||n<=0)return;
 const amount=pickerQuantity(pickedFood,mode,n);
 if(!validPortion({food:pickedFood,amount})||amount>100000){note("먹은 양을 확인해 주세요.");return;}
 const name=pickedFood.name;basket.push({food:{...pickedFood},amount});
 $("food-picker").close();renderExtras();note(name+"을 담았어요. 기록 추가를 누르면 저장돼요.");
};
$("batch-add").onclick=()=>saveBatch(basket,"",true);
$("combo-save-open").onclick=()=>{$("combo-form").hidden=false;$("combo-name").focus();};
$("combo-cancel").onclick=()=>{$("combo-form").hidden=true;};
$("combo-form").onsubmit=async e=>{
 e.preventDefault();const name=$("combo-name").value.trim();
 if(!name||!basket.length)return;
 if(state.combos.length>=500){note("저장된 조합을 일부 정리해 주세요.");return;}
 const combo={id:uid(),name,items:basket.map(p=>({food:{...p.food},amount:p.amount}))};
 if(await commit({...state,combos:[...state.combos,combo]})){$("combo-form").reset();$("combo-form").hidden=true;renderExtras();note("조합을 저장했어요.");}
};
$("folder-form").onsubmit=async e=>{
 e.preventDefault();const name=$("folder-name").value.trim(),normalized=folderNameKey(name);
 if(!normalized||state.folders.length>=100){note("폴더 이름 또는 개수를 확인해 주세요.");return;}
 if(["모든 폴더","미분류"].some(x=>folderNameKey(x)===normalized)||state.folders.some(f=>folderNameKey(f.name)===normalized)){note("이미 사용 중인 폴더 이름이에요.");return;}
 const folder={id:uid(),name};
 if(validFolder(folder)&&await commit({...state,folders:[...state.folders,folder]})){
  $("folder-form").reset();$("new-folder").open=false;$("catalog-search").value="";syncFolderSelectors();$("catalog-folder").value=folder.id;renderCatalog();note("폴더를 추가했어요.");
 }
};
$("export").onclick=()=>{let saved;try{const raw=localStorage.getItem(key);saved=raw===null?state:validated(JSON.parse(raw));}catch{note("저장된 기록을 읽지 못했어요. 백업을 만들지 않았어요.");return;}const href=URL.createObjectURL(new Blob([JSON.stringify(saved,null,2)],{type:"application/json"})),a=el("a");a.href=href;a.download="식단기록-"+dayStr()+".json";a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);};
$("import").onchange=async e=>{const file=e.currentTarget.files[0];e.currentTarget.value="";if(!file)return;try{if(file.size>20000000)throw Error("백업 파일이 너무 커요.");const next=validated(JSON.parse(await file.text()));if(confirm("현재 기록과 음식 목록을 이 백업으로 바꿀까요?")&&await commit(next,{replace:true})){basket=[];$("combo-form").hidden=true;resetEdit();options();render();note("백업을 가져왔어요.");}}catch{note("백업 파일 형식을 확인해 주세요.");}};
options();render();
}
