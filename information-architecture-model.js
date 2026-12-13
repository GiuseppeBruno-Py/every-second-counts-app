/* Compasso · Modelo declarativo da arquitetura de informação */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.CompassoInformationArchitectureModel=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const modes=Object.freeze(['essential','knowledge','advanced']);
  const rank=Object.freeze({essential:0,knowledge:1,advanced:2});
  const areas=Object.freeze([
    {id:'today',label:'Hoje',icon:'compasso-today',level:'essential',order:10,route:'today'},
    {id:'fronts',label:'Frentes',icon:'compasso-fronts',level:'essential',order:20,route:'fronts'},
    {id:'review',label:'Revisão',icon:'compasso-review',level:'essential',order:30,route:'review'}
  ]);
  const views=Object.freeze([
    {id:'reading',area:'fronts',label:'Leituras & Mangás',description:'Livros físicos, digitais e mangás avaliados volume a volume.',icon:'book',level:'essential',order:10,route:'reading'},
    {id:'study',area:'fronts',label:'Estudos',description:'Cursos, certificações, edital por tópicos e prática deliberada.',icon:'study',level:'essential',order:20,route:'study'},
    {id:'goal',area:'fronts',label:'Metas',description:'Resultados conectados à execução.',icon:'target',level:'essential',order:30,route:'goal'},
    {id:'capabilities',area:'fronts',label:'Capacidades',description:'Defina o que quer conseguir fazer e sua próxima tentativa.',icon:'compass',level:'advanced',order:40,route:'capabilities'},
    {id:'weekly',area:'review',label:'Revisão semanal',description:'Feche a semana em 3 passos com evidências e prioridades.',icon:'calendar',level:'essential',order:10,route:'weekly'},
    {id:'dailyreview',area:'review',label:'Grifos & Feynman',description:'Revisite 3 grifos por dia, explique com suas palavras e exporte para o Anki.',icon:'book',level:'essential',order:15,route:'dailyreview'},
    {id:'weakness',area:'review',label:'Caderno de erros',description:'Transforme falhas em correções práticas e leve direto para Hoje.',icon:'target',level:'essential',order:20,route:'weakness'},
    {id:'analytics',area:'review',label:'Ritmo & Histórico',description:'Hábitos, correlação Energia × Foco, tendência e histórico de sessões.',icon:'spark',level:'essential',order:30,route:'analytics'},
    {id:'outcomes',area:'review',label:'Resultados (avançado)',description:'Comparação detalhada planejado vs. realizado.',icon:'target',level:'advanced',order:40,route:'outcomes'},
    {id:'notes',area:null,label:'Notas (legado)',description:'Acervo legado preservado no backup.',icon:'note',level:'advanced',order:80,route:'notes'},
    {id:'dictionary',area:null,label:'Relações (legado)',description:'Acervo legado preservado no backup.',icon:'link',level:'advanced',order:85,route:'dictionary'},
    {id:'context',area:null,label:'Busca contextual (legado)',description:'Acervo legado preservado no backup.',icon:'brain',level:'advanced',order:88,route:'context'},
    {id:'recall',area:null,label:'Active Recall (legado)',description:'Acervo legado de cards exportável para o Anki.',icon:'brain',level:'advanced',order:90,route:'recall'}
  ]);
  const aliases=Object.freeze({core:'essential',simple:'essential',learning:'knowledge',expert:'advanced'});
  function mode(value){const normalized=aliases[value]||value;return modes.includes(normalized)?normalized:'essential'}
  function area(id){return areas.find(item=>item.id===id)||null}
  function view(id){return views.find(item=>item.id===id)||null}
  function areaFor(route){if(route==='overview')return'today';const direct=area(route);if(direct)return direct.id;const item=view(route);return item?item.area:'today'}
  function visible(level,current){return rank[level]<=rank[mode(current)]}
  function viewsFor(areaId,current,{includeHidden=false}={}){return views.filter(item=>item.area===areaId&&(includeHidden||visible(item.level,current))).sort((a,b)=>a.order-b.order)}
  function resolve(route,{fallback='today'}={}){if(['overview','atlas','journal'].includes(route))return'today';const foundArea=area(route);if(foundArea)return foundArea.route;const foundView=view(route);if(foundView&&foundView.area)return foundView.route;if(foundView&&foundView.id==='recall')return'recall';return fallback}
  function migratePreference(value){return mode(value)}
  return Object.freeze({modes,areas,views,mode,area,view,areaFor,visible,viewsFor,resolve,migratePreference});
});
