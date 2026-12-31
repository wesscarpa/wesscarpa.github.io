const fresh = document.querySelector('#fresh');
const cards = document.querySelector('.cards');
const local = location.pathname === '/';
const marks = [
  'M4 25 16 5l12 20H4Zm6-9h12M16 5v20',
  'M16 2c1 10 4 13 14 14-10 1-13 4-14 14C15 20 12 17 2 16 12 15 15 12 16 2Z',
  'M3 25V8m26 17V8M3 12q13 18 26 0M3 20h26M10 20v-2m12 2v-2',
  'M4 24 18 5l9 7-14 16-9 1Zm0 0 9 4M14 10l9 7',
  'M4 10h24l-7 8H11L4 10Zm10 8-4 8h12l-4-8M16 2v4M8 4l2 2m14-2-2 2',
  'M16 3 5 7v8q0 9 11 14 11-5 11-14V7L16 3Zm-5 13 4 4 7-8',
  'M29 16a13 13 0 1 1-26 0 13 13 0 1 1 26 0Zm-7-6-4 8-8 4 4-8Z',
  'M4 23a13 13 0 1 1 24 0M16 20l7-9M5 16h3M24 16h3M16 6v3',
  'M11 16a5 5 0 1 0 10 0 5 5 0 1 0-10 0ZM8 9q-6 7 0 14m16-14q6 7 0 14M4 5q-9 11 0 22M28 5q9 11 0 22'
];
function element(tag, text, cls) {
  const node = document.createElement(tag);
  node.textContent = text;
  if(cls) node.className = cls;
  return node;
}
function show(data) {
  const age = Date.now()/1000 - data.updated;
  const nodes = data.agents.map(({name,role,state,summary}, i)=>{
    const stale = state==='running' && age>1800;
    const status = stale?'unconfirmed':state;
    const item = element('article','',status);
    const icon = document.createElementNS('http://www.w3.org/2000/svg','svg');
    icon.setAttribute('viewBox','0 0 32 32');
    icon.setAttribute('aria-hidden','true');
    const path = document.createElementNS(icon.namespaceURI,'path');
    path.setAttribute('d',marks[i]);
    icon.append(path);
    const title = element('div','','identity');
    title.append(element('h3',name),element('div',role,'role'));
    item.append(icon,title,element('span',status==='running'?'Working':status,'badge'));
    if (status!=='idle') item.append(element('p',stale?'No recent update.':summary));
    return item;
  });
  cards.replaceChildren(...nodes);
  const when = new Date(data.updated*1000).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  fresh.textContent = (age>25200?'Last known status · ':'Updated · ')+when;
}
let last;
async function update() {
  try {
    const response=await fetch(local?'/api/status':'./status.json',{cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!response.ok) throw Error();
    const data=await response.json();
    if(!Number.isSafeInteger(data.updated)||data.agents?.length!==9) throw Error();
    show(data);
    last=data;
  } catch {
    if(last) show(last);
    fresh.textContent=last?'Offline · Showing last known status':'Status unavailable · Retrying';
  } finally {
    setTimeout(update,local?2000:30000);
  }
}
update();
