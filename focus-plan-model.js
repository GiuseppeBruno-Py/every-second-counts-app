/* Compasso · Modelo de plano de foco e WIP */
(function(root){
  const domains=['reading','study','goal'];
  const copy=value=>JSON.parse(JSON.stringify(value));
  const clean=value=>typeof value==='string'?value.trim():'';
  const fold=value=>clean(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const key=value=>typeof value==='string'&&/^[a-zA-Z][a-zA-Z0-9_-]{0,79}$/.test(value)&&!['constructor','prototype','__proto__'].includes(value);
  const date=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&!isNaN(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
  const today=()=>{const n=new Date();return new Date(n.getTime()-n.getTimezoneOffset()*60000).toISOString().slice(0,10)};
  const rows=data=>domains.flatMap(domain=>(Array.isArray(data?.[domain])?data[domain]:[]).map(item=>({domain,item})));
  const plan=data=>data?.focusPlan?.version===1&&data.focusPlan.enabled===true&&Array.isArray(data.focusPlan.lanes)&&data.focusPlan.lanes.every(l=>l&&key(l.id)&&Number.isInteger(l.limit)&&l.limit>0)&&Number.isInteger(data.focusPlan.maxActive)&&data.focusPlan.maxActive>0?data.focusPlan:null;
  const belongs=(data,item)=>!!plan(data)&&item?.focusPlanItem?.planId===plan(data).id&&plan(data).lanes.some(l=>l.id===item.focusPlanItem.lane);
  const visible=(data,domain,history=false)=>(data[domain]||[]).filter(item=>domain==='reading'||!plan(data)||history||belongs(data,item));
  const outsideReading=(data,item,domain)=>!belongs(data,item)&&(domain==='reading'||(domain==null&&data.reading?.includes(item)));
  const candidate=(data,item)=>!plan(data)?['active','planned'].includes(item.status):belongs(data,item)&&item.status==='active';
  function validate(input){
    if(input?.version!==1||!key(input.id)||!clean(input.title)||!Array.isArray(input.lanes)||!input.lanes.length||input.lanes.length>20||!Array.isArray(input.items)||!input.items.length||input.items.length>300)throw Error('Formato de plano de foco inválido.');
    const seen=new Set(), lanes=input.lanes.map(l=>{
      if(!key(l?.id)||seen.has(l.id)||!clean(l.label)||!Number.isInteger(l.limit)||l.limit<1||l.limit>10)throw Error('Frente ou limite WIP inválido.');
      seen.add(l.id);return {id:l.id,label:clean(l.label).slice(0,100),limit:l.limit};
    });
    if(!Number.isInteger(input.maxActive)||input.maxActive<1||input.maxActive>lanes.reduce((s,l)=>s+l.limit,0))throw Error('Limite WIP total inválido.');
    const ids=new Set(),items=input.items.map(x=>{
      if(!key(x?.key)||ids.has(x.key)||!domains.includes(x.domain)||!seen.has(x.lane)||!clean(x.title)||!date(x.startDate)||!date(x.dueDate)||x.startDate>x.dueDate||x.expiresOn&&(!date(x.expiresOn)||x.dueDate>x.expiresOn))throw Error('Item, frente ou prazo inválido no plano.');
      ids.add(x.key);
      return {key:x.key,domain:x.domain,lane:x.lane,title:clean(x.title).slice(0,240),aliases:Array.isArray(x.aliases)?x.aliases.filter(a=>typeof a==='string').map(a=>a.slice(0,240)):[],startDate:x.startDate,dueDate:x.dueDate,expiresOn:x.expiresOn||'',note:clean(x.note).slice(0,2000),priority:Number.isFinite(x.priority)?x.priority:99,targetHours:Number.isFinite(x.targetHours)&&x.targetHours>0?x.targetHours:0,exam:x.exam===true};
    });
    return {version:1,id:input.id,title:clean(input.title).slice(0,160),lanes,maxActive:input.maxActive,items};
  }
  function canExecute(data,item,domain){
    return !plan(data)||outsideReading(data,item,domain)||candidate(data,item);
  }
  function canActivate(data,item,domain){
    const p=plan(data);if(!p||outsideReading(data,item,domain))return {ok:true};
    if(!belongs(data,item))return {ok:false,reason:'Item fora do plano de foco. Reimporte o plano ou desative o modo de foco.'};
    const lane=p.lanes.find(l=>l.id===item.focusPlanItem.lane);
    const other=rows(data).map(r=>r.item).filter(i=>i!==item&&i.status==='active'&&belongs(data,i));
    if(other.filter(i=>i.focusPlanItem.lane===lane.id).length>=lane.limit)return {ok:false,reason:'Limite WIP da frente '+lane.label+' atingido. Conclua ou pause um item primeiro.'};
    if(other.length>=p.maxActive)return {ok:false,reason:'Limite WIP total atingido. Conclua ou pause um item primeiro.'};
    return {ok:true};
  }
  function reconcile(data,now=new Date().toISOString()){
    const p=plan(data);if(!p)return 0;
    const active=rows(data).filter(({domain,item})=>item.status==='active'&&!outsideReading(data,item,domain)).map(r=>r.item);
    const counts=new Map();let used=0,changed=0;
    active.sort((a,b)=>(a.focusPlanItem?.priority??99)-(b.focusPlanItem?.priority??99)||String(a.focusPlanItem?.dueDate||'').localeCompare(String(b.focusPlanItem?.dueDate||''))||String(a.id).localeCompare(String(b.id)));
    for(const item of active){
      const lane=p.lanes.find(l=>l.id===item.focusPlanItem?.lane);
      if(belongs(data,item)&&lane&&used<p.maxActive&&(counts.get(lane.id)||0)<lane.limit){counts.set(lane.id,(counts.get(lane.id)||0)+1);used++}
      else{item.status='paused';item.updatedAt=now;changed++}
    }
    return changed;
  }
  function importPlan(data,input,day=today(),now=new Date().toISOString()){
    const spec=validate(input),next=copy(data);
    for(const d of domains)if(!Array.isArray(next[d]))next[d]=[];
    const assigned=new Set(),changes={matched:0,created:0,paused:0};
    next.focusPlan={version:1,id:spec.id,title:spec.title,lanes:spec.lanes,maxActive:spec.maxActive,enabled:true,updatedAt:now};
    for(const x of spec.items){
      const list=next[x.domain], already=list.filter(i=>i.focusPlanItem?.planId===spec.id&&i.focusPlanItem?.key===x.key);
      const names=new Set([x.title,...x.aliases].map(fold).filter(Boolean));
      const matches=already.length?already:list.filter(i=>names.has(fold(i.title)));
      if(matches.length>1)throw Error('Há mais de um item correspondente a "'+x.title+'". Ajuste o título ou alias antes de importar.');
      let item=matches[0];
      if(item&&assigned.has(item))throw Error('Um registro corresponde a mais de uma meta do plano.');
      if(item){changes.matched++}
      else{
        const id='focus-'+spec.id+'-'+x.key;
        if(list.some(i=>i.id===id))throw Error('Identificador de item já existe. Revise o arquivo.');
        item={id,title:x.title,status:'planned',note:x.note,progress:0,meta:'Plano de foco',updatedAt:now};
        if(x.domain==='study'){item.studyUnit='hours';item.completedHours=0;item.targetHours=x.targetHours}
        list.push(item);changes.created++;
      }
      assigned.add(item);
      item.focusPlanItem={planId:spec.id,key:x.key,lane:x.lane,startDate:x.startDate,dueDate:x.dueDate,expiresOn:x.expiresOn,priority:x.priority,note:x.note,targetHours:x.targetHours,exam:x.exam};
      if(x.domain==='study'){
        if(x.exam)item.examDate=x.dueDate;
        if(x.targetHours&&item.studyUnit!=='days'&&!(item.targetHours>0))item.targetHours=x.targetHours;
      }
      item.updatedAt=now;
    }
    for(const {item} of rows(next))if(item.focusPlanItem?.planId===spec.id&&!assigned.has(item)){delete item.focusPlanItem;item.updatedAt=now}
    changes.paused+=reconcile(next,now);
    const due=[...assigned].filter(i=>i.status==='planned'&&i.focusPlanItem.startDate<=day&&i.focusPlanItem.dueDate>=day).sort((a,b)=>a.focusPlanItem.priority-b.focusPlanItem.priority||a.focusPlanItem.dueDate.localeCompare(b.focusPlanItem.dueDate));
    for(const item of due)if(canActivate(next,item).ok){item.status='active';item.updatedAt=now}
    return {data:next,changes};
  }
  const activeCount=data=>rows(data).filter(r=>r.item.status==='active'&&belongs(data,r.item)).length;
  const api={plan,belongs,visible,candidate,validate,canActivate,canExecute,reconcile,importPlan,activeCount,rows};
  root.CompassoFocusPlanModel=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
