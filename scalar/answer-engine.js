/* Deterministic entity resolution. Never search or expose suggestions before submission.
   The optional Wikidata path verifies a typed entity and a referenced, compatible quantity.
   Its result is independent of the target score. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.AnswerEngine=api;
})(typeof window!=='undefined'?window:globalThis,()=>{
  'use strict';
  const roman={i:'1',ii:'2',iii:'3',iv:'4',v:'5',vi:'6',vii:'7',viii:'8',ix:'9',x:'10'};
  const normalize=input=>String(input??'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[’‘']/g,'').replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim()
    .replace(/^(?:the|an|a)\s+/,'').replace(/^(?:state|country|territory)\s+of\s+/,'')
    .replace(/\s+(?:part\s+)?(i{1,3}|iv|v|vi{1,3}|ix|x)$/,(all,r)=>' '+roman[r]).trim();
  const compact=s=>normalize(s).replace(/\s+/g,'');
  const unique=list=>[...new Set(list)];
  const pluralWords={mice:'mouse',geese:'goose',wolves:'wolf',hooves:'hoof',loaves:'loaf',leaves:'leaf',knives:'knife',calves:'calf',oxen:'ox'};
  function singular(input){
    const words=normalize(input).split(' '),end=words.pop()??'';
    const s=pluralWords[end]??(end.length>4&&end.endsWith('ies')?end.slice(0,-3)+'y':end.length>4&&/(ches|shes|xes|zes|sses)$/.test(end)?end.slice(0,-2):end.length>3&&end.endsWith('s')&&!/(ss|us|is)$/.test(end)?end.slice(0,-1):end);
    return [...words,s].join(' ');
  }
  function keys(x){
    return unique([x.name,...(x.aliases??[])].map(compact).filter(Boolean));
  }
  // Optimal string alignment: an adjacent transposition counts as a single typo.
  function distance(a,b){
    const dp=Array.from({length:a.length+1},(_,i)=>[i,...Array(b.length).fill(0)]);
    for(let j=0;j<=b.length;j++)dp[0][j]=j;
    for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
      dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
      if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])dp[i][j]=Math.min(dp[i][j],dp[i-2][j-2]+1);
    }
    return dp[a.length][b.length];
  }
  function excluded(q,input){
    const target=compact(input);
    return !!target&&[q.target,...(q.exclude??[]),...(q.excludeAliases??[])].some(s=>compact(s)===target);
  }
  const labelYear=(input)=>{
    const m=String(input).trim().match(/^(.*?)\s*\(?((?:18|19|20)\d\d)\)?$/);
    return m&&m[1].trim()?{text:m[1].trim(),year:m[2]}:{text:String(input).trim(),year:null};
  };
  const idOf=x=>x.id??x.name;
  function outcome(choices,method){
    const xs=[...new Map(choices.map(x=>[idOf(x),x])).values()];
    return xs.length===1?{status:'matched',answer:xs[0],method}:xs.length>1?{status:'ambiguous',choices:xs.slice(0,5),method}:{status:'missing'};
  }
  function resolveLocal(q,input){
    const n=compact(input);
    if(!n||n.length>100||!/\p{L}/u.test(input))return {status:'missing'};
    if(excluded(q,input))return {status:'excluded'};
    const entries=q.choices.map(x=>({x,k:keys(x)}));
    // Exact titles and aliases always win over guesses.
    const exact=entries.filter(e=>e.k.includes(n)).map(e=>e.x);
    if(exact.length)return outcome(exact,'exact');
    if(q.kind==='film'){
      const part=labelYear(input);
      if(part.year){
        const found=entries.filter(e=>String(e.x.year??e.x.name.match(/\((\d{4})\)/)?.[1])===part.year&&e.k.some(k=>k===compact(part.text)||k===compact(part.text+part.year))).map(e=>e.x);
        if(found.length)return outcome(found,'year');
        return {status:'missing'};
      }
    }
    if(['mass','length','height'].includes(q.kind)||q.subject==='WILD WORLD'){
      const one=compact(singular(input));
      if(one!==n){
        const hits=entries.filter(e=>e.k.includes(one)).map(e=>e.x);
        if(hits.length)return outcome(hits,'plural');
      }
    }
    if(n.length<4)return {status:'missing'};
    const max=n.length<8?1:n.length<15?2:3;
    const nums=n.match(/\d+/g)?.join(',')??'';
    const ranked=entries.map(e=>({x:e.x,d:Math.min(...e.k.filter(k=>Math.abs(k.length-n.length)<=max&&(!(k.startsWith(n)||n.startsWith(k))||Math.abs(k.length-n.length)===1)&&((k.match(/\d+/g)?.join(',')??'')===nums)).map(k=>distance(n,k)),Infinity)})).filter(e=>e.d<=max).sort((a,b)=>a.d-b.d);
    if(!ranked.length)return {status:'missing'};
    // Ambiguous fuzzy guesses must be explicitly selected; never silently choose one.
    return outcome(ranked.filter(e=>e.d===ranked[0].d).map(e=>e.x),'typo');
  }
  const RULES={
    film:{property:'P2047',types:['Q11424'],units:{Q7727:1,Q11574:1/60,Q25235:60},min:30,max:1000},
    height:{property:'P2048',types:['Q811979','Q41176','Q12518','Q4989906','Q860861'],units:{Q11573:1,Q828224:1000,Q3710:.3048,Q174728:.01},min:.1,max:2000},
    mass:{property:'P2067',types:['Q223557','Q42889','Q16521','Q35120','Q40218','Q41176','Q11446'],units:{Q11570:1,Q41803:.001,Q100995:.45359237,Q191118:1000},min:.000001,max:1e12},
    length:{property:'P2043',types:['Q223557','Q42889','Q16521','Q41176','Q811979','Q40218','Q11446'],units:{Q11573:1,Q828224:1000,Q3710:.3048,Q174728:.01},min:.000001,max:1e7}
  };
  // Q35120 is too broad (entity), not a meaningful physical-object type.
  RULES.mass.types=RULES.mass.types.filter(x=>x!=='Q35120');
  const qid=x=>typeof x==='string'&&/^Q\d+$/.test(x);
  const ids=(entity,prop)=>unique((entity?.claims?.[prop]??[]).filter(c=>c.rank!=='deprecated').map(c=>c.mainsnak?.datavalue?.value?.id).filter(qid));
  const releaseYears=entity=>(entity?.claims?.P577??[]).filter(x=>x.rank!=='deprecated').map(c=>c.mainsnak?.datavalue?.value?.time?.match(/^\+(\d{4})/)?.[1]).filter(Boolean);
  const entityNames=entity=>[entity.labels?.en?.value,...(entity.aliases?.en??[]).map(x=>x.value)].filter(Boolean);
  // A direct reference or a linked Wikimedia import can support a provisional playtest value.
  const sourceRef=claim=>(claim.references??[]).some(r=>(r.snaks?.P854??[]).length||(r.snaks?.P248??[]).length||((r.snaks?.P143??[]).length&&(r.snaks?.P4656??[]).length));
  function quantityFor(entity,kind){
    const rule=RULES[kind];if(!rule)return null;
    const all=(entity?.claims?.[rule.property]??[]).filter(c=>c.rank!=='deprecated'&&c.mainsnak?.datavalue?.type==='quantity');
    const preferred=all.filter(c=>c.rank==='preferred');
    // Do not pick from different editions, parts, sexes, dates, or definitions by closeness.
    const statements=preferred.length?preferred:all;
    const values=[];
    for(const c of statements){
      if(!sourceRef(c)||Object.keys(c.qualifiers??{}).some(k=>!['P585','P813'].includes(k)))continue;
      const v=c.mainsnak.datavalue.value,unit=rule.units[String(v.unit).split('/').at(-1)];
      if(!unit)continue;
      const amount=Number(v.amount)*unit;
      if(!Number.isFinite(amount)||amount<rule.min||amount>rule.max)continue;
      const lo=v.lowerBound!==undefined?Number(v.lowerBound)*unit:amount,hi=v.upperBound!==undefined?Number(v.upperBound)*unit:amount;
      if(!Number.isFinite(lo)||!Number.isFinite(hi)||lo<=0||hi<lo||amount<lo||amount>hi||hi-lo>amount*.6)continue;
      values.push({value:amount,rangeMin:lo,rangeMax:hi});
    }
    // Multiple incompatible measurements are genuinely unresolved, not an opportunity to optimize scores.
    if(!values.length||values.length!==statements.length)return null;
    values.sort((a,b)=>a.value-b.value);
    if(values.at(-1).value-values[0].value>Math.max(kind==='film'?1:0,values[0].value*.01))return null;
    return values[Math.floor((values.length-1)/2)];
  }
  async function wikiLookup(q,input,{fetcher=fetch,signal}={}){
    const rule=RULES[q.lookup];if(!rule||excluded(q,input))return {status:'missing'};
    // Only submitted, short entity names. Avoid sending links, addresses and arbitrary prose.
    if(!input||input.length>90||/@|https?:|www\.|\n/.test(input)||!/[\p{L}]/u.test(input))return {status:'missing'};
    const parsed=q.lookup==='film'?labelYear(input):{text:input.trim(),year:null},n=compact(parsed.text);
    const get=async params=>{
      const url='https://www.wikidata.org/w/api.php?'+new URLSearchParams({format:'json',origin:'*',...params});
      const response=await fetcher(url,{signal,credentials:'omit',referrerPolicy:'no-referrer'});
      if(!response.ok)throw Error('Lookup unavailable');
      const data=await response.json();
      if(data.error)throw Error('Lookup unavailable');
      return data;
    };
    try{
      const search=await get({action:'wbsearchentities',search:parsed.text,language:'en',uselang:'en',type:'item',limit:'10'});
      const found=unique((search.search??[]).map(e=>e.id).filter(qid));if(!found.length)return {status:'missing'};
      const result=await get({action:'wbgetentities',ids:found.join('|'),props:'labels|aliases|claims|descriptions',languages:'en'});
      let matching=Object.values(result.entities??{}).filter(e=>qid(e.id)&&entityNames(e).some(s=>compact(s)===n)&&(!parsed.year||releaseYears(e).includes(parsed.year)));
      // Skip people; physical categories need a type ancestor, not merely a matching quantity.
      matching=matching.filter(e=>!ids(e,'P31').includes('Q5'));
      if(!matching.length)return {status:'missing'};
      const ancestry=new Map(matching.map(e=>[e.id,new Set([...ids(e,'P31'),...ids(e,'P279')])]));
      // Only query ancestor classes if a candidate is not already type-verified.
      for(let hop=0;hop<2;hop++){
        const unresolved=matching.filter(e=>!rule.types.some(t=>ancestry.get(e.id).has(t)));
        const types=unique(unresolved.flatMap(e=>[...ancestry.get(e.id)])).slice(0,45);
        if(!types.length)break;
        const more=await get({action:'wbgetentities',ids:types.join('|'),props:'claims'});
        for(const e of unresolved){const a=ancestry.get(e.id);for(const id of [...a])for(const parent of ids(more.entities?.[id],'P279'))a.add(parent)}
      }
      const typed=matching.filter(e=>rule.types.some(t=>ancestry.get(e.id).has(t)));
      const verified=typed.flatMap(e=>{
        const measurement=quantityFor(e,q.lookup);
        if(!measurement)return [];
        const name=entityNames(e)[0];if(!name||excluded(q,name)||entityNames(e).some(s=>excluded(q,s)))return [];
        const year=q.lookup==='film'?releaseYears(e)[0]:undefined;
        const variable=['mass','length'].includes(q.lookup);
        const v=measurement.value;
        return [{name:year?name+' ('+year+')':name,value:v,aliases:entityNames(e).slice(0,12),id:'wd:'+e.id,
          ...(variable&&measurement.rangeMin===measurement.rangeMax?{rangeMin:v*.85,rangeMax:v*1.15}:measurement),
          source:'https://www.wikidata.org/wiki/'+e.id,sourceLabel:'Wikidata · referenced quantity',lookup:true}];
      });
      if(!verified.length)return {status:'missing'};
      // If multiple exact entities exist but we cannot measure all of them, do not choose the one that happens to have data.
      if(typed.length>verified.length)return {status:'missing'};
      return outcome(verified,'wikidata');
    }catch(e){return {status:signal?.aborted?'timeout':'unavailable'}}
  }
  return {normalize,compact,distance,resolveLocal,wikiLookup,quantityFor,excluded};
});
