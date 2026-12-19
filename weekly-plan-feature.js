/* Compasso · Planejamento semanal guiado por resultados */

const WEEKLY_PLAN_VERSION=1;
function buildWeeklyPlanModel(candidate={}){
 const weekday={Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6};
 const zonedParts=(date,timezone)=>Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',weekday:'short'}).formatToParts(new Date(date)).map(part=>[part.type,part.value]));
 const weekStartKey=(date=new Date(),timezone='UTC')=>{const parts=zonedParts(date,timezone),utc=new Date(Date.UTC(Number(parts.year),Number(parts.month)-1,Number(parts.day))),day=weekday[parts.weekday],distance=day===0?-6:1-day;utc.setUTCDate(utc.getUTCDate()+distance);return utc.toISOString().slice(0,10);};
 const normalize=(plan={},fallback={})=>{if(!plan||typeof plan!=='object'||Array.isArray(plan))plan={};if(!fallback||typeof fallback!=='object'||Array.isArray(fallback))fallback={};const now=new Date().toISOString();return{id:plan.id||`wp-${fallback.weekStart||plan.weekStart||now.slice(0,10)}`,schemaVersion:1,weekStart:plan.weekStart||fallback.weekStart,timezone:plan.timezone||fallback.timezone||'UTC',goalRefs:Array.isArray(plan.goalRefs)?plan.goalRefs:[],outcomes:Array.isArray(plan.outcomes)?plan.outcomes.filter(item=>item&&item.description).slice(0,3):[],actionRefs:Array.isArray(plan.actionRefs)?plan.actionRefs:[],riskActionIds:Array.isArray(plan.riskActionIds)?plan.riskActionIds:[],contingencies:plan.contingencies||'',ritual:plan.ritual||'',distribution:Array.isArray(plan.distribution)?plan.distribution:[],snapshots:Array.isArray(plan.snapshots)?plan.snapshots:[],step:Math.min(10,Math.max(1,Number(plan.step)||1)),status:['draft','confirmed','closed'].includes(plan.status)?plan.status:'draft',createdAt:plan.createdAt||now,updatedAt:plan.updatedAt||now,confirmedAt:plan.confirmedAt||null};};
 const profileComplete=item=>Boolean(item.workType&&item.requiredEnergy&&item.estimatedMinutes);
 const fallback={
  weekStartKey,
  nextWeekKey:(date=new Date(),timezone='UTC')=>{const start=new Date(weekStartKey(date,timezone)+'T00:00:00Z');start.setUTCDate(start.getUTCDate()+7);return start.toISOString().slice(0,10);},
  normalize,
  normalizeCollection:plans=>(Array.isArray(plans)?plans:[]).filter(plan=>plan&&typeof plan==='object'&&!Array.isArray(plan)).map(plan=>normalize(plan)),
  profileComplete,
  risk:item=>{const reasons=[];if(!profileComplete(item))reasons.push('perfil incompleto');if(item.requiredEnergy==='high')reasons.push('energia alta');if(Number(item.estimatedMinutes)>90)reasons.push('sessão longa');if(item.dueDate){const days=Math.ceil((new Date(item.dueDate+'T23:59:59')-new Date())/86400000);if(days<=3)reasons.push('prazo próximo');}return reasons;},
  distribute:(actions,energyMap={})=>actions.map(entry=>{const item=entry.item||entry,periods=['morning','afternoon','evening','dawn'];let slot='flexible';if(item.requiredEnergy){const match=periods.find(period=>energyMap[period]?.sufficient&&energyMap[period]?.mode===item.requiredEnergy);if(match)slot=match;else if(item.requiredEnergy==='high')slot='protected';}return{actionId:item.id,domain:entry.domain||item.domain||'',slot,reason:slot==='flexible'?'sem padrão suficiente':slot==='protected'?'proteger janela de alta energia':'compatível com o mapa de energia'};}),
  canConfirm:plan=>plan.goalRefs.length>0&&plan.outcomes.length>=2&&plan.outcomes.length<=3&&plan.actionRefs.length>0
 };
 for(const key of Object.keys(fallback))if(typeof candidate?.[key]==='function')fallback[key]=candidate[key].bind(candidate);
 return Object.freeze(fallback);
}
const weeklyPlanModel=buildWeeklyPlanModel(window.CompassoWeeklyPlanModel);window.CompassoWeeklyPlanModel=weeklyPlanModel;
state.data.weeklyPlans=weeklyPlanModel.normalizeCollection(state.data.weeklyPlans);
const weeklyPlanRuntime={plan:null,step:1,saveRevision:0,saveState:'idle',confirming:false};

