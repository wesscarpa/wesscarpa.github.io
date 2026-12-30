const fresh = document.getElementById('fresh');
const historyList = document.getElementById('history');
const stamp = seconds => new Date(seconds*1000).toISOString().slice(0,16).replace('T',' ');
async function update() {
  try {
    const response = await fetch('./checks.json', {cache:'no-store'});
    if (!response.ok) throw Error();
    const times = await response.json();
    if (!Array.isArray(times) || !times.length || !times.every(t=>Number.isSafeInteger(t) && t>0 && t<1e11)) throw Error();
    const latest = times[0];
    const stale = Date.now()/1000 - latest > 7*3600;
    fresh.textContent = (stale?'Last known snapshot · ':'Updated · ')+stamp(latest)+' UTC';
    document.querySelectorAll('.result').forEach(item=>{
      item.textContent='Checked · '+stamp(latest).slice(11)+' UTC';
    });
    historyList.replaceChildren(...times.slice(0,8).map(t=>{
      const row=document.createElement('div'), label=document.createElement('b'), time=document.createElement('time');
      row.className='row';
      label.textContent='3 checks recorded';
      time.dateTime=new Date(t*1000).toISOString();
      time.textContent=stamp(t);
      row.append(label,time);
      return row;
    }));
  } catch {
    fresh.textContent='Refresh unavailable · Showing last known data';
  }
}
update();
setInterval(update,120000);
