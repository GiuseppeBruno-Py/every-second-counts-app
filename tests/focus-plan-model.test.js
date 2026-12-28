const test=require('node:test'),assert=require('node:assert/strict'),m=require('../focus-plan-model');
const date='2027-01-07',now='2027-01-07T12:00:00.000Z';
const make=(key,domain='study',lane='cert')=>({key,domain,lane,title:key,startDate:'2027-01-01',dueDate:'2027-02-01'});
const spec={version:1,id:'plan',title:'Foco',maxActive:2,lanes:[{id:'cert',label:'Certificação',limit:1},{id:'read',label:'Leitura',limit:1}],items:[make('spark'),make('professional'),make('book','reading','read')]};
const state={reading:[{id:'historical',title:'Antigo',status:'active',note:'Manter'}],study:[{id:'existing',title:'Spark',status:'active',completedHours:10,note:'Minha nota'}],goal:[],notes:[{id:'note',linkedItemId:'existing'}]};
test('importação não destrói histórico, notas e progresso',()=>{const result=m.importPlan(state,spec,date,now);assert.equal(result.data.study[0].id,'existing');assert.equal(result.data.study[0].note,'Minha nota');assert.equal(result.data.study[0].completedHours,10);assert.equal(result.data.reading[0].status,'active');assert.equal(state.reading[0].status,'active');assert.deepEqual(result.data.notes,state.notes);assert.equal(m.activeCount(result.data),2);assert.equal(m.visible(result.data,'reading').length,2);assert.equal(m.visible(result.data,'reading',true).length,2)});
test('WIP exige concluir ou pausar antes de começar outra frente',()=>{const {data}=m.importPlan(state,spec,date,now);const next=data.study[1];assert.equal(m.canActivate(data,next).ok,false);data.study[0].status='done';assert.equal(m.canActivate(data,next).ok,true);next.status='active';assert.equal(m.activeCount(data),2)});
test('reimportação não duplica ou ressuscita concluídos',()=>{let {data}=m.importPlan(state,spec,date,now);data.study[0].status='done';data=m.importPlan(data,spec,date,now).data;assert.equal(data.study.length,2);assert.equal(data.study[0].status,'done');assert.equal(data.study[1].status,'active')});
test('dados ambíguos e inválidos abortam sem alterar origem',()=>{const dup={...state,study:[...state.study,{id:'duplicate',title:'Spark'}]};assert.throws(()=>m.importPlan(dup,spec,date,now),/mais de um/);assert.throws(()=>m.importPlan(state,{...spec,maxActive:99},date,now),/limite/i);assert.equal(state.study.length,1)});
test('reconciliação bloqueia excessos; desativar preserva os demais fluxos',()=>{const {data}=m.importPlan(state,spec,date,now);data.study[1].status='active';data.reading[0].status='active';assert.equal(m.reconcile(data,now),1);assert.equal(m.activeCount(data),2);data.focusPlan.enabled=false;assert.equal(m.visible(data,'reading').length,2);assert.equal(m.canActivate(data,data.reading[0]).ok,true)});
test('futuras metas permanecem planejadas na importação',()=>{const {data}=m.importPlan({reading:[],study:[],goal:[]},{...spec,items:[{...make('future'),startDate:'2027-01-15'}]},date,now);assert.equal(data.study[0].status,'planned');assert.equal(m.candidate(data,data.study[0]),false)});

test('leituras antigas podem ser retomadas sem ocupar vagas do plano', () => {
  const { data } = m.importPlan(state, spec, date, now);
  const book = data.reading[0];
  assert.equal(m.canActivate(data, book).ok, true);
  assert.equal(m.canExecute(data, book, 'reading'), true);
  assert.equal(m.candidate(data, book), false);
  assert.equal(m.activeCount(data), 2);
  assert.equal(m.canExecute(data, data.study[1], 'study'), false);
  assert.equal(m.canActivate(data, null, 'reading').ok, true);
});

test('prazo de prova, carga e orientação chegam ao estudo vinculado sem substituir a nota', () => {
  const { data } = m.importPlan(state, {
    ...spec,
    items: [{ ...make('spark'), exam: true, targetHours: 40, note: 'Praticar a execução.' }]
  }, date, now);
  const item = data.study[0];
  assert.equal(item.completedHours, 10);
  assert.equal(item.targetHours, 40);
  assert.equal(item.examDate, '2027-02-01');
  assert.equal(item.note, 'Minha nota');
  assert.equal(item.focusPlanItem.note, 'Praticar a execução.');
  assert.equal(item.focusPlanItem.targetHours, 40);
  assert.equal(item.focusPlanItem.exam, true);
});