function weeklyPlanTimezone(){return Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';}
function weeklyPlanTargetKey(){return weeklyPlanModel.nextWeekKey(new Date(),weeklyPlanTimezone());}
function weeklyPlanCurrent(){
  const key=weeklyPlanTargetKey();let plan=state.data.weeklyPlans.find(item=>item?.weekStart===key);
  if(!plan){plan=weeklyPlanModel.normalize({weekStart:key,timezone:weeklyPlanTimezone()});state.data.weeklyPlans.unshift(plan);}
  return Object.assign(plan,weeklyPlanModel.normalize(plan,{weekStart:key,timezone:weeklyPlanTimezone()}));
}
function weeklyPlanAllActions(){return ['reading','study','goal'].flatMap(domain=>(state.data[domain]||[]).filter(item=>item&&typeof item==='object'&&(globalThis.CompassoFocusPlanModel?.candidate(state.data,item) ?? ['active','planned'].includes(item.status))).map(item=>({item,domain,key:`${domain}:${item.id}`})));}
function weeklyPlanSelectedActions(){const refs=new Set(weeklyPlanRuntime.plan.actionRefs);return weeklyPlanAllActions().filter(entry=>refs.has(entry.key));}
async function weeklyPlanSave(message='Rascunho salvo'){
 const plan=weeklyPlanRuntime.plan,revision=++weeklyPlanRuntime.saveRevision;
 plan.step=weeklyPlanRuntime.step;plan.updatedAt=new Date().toISOString();
 weeklyPlanRuntime.saveState='saving';renderWeeklyPlanProgress();
 const saved=await saveData(message);
 if(revision===weeklyPlanRuntime.saveRevision&&!weeklyPlanRuntime.confirming){weeklyPlanRuntime.saveState=saved?'saved':'failed';renderWeeklyPlanProgress();}
 return saved;
}
function weeklyPlanEscape(value){return escapeHtml(value||'');}

function installWeeklyPlanStyles(){
 if(document.getElementById('compassoWeeklyPlanStyles'))return;const style=document.createElement('style');style.id='compassoWeeklyPlanStyles';style.textContent=`
 .weekly-plan-dialog{width:min(820px,calc(100vw - 24px));max-height:92vh;border:0;border-radius:21px;padding:0;background:var(--surface-strong);color:var(--ink);box-shadow:0 28px 90px rgba(25,23,18,.28)}.weekly-plan-dialog::backdrop{background:rgba(31,30,27,.58);backdrop-filter:blur(4px)}.weekly-plan-head{padding:20px 23px 15px;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;gap:14px}.weekly-plan-head h2{margin:4px 0 0;font:800 20px Manrope,sans-serif}.weekly-plan-progress{height:5px;background:var(--surface-inset)}.weekly-plan-progress span{display:block;height:100%;background:var(--violet);transition:width .2s}.weekly-plan-body{padding:21px 23px;max-height:65vh;overflow:auto}.weekly-plan-step h3{margin:5px 0 7px;font:800 18px Manrope,sans-serif}.weekly-plan-step>p{margin:0 0 17px;color:var(--muted);font-size:11px;line-height:1.55}.weekly-plan-list{display:grid;gap:9px}.weekly-plan-option{border:1px solid var(--line);border-radius:12px;padding:12px;display:flex;align-items:flex-start;gap:10px}.weekly-plan-option input{margin-top:2px}.weekly-plan-option strong{font-size:11px}.weekly-plan-option span{display:block;color:var(--muted);font-size:9px;margin-top:4px}.weekly-plan-outcomes{display:grid;gap:10px}.weekly-plan-outcomes input,.weekly-plan-step textarea,.weekly-plan-step select,.weekly-plan-step input[type=number]{width:100%;border:1px solid var(--line);border-radius:10px;padding:10px 12px;background:var(--canvas);color:var(--ink)}.weekly-plan-profile{border:1px solid var(--line);border-radius:12px;padding:12px;display:grid;gap:9px}.weekly-plan-profile-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.weekly-plan-profile label{font-size:9px;font-weight:800;color:var(--muted)}.weekly-plan-profile select,.weekly-plan-profile input{width:100%;height:38px;border:1px solid var(--line);border-radius:8px;background:var(--canvas);color:var(--ink);padding:0 8px;font-size:12px}.weekly-plan-energy,.weekly-plan-distribution{display:grid;grid-template-columns:repeat(4,1fr);gap:9px}.weekly-plan-energy article,.weekly-plan-slot{border:1px solid var(--line);border-radius:12px;padding:12px}.weekly-plan-energy strong,.weekly-plan-slot strong{font-size:10px}.weekly-plan-energy b,.weekly-plan-slot b{display:block;margin-top:7px;font-size:12px}.weekly-plan-energy span,.weekly-plan-slot span{display:block;margin-top:4px;color:var(--muted);font-size:8px}.weekly-plan-risk{border:1px solid var(--line);border-radius:12px;padding:12px}.weekly-plan-risk label{display:flex;gap:9px}.weekly-plan-risk strong{font-size:11px}.weekly-plan-risk span{display:block;color:var(--muted);font-size:9px;margin-top:4px}.weekly-plan-review{display:grid;gap:13px}.weekly-plan-review section{border:1px solid var(--line);border-radius:12px;padding:13px}.weekly-plan-review h4{margin:0 0 8px;font-size:11px}.weekly-plan-review ul{margin:0;padding-left:18px;color:var(--muted);font-size:10px;line-height:1.6}.weekly-plan-foot{padding:15px 23px;border-top:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:10px}.weekly-plan-foot div{display:flex;gap:8px}.weekly-plan-status{font-size:9px;color:var(--muted)}.weekly-plan-launch{white-space:nowrap}
 @media(max-width:720px){.weekly-plan-body,.weekly-plan-head,.weekly-plan-foot{padding-left:16px;padding-right:16px}.weekly-plan-profile-grid{grid-template-columns:1fr}.weekly-plan-energy,.weekly-plan-distribution{grid-template-columns:1fr 1fr}.weekly-plan-foot{align-items:stretch;flex-direction:column}.weekly-plan-foot div{display:grid;grid-template-columns:1fr 1fr}.weekly-plan-foot button{justify-content:center}.weekly-plan-launch span{display:none}}
 @media(max-width:420px){.weekly-plan-energy,.weekly-plan-distribution{grid-template-columns:1fr}}
 `;document.head.appendChild(style);
}

function installWeeklyPlanUi(){
 const legacyBody=document.querySelector('#weeklyLegacyDetails .weekly-legacy-body');const navigation=legacyBody||document.querySelector('.weekly-navigation');if(navigation&&!document.getElementById('weeklyPlanLaunch'))navigation.insertAdjacentHTML('beforeend',`<button type="button" class="secondary-btn weekly-plan-launch" id="weeklyPlanLaunch">Abrir planejador detalhado (10 etapas)</button>`);
 if(document.getElementById('weeklyPlanDialog'))return;
 document.body.insertAdjacentHTML('beforeend',`<dialog class="weekly-plan-dialog" id="weeklyPlanDialog"><div class="weekly-plan-head"><div><div class="eyebrow" id="weeklyPlanEyebrow"></div><h2>Planejamento por resultados</h2></div><button class="close-btn" type="button" data-weekly-plan-close aria-label="Fechar">${icon('x')}</button></div><div class="weekly-plan-progress"><span id="weeklyPlanProgress"></span></div><div class="weekly-plan-body"><div class="weekly-plan-step" id="weeklyPlanStep"></div></div><div class="weekly-plan-foot"><span class="weekly-plan-status" id="weeklyPlanStatus">Rascunho aberto</span><div><button type="button" class="quiet-btn" id="weeklyPlanBack">Anterior</button><button type="button" class="primary-btn" id="weeklyPlanNext">Próximo</button></div></div></dialog>`);
 document.getElementById('weeklyPlanDialog').addEventListener('cancel',event=>{if(weeklyPlanRuntime.confirming)event.preventDefault();});
}

function renderWeeklyPlanProgress(){
 const plan=weeklyPlanRuntime.plan;if(!plan)return;
 document.getElementById('weeklyPlanProgress').style.width=`${weeklyPlanRuntime.step*10}%`;
 document.getElementById('weeklyPlanEyebrow').textContent=`Etapa ${weeklyPlanRuntime.step} de 10 · semana de ${plan.weekStart}`;
 document.getElementById('weeklyPlanBack').disabled=weeklyPlanRuntime.step===1;
 document.getElementById('weeklyPlanNext').textContent=weeklyPlanRuntime.step===10?(plan.status==='confirmed'?'Atualizar plano':'Confirmar plano'):'Próximo';
 document.getElementById('weeklyPlanStatus').textContent=weeklyPlanRuntime.confirming?'Confirmando plano...':weeklyPlanRuntime.saveState==='saving'?'Salvando rascunho...':weeklyPlanRuntime.saveState==='failed'?'Não foi possível salvar. Tente novamente.':weeklyPlanRuntime.saveState==='saved'?'Rascunho salvo automaticamente':plan.status==='confirmed'?'Plano confirmado · edição permitida':'Rascunho aberto';
}
function weeklyPlanSetConfirming(busy){
 const dialog=document.getElementById('weeklyPlanDialog');dialog.setAttribute('aria-busy',String(busy));
 dialog.querySelectorAll('button,input,select,textarea').forEach(control=>{
  if(busy){control.dataset.weeklyPlanWasDisabled=control.disabled?'1':'0';control.disabled=true;}
  else if('weeklyPlanWasDisabled' in control.dataset){control.disabled=control.dataset.weeklyPlanWasDisabled==='1';delete control.dataset.weeklyPlanWasDisabled;}
 });
}

function weeklyPlanStepHtml(){
 const plan=weeklyPlanRuntime.plan,actions=weeklyPlanAllActions(),selected=weeklyPlanSelectedActions();
 if(weeklyPlanRuntime.step===1){const goals=(state.data.goal||[]).filter(item=>item&&typeof item==='object'&&['active','planned'].includes(item.status));return`<div class="eyebrow">Direção</div><h3>1. Selecione metas ativas</h3><p>Escolha as metas que justificam atenção nesta semana.</p><div class="weekly-plan-list">${goals.length?goals.map(goal=>`<label class="weekly-plan-option"><input type="checkbox" data-plan-goal="${goal.id}" ${plan.goalRefs.includes(goal.id)?'checked':''}><div><strong>${weeklyPlanEscape(goal.title)}</strong><span>${weeklyPlanEscape(goal.expectedOutcome||goal.note||'Sem resultado definido')}</span></div></label>`).join(''):'<div class="weekly-empty">Crie uma meta ativa antes de confirmar o plano.</div>'}</div>`;}
 if(weeklyPlanRuntime.step===2)return`<div class="eyebrow">Resultados antes de tarefas</div><h3>2. Defina 2–3 resultados observáveis</h3><p>Descreva evidências que devem existir até o fim da semana.</p><div class="weekly-plan-outcomes">${[0,1,2].map(i=>`<input data-plan-outcome="${i}" maxlength="180" value="${weeklyPlanEscape(plan.outcomes[i]?.description)}" placeholder="Resultado ${i+1}${i===2?' (opcional)':''}">`).join('')}</div>`;
 if(weeklyPlanRuntime.step===3)return`<div class="eyebrow">Ações vinculadas</div><h3>3. Selecione ações necessárias</h3><p>O plano guarda referências; as ações continuam tendo uma única fonte de verdade.</p><div class="weekly-plan-list">${actions.map(entry=>`<label class="weekly-plan-option"><input type="checkbox" data-plan-action="${entry.key}" ${plan.actionRefs.includes(entry.key)?'checked':''}><div><strong>${weeklyPlanEscape(entry.item.note||entry.item.title)}</strong><span>${weeklyPlanEscape(entry.item.title)} · ${domainLabels[entry.domain]}</span></div></label>`).join('')}</div>`;
 if(weeklyPlanRuntime.step===4)return`<div class="eyebrow">Capacidade</div><h3>4. Complete perfis pendentes</h3><p>Classifique apenas o necessário. Nenhum campo ausente será interpretado como baixa demanda.</p><div class="weekly-plan-list">${selected.length?selected.map(entry=>`<article class="weekly-plan-profile"><strong>${weeklyPlanEscape(entry.item.title)}</strong><div class="weekly-plan-profile-grid"><label>Trabalho<select data-plan-profile="workType" data-plan-item="${entry.key}"><option value="">Não definido</option><option value="deep" ${entry.item.workType==='deep'?'selected':''}>Profundo</option><option value="shallow" ${entry.item.workType==='shallow'?'selected':''}>Superficial</option><option value="recovery" ${entry.item.workType==='recovery'?'selected':''}>Recuperação</option></select></label><label>Energia<select data-plan-profile="requiredEnergy" data-plan-item="${entry.key}"><option value="">Não definida</option><option value="low" ${entry.item.requiredEnergy==='low'?'selected':''}>Baixa</option><option value="medium" ${entry.item.requiredEnergy==='medium'?'selected':''}>Média</option><option value="high" ${entry.item.requiredEnergy==='high'?'selected':''}>Alta</option></select></label><label>Minutos<input type="number" min="1" max="720" data-plan-profile="estimatedMinutes" data-plan-item="${entry.key}" value="${entry.item.estimatedMinutes||''}"></label></div></article>`).join(''):'<div class="weekly-empty">Volte e selecione ações.</div>'}</div>`;
 if(weeklyPlanRuntime.step===5){const map=window.CompassoEnergyModel.aggregate(state.data.energyCheckins||[],3),labels={morning:'Manhã',afternoon:'Tarde',evening:'Noite',dawn:'Madrugada'};return`<div class="eyebrow">Dados, não destino</div><h3>5. Consulte seu mapa de energia</h3><p>Use-o como pista prudente, nunca como verdade absoluta.</p><div class="weekly-plan-energy">${Object.entries(labels).map(([key,label])=>`<article><strong>${label}</strong><b>${map[key].sufficient?(map[key].mode?ENERGY_LABELS[map[key].mode]:'Sem padrão'):'Dados insuficientes'}</b><span>${map[key].sampleSize} amostras</span></article>`).join('')}</div>`;}
 if(weeklyPlanRuntime.step===6){const map=window.CompassoEnergyModel.aggregate(state.data.energyCheckins||[],3);plan.distribution=weeklyPlanModel.distribute(selected,map);const slot={morning:'Manhã',afternoon:'Tarde',evening:'Noite',dawn:'Madrugada',protected:'Janela protegida',flexible:'Flexível'};return`<div class="eyebrow">Ordem sugerida</div><h3>6. Distribua conforme demanda e energia</h3><p>A sugestão não altera datas nem agenda. Você confirma apenas a orientação.</p><div class="weekly-plan-distribution">${plan.distribution.map(row=>{const entry=selected.find(x=>x.item.id===row.actionId);return`<article class="weekly-plan-slot"><strong>${weeklyPlanEscape(entry?.item.title)}</strong><b>${slot[row.slot]}</b><span>${row.reason}</span></article>`}).join('')}</div>`;}
 if(weeklyPlanRuntime.step===7)return`<div class="eyebrow">Antecipação</div><h3>7. Marque ações de alto risco</h3><p>Considere esforço, prazo, dependências e incerteza.</p><div class="weekly-plan-list">${selected.map(entry=>{const risks=weeklyPlanModel.risk(entry.item);return`<article class="weekly-plan-risk"><label><input type="checkbox" data-plan-risk="${entry.item.id}" ${plan.riskActionIds.includes(entry.item.id)?'checked':''}><div><strong>${weeklyPlanEscape(entry.item.title)}</strong><span>${risks.length?risks.join(' · '):'sem risco automático; marque se houver risco contextual'}</span></div></label></article>`}).join('')}</div>`;
 if(weeklyPlanRuntime.step===8)return`<div class="eyebrow">Plano B</div><h3>8. Defina contingências</h3><p>O que fazer se faltar tempo, energia ou acesso ao contexto necessário?</p><textarea id="weeklyPlanContingencies" maxlength="800" rows="7" placeholder="Se X acontecer, farei Y...">${weeklyPlanEscape(plan.contingencies)}</textarea>`;
 if(weeklyPlanRuntime.step===9)return`<div class="eyebrow">Preparação</div><h3>9. Prepare ambiente e ritual</h3><p>Liste recursos, sinais de início e distrações a remover.</p><textarea id="weeklyPlanRitual" maxlength="800" rows="7" placeholder="Antes de começar...">${weeklyPlanEscape(plan.ritual)}</textarea>`;
 const goalNames=(state.data.goal||[]).filter(goal=>goal&&typeof goal==='object'&&plan.goalRefs.includes(goal.id)).map(goal=>goal.title);return`<div class="eyebrow">Confirmação explícita</div><h3>10. Revise o plano</h3><p>Confirmar atualizará o Foco da semana com até três ações selecionadas. Nenhuma data será movida.</p><div class="weekly-plan-review"><section><h4>Metas</h4><ul>${goalNames.map(x=>`<li>${weeklyPlanEscape(x)}</li>`).join('')}</ul></section><section><h4>Resultados</h4><ul>${plan.outcomes.map(x=>`<li>${weeklyPlanEscape(x.description)}</li>`).join('')}</ul></section><section><h4>Ações</h4><ul>${selected.map(x=>`<li>${weeklyPlanEscape(x.item.title)}</li>`).join('')}</ul></section><section><h4>Riscos e contingências</h4><ul><li>${plan.riskActionIds.length} ações marcadas</li><li>${weeklyPlanEscape(plan.contingencies||'Sem contingência definida')}</li><li>${weeklyPlanEscape(plan.ritual||'Sem preparação definida')}</li></ul></section></div>`;
}

function renderWeeklyPlan(){document.getElementById('weeklyPlanStep').innerHTML=weeklyPlanStepHtml();renderWeeklyPlanProgress();}
function openWeeklyPlan(){weeklyPlanRuntime.plan=weeklyPlanCurrent();weeklyPlanRuntime.step=weeklyPlanRuntime.plan.step||1;weeklyPlanRuntime.saveRevision++;weeklyPlanRuntime.saveState='idle';renderWeeklyPlan();document.getElementById('weeklyPlanDialog').showModal();}
async function weeklyPlanConfirm(){
 if(weeklyPlanRuntime.confirming)return false;
 const plan=weeklyPlanRuntime.plan;if(!weeklyPlanModel.canConfirm(plan)){showToast('Selecione uma meta, 2 resultados e ao menos 1 ação');return false;}
 const previous=state.data,candidate=structuredClone(previous),candidatePlan=candidate.weeklyPlans.find(item=>item.id===plan.id);
 if(!candidatePlan){showToast('Não foi possível encontrar o rascunho. Abra o plano novamente.');return false;}
 const selected=weeklyPlanSelectedActions(),now=new Date().toISOString();
 candidatePlan.snapshots=selected.map(entry=>({actionId:entry.item.id,domain:entry.domain,title:entry.item.title,workType:entry.item.workType||null,requiredEnergy:entry.item.requiredEnergy||null,estimatedMinutes:entry.item.estimatedMinutes||null,capturedAt:now}));
 candidatePlan.status='confirmed';candidatePlan.confirmedAt=now;candidatePlan.updatedAt=now;
 candidate.focus=selected.slice(0,3).map(entry=>entry.item.title);
 weeklyPlanRuntime.confirming=true;weeklyPlanRuntime.saveRevision++;renderWeeklyPlanProgress();weeklyPlanSetConfirming(true);
 state.data=candidate;
 let saved=false;try{saved=await saveData('Plano semanal confirmado');}catch(error){console.error('[Compasso] Falha ao confirmar plano semanal.',error);}
 if(saved){weeklyPlanRuntime.plan=candidatePlan;weeklyPlanRuntime.confirming=false;weeklyPlanSetConfirming(false);document.getElementById('weeklyPlanDialog').close();return true;}
 state.data=previous;try{await window.CompassoStorage.save(STORAGE_KEY,previous)}catch{}
 renderAll();weeklyPlanRuntime.confirming=false;weeklyPlanRuntime.saveState='failed';weeklyPlanSetConfirming(false);renderWeeklyPlanProgress();
 showToast('Não foi possível confirmar o plano. Seu rascunho continua aberto.');document.getElementById('weeklyPlanNext').focus();return false;
}

installWeeklyPlanStyles();installWeeklyPlanUi();
document.addEventListener('click',event=>{
 if(event.target.closest('#weeklyPlanLaunch')){try{openWeeklyPlan();}catch(error){globalThis.CompassoBootstrapDiagnostic?.fail?.('weekly-plan-feature.js',error);showToast('Não foi possível abrir o planejamento · atualize o aplicativo');}}
 if(event.target.closest('[data-weekly-plan-close]')&&!weeklyPlanRuntime.confirming)document.getElementById('weeklyPlanDialog').close();
 if(event.target.closest('#weeklyPlanBack')){weeklyPlanRuntime.step=Math.max(1,weeklyPlanRuntime.step-1);weeklyPlanSave();renderWeeklyPlan();}
 if(event.target.closest('#weeklyPlanNext')){if(weeklyPlanRuntime.step===10){weeklyPlanConfirm();return;}weeklyPlanRuntime.step=Math.min(10,weeklyPlanRuntime.step+1);weeklyPlanSave();renderWeeklyPlan();}
 const goal=event.target.closest('[data-plan-goal]');if(goal){const ids=new Set(weeklyPlanRuntime.plan.goalRefs);goal.checked?ids.add(goal.dataset.planGoal):ids.delete(goal.dataset.planGoal);weeklyPlanRuntime.plan.goalRefs=[...ids];weeklyPlanSave();}
 const action=event.target.closest('[data-plan-action]');if(action){const refs=new Set(weeklyPlanRuntime.plan.actionRefs);action.checked?refs.add(action.dataset.planAction):refs.delete(action.dataset.planAction);weeklyPlanRuntime.plan.actionRefs=[...refs];weeklyPlanSave();}
 const risk=event.target.closest('[data-plan-risk]');if(risk){const ids=new Set(weeklyPlanRuntime.plan.riskActionIds);risk.checked?ids.add(risk.dataset.planRisk):ids.delete(risk.dataset.planRisk);weeklyPlanRuntime.plan.riskActionIds=[...ids];weeklyPlanSave();}
});
document.addEventListener('input',event=>{
 if(event.target.matches('[data-plan-outcome]')){const index=Number(event.target.dataset.planOutcome),existing=weeklyPlanRuntime.plan.outcomes[index]||{id:`wo${index+1}`};weeklyPlanRuntime.plan.outcomes[index]={...existing,description:event.target.value.trim()};weeklyPlanRuntime.plan.outcomes=weeklyPlanRuntime.plan.outcomes.filter(item=>item.description);weeklyPlanSave();}
 if(event.target.id==='weeklyPlanContingencies'){weeklyPlanRuntime.plan.contingencies=event.target.value;weeklyPlanSave();}
 if(event.target.id==='weeklyPlanRitual'){weeklyPlanRuntime.plan.ritual=event.target.value;weeklyPlanSave();}
});
document.addEventListener('change',event=>{
 const field=event.target.closest('[data-plan-profile]');if(!field)return;const[domain,itemId]=field.dataset.planItem.split(':');const item=state.data[domain]?.find(entry=>entry.id===itemId);if(!item)return;item[field.dataset.planProfile]=field.dataset.planProfile==='estimatedMinutes'?(Number(field.value)||null):(field.value||null);item.updatedAt=new Date().toISOString();weeklyPlanSave('Perfil atualizado');
});
