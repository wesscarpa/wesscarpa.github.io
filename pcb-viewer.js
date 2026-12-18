(() => {
  "use strict";
  const el = id => document.getElementById(id);
  el("pcb-altium-load").addEventListener("click",()=>{
    const button=el("pcb-altium-load"),host=el("pcb-altium-host"),notice=el("pcb-altium-status");
    button.disabled=true;
    const viewer=document.createElement("div");
    viewer.className="altium-ecad-viewer";
    viewer.dataset.projectToken="%2FYuUqazWA0i1J39%2FEKNa%2FnUSAQ%3D%3D";
    viewer.dataset.enabledViews="3D,PCB";viewer.dataset.activeView="3D";viewer.dataset.theme="dark";
    viewer.style.cssText="height:500px;max-width:100%;overflow:hidden;border:1px solid #355163;border-radius:8px";
    host.append(viewer);host.hidden=false;
    notice.textContent="Requesting Altium viewer…";
    const script=document.createElement("script");
    script.src="https://viewer.altium.com/client/static/js/embed.js?ver=639314505685619168";
    script.onload=()=>{notice.textContent="Altium script loaded. If the board remains blank, the sharing token or service may be unavailable. The local CAD preview is unaffected.";};
    script.onerror=()=>{notice.textContent="Altium could not be reached. The local CAD preview is unaffected.";host.hidden=true;viewer.remove();button.disabled=false;script.remove();};
    document.head.append(script);
  });
})();
