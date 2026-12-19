/* Compasso · Plano de foco e limite WIP */
(function(){
  const model=globalThis.CompassoFocusPlanModel;
  const day=value=>value?value.split('-').reverse().join('/'):'';
  const field=(value)=>escapeHtml(value||'');
  function report(item){
    const m=item.focusPlanItem;
    return m?'Início sugerido: '+day(m.startDate)+' · Prazo: '+day(m.dueDate)+(m.expiresOn?' · Acesso até '+day(m.expiresOn):''):'';
  }
  function render(){
    const host=document.getElementById('focusPlanPanel');if(!host)return;
    const plan=model.plan(state.data);
    if(!plan){host.innerHTML='<div class="section-head"><div><h2>Plano de foco</h2><p>Importe metas e limites de atividades em andamento sem substituir seu backup.</p></div><button class="secondary-btn" type="button" data-focus-import>Importar plano JSON</button></div>';return}
    const records=model.rows(state.data).filter(r=>model.belongs(state.data,r.item));
    const lanes=plan.lanes.map(l=>{
      const matching=records.filter(r=>r.item.focusPlanItem.lane===l.id),current=matching.filter(r=>r.item.status==='active'),next=matching.filter(r=>r.item.status==='planned'||r.item.status==='paused').sort((a,b)=>a.item.focusPlanItem.startDate.localeCompare(b.item.focusPlanItem.startDate))[0];
      return '<div class="focus-item"><div><strong>'+field(l.label)+' · '+current.length+'/'+l.limit+'</strong><span>'+current.map(r=>field(r.item.title)+' — '+field(report(r.item))).join(' · ')+(next?' · Próxima: '+field(next.item.title)+' ('+day(next.item.focusPlanItem.dueDate)+')':'')+'</span></div></div>';
    }).join('');
    host.innerHTML='<div class="section-head"><div><h2>'+field(plan.title)+'</h2><p>'+model.activeCount(state.data)+'/'+plan.maxActive+' atividades em andamento. Conclua ou pause para liberar espaço.</p></div></div><div class="focus-list">'+lanes+'</div><div class="card-actions"><button type="button" data-focus-import>Atualizar plano</button><button type="button" data-focus-off>Desativar foco</button></div>';
  }
  function afterGrid(domain){
    const grid=document.getElementById(domain+'Grid');if(!grid)return;
    const plan=model.plan(state.data);let bar=document.querySelector('[data-focus-history-section="'+domain+'"]');
    if(!plan){bar?.remove();return}
    if(!bar){bar=document.createElement('div');bar.className='reading-format-row';bar.dataset.focusHistorySection=domain;grid.before(bar)}
    bar.innerHTML='<button type="button" class="secondary-btn" data-focus-history="'+domain+'" aria-pressed="'+Boolean(state.focusPlanShowHistory)+'">'+(state.focusPlanShowHistory?'Mostrar somente plano':'Mostrar todos / histórico')+'</button>';
    for(const card of grid.querySelectorAll('[data-item-id]')){
      const item=state.data[domain].find(i=>i.id===card.dataset.itemId);if(!item||!model.belongs(state.data,item))continue;
      const meta=document.createElement('p');meta.className='item-meta';meta.textContent=report(item);card.querySelector('.item-head-editorial')?.after(meta);
      const actions=card.querySelector('.card-actions');
      if(!actions)continue;
      if(item.status==='planned'||item.status==='paused'||item.status==='active'){
        const b=document.createElement('button');b.type='button';b.dataset.focusTransition=domain+':'+item.id;b.textContent=item.status==='active'?'Pausar':'Iniciar';actions.appendChild(b);
      }
    }
  }
  function install(){
    const view=document.getElementById('overviewView');if(!view)return;
    const panel=document.createElement('section');panel.id='focusPlanPanel';panel.className='panel';view.prepend(panel);
    const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.hidden=true;document.body.appendChild(input);
    input.addEventListener('change',async()=>{
      const file=input.files?.[0];input.value='';if(!file)return;
      if(file.size>1024*1024)return showToast('Arquivo muito grande para um plano.');
      try{
        if(typeof executionActive==='function'&&executionActive())return showToast('Encerre a sessão em andamento antes de importar.');
        const next=model.importPlan(state.data,JSON.parse(await file.text()));
        if(!confirm('Aplicar plano? '+next.changes.created+' novos itens, '+next.changes.matched+' vinculados, '+next.changes.paused+' pausados. Nenhum registro será excluído. Recomenda-se exportar um backup antes.'))return;
        const previous=state.data;state.data=next.data;state.focusPlanShowHistory=false;
        if(!await saveData('Plano de foco importado')){state.data=previous;renderAll()}
      }catch(error){showToast('Plano não importado: '+error.message)}
    });
    CompassoFeatures.action('[data-focus-import]',()=>input.click());
    CompassoFeatures.action('[data-focus-history]',()=>{state.focusPlanShowHistory=!state.focusPlanShowHistory;renderAll()});
    CompassoFeatures.action('[data-focus-off]',async()=>{if(!model.plan(state.data)||!confirm('Desativar foco? Todos os registros voltarão a aparecer. Os itens pausados não serão reabertos automaticamente.'))return;state.data.focusPlan.enabled=false;state.data.focusPlan.updatedAt=new Date().toISOString();await saveData('Modo de foco desativado')});
    CompassoFeatures.action('[data-focus-transition]',async({target})=>{
      const [domain,id]=target.dataset.focusTransition.split(':');const item=state.data[domain]?.find(i=>i.id===id);if(!item)return;
      if(item.status==='active'){if(typeof executionActive==='function'&&executionActive())return showToast('Encerre a sessão atual antes de pausar.');item.status='paused'}
      else{const check=model.canActivate(state.data,item);if(!check.ok)return showToast(check.reason);item.status='active'}
      item.updatedAt=new Date().toISOString();await saveData('Status atualizado');
    });
    model.reconcile(state.data);
  }
  CompassoFeatures.register('focus-plan',{order:15,install,afterRender:render,afterGrid});
})();
