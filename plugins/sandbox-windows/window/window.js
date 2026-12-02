'use strict';
const $=id=>document.getElementById(id);
const frame=document.querySelector('iframe'), key=document.querySelector('meta[name=sandbox-key]').content;
const element=(tag,cls,text)=>{
  const e=document.createElement(tag);
  if (cls) e.className=cls;
  if (text!==undefined) e.textContent=text;
  return e;
};
const icon=()=>$('eye').firstElementChild.cloneNode(true);
let s={}, boxes=[], cut=42, xray=false, bare=false, showCalls=true, showMarks=true;
let lastData='', lastMark=0, markUntil=0, markIds=[], refreshAgain=false, refreshing=false, mounted=false;
let markTimer, statusTimer;
function note(message) {
  clearTimeout(statusTimer); $('status').textContent=message; $('status').hidden=bare || !message;
  if (message) statusTimer=setTimeout(()=>{$('status').hidden=true;},4500);
}
function tell(type,fields={}) { frame.contentWindow?.postMessage({sandbox:1,type,...fields},'*'); }
async function write(route,payload) {
  const r=await fetch('/'+route,{method:'POST',headers:{'Content-Type':'application/json','X-Sandbox-Token':key},
    body:JSON.stringify({instance:s.instance,...payload})});
  const out=await r.json();
  if (!r.ok) throw Error(out.error || 'Try opening your app again.');
  return out;
}
async function visibility(kind,name,off) {
  try { await write('hide',{kind,name,off}); await refresh(); }
  catch(e) { note(e.message); }
}
function eye(kind,name,caption) {
  const off=s.hidden[kind].includes(name);
  const b=element('button',off?'off':'');
  b.append(icon(),document.createTextNode(caption));
  b.ariaLabel=(off?'Show ':'Hide ')+name+' '+(kind==='tools'?'tool':'field');
  b.title=b.ariaLabel;
  b.onclick=()=>visibility(kind,name,!off);
  return b;
}
function wipe() {
  document.documentElement.style.setProperty('--cut',cut+'%');
  tell('split',{cut:xray && !bare ? cut : null});
  $('line').setAttribute('aria-valuenow',Math.round(cut));
  // Place labels at their object first. Move only as far as necessary to
  // keep the complete string inside the exposed side and clear of other text.
  const plane=$('plane'), margin=innerWidth*cut/100+10, right=innerWidth-8;
  const legend=plane.querySelector('.legend'), rest=plane.querySelector('.unmapped');
  if (!legend || !rest) return;
  const top=legend.getBoundingClientRect().bottom+4;
  const bottom=Math.min(innerHeight-75,rest.childElementCount?rest.getBoundingClientRect().top-4:innerHeight);
  const all=[...plane.querySelectorAll('.value,.tool')];
  const blocks=all.filter(el=>el.classList.contains('block'));
  const loose=place(all.filter(el=>!el.classList.contains('block')));
  // Several rows fighting for the same strip scatter their values until two
  // rows read as one. Then show each row as one block, the way the AI gets it.
  if (blocks.length>1 && loose.moved>loose.values*.3) place(all.filter(el=>!el.dataset.part));
  function place(objects) {
  for (const el of all) {el.style.visibility='hidden';el.inert=true;}
  const candidates=objects.filter(el=>Number(el.dataset.edge)>margin-10);
  // Some drawings put all the names along the left-hand margin. Carry their
  // values across at the same height when the reveal has no anchors of its own.
  const eligible=candidates.some(el=>el.classList.contains('value'))?new Set(candidates):new Set(objects);
  const taken=[],seen=new Set(),more=plane.querySelector('.overflow-values');
  let values=0,moved=0;
  const grouped=objects.some(el=>el.classList.contains('block'));
  more.replaceChildren();
  for (const el of objects) {
    el.style.visibility='hidden';el.inert=true;
    const signature=el.dataset.signature;
    if (!eligible.has(el) || (signature && seen.has(signature)) || right-margin<32) continue;
    el.style.maxWidth=(right-margin)+'px';
    const width=Math.min(right-margin,el.offsetWidth),height=el.offsetHeight;
    const x=Math.max(margin,Math.min(right-width,Number(el.dataset.x)-width/2));
    const y=Math.max(top,Math.min(bottom-height,Number(el.dataset.y)-height/2));
    let best=null;
    // Find a free vertical interval at the anchor and nearby columns. This
    // bounds layout work even when an app exposes hundreds of field bindings.
    const occupied=taken.slice().sort((a,b)=>a.top-b.top);
    const near=taken.slice().sort((a,b)=>Math.abs(a.left-x)-Math.abs(b.left-x)).slice(0,4);
    // Values side by side keep a clear gap, so two rows never read as one line.
    const gap=16, vgap=grouped?12:3;
    for (const left of [x,margin,right-width,...near.flatMap(r=>[r.right+gap,r.left-width-gap])]) {
      if (left<margin || left+width>right+.5) continue;
      let start=top;
      const consider=end=>{
        if (end-start<height) return;
        const at=Math.min(Math.max(start,y),end-height),score=Math.abs(left-x)+2*Math.abs(at-y);
        if (!best || score<best.score) best={left,right:left+width,top:at,bottom:at+height,score};
      };
      for (const r of occupied) {
        if(r.right+gap<=left || r.left>=left+width+gap) continue;
        consider(r.top-vgap);start=Math.max(start,r.bottom+vgap);
      }
      consider(bottom);
      if (best?.score===0) break;
    }
    if (signature) seen.add(signature);
    if (!signature) {values++;if (!best || best.score>30) moved++;}
    if (!best) {
      const entry=element('div');
      if (signature) entry.append(toolEye(signature));else entry.append(...Array.from(el.childNodes,n=>n.cloneNode(true)));
      more.append(entry);continue;
    }
    taken.push(best);
    el.style.left=best.left+'px';el.style.top=best.top+'px';
    el.style.visibility='visible';el.inert=false;
  }
  more.parentElement.hidden=!more.childElementCount;
  return {values,moved};
  }
}
function position(el,x,y,w,h) {
  el.style.left=x+'px';el.style.top=y+'px';
  if (w!==undefined) {el.style.width=w+'px';el.style.height=h+'px';}
  return el;
}
function shape(box) {
  const el=position(element('div','shape'),box.x,box.y,box.w,box.h);
  if (box.outline) el.classList.add('outline');
  el.style.borderRadius=box.radius;
  if (/^(polygon|circle|ellipse|inset|path)\(/.test(box.clip)) el.style.clipPath=box.clip;
  if (!box.drawing?.length) return el;
  el.classList.add('vector');
  const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg');
  svg.setAttribute('width','100%');svg.setAttribute('height','100%');
  for (const [index,part] of box.drawing.entries()) {
    if (!['path','rect','circle','ellipse','polygon','polyline','line'].includes(part.tag)) continue;
    const node=document.createElementNS(ns,part.tag);
    for (const [k,v] of Object.entries(part.attrs))
      if (['d','points','x','y','x1','y1','x2','y2','width','height','rx','ry','cx','cy','r'].includes(k)) node.setAttribute(k,v);
    node.setAttribute('transform','matrix('+part.m.join(' ')+')');
    node.setAttribute('fill',part.fill?(index%2?'#eceeeb':'#e7e9e7'):'none');
    node.setAttribute('stroke',part.stroke?'#d9dcd8':'none');
    node.setAttribute('stroke-width',part.sw);
    svg.append(node);
  }
  el.append(svg);return el;
}
function value(row,k) {
  if (s.hidden.fields.includes(k)) {
    const bar=element('i','ghost');bar.ariaLabel='Hidden field';return bar;
  }
  return document.createTextNode(String(row[k] ?? ''));
}
function toolEye(name) {
  const t=s.tools.find(t=>t.name===name);
  if (!t) return null;
  const args=Object.keys(t.inputs), blocked=args.find(k=>s.hidden.fields.includes(k)) ||
    (t.kind==='change' && s.hidden.fields.includes('id') && 'id');
  if (blocked && !s.hidden.tools.includes(name)) {
    const b=eye('fields',blocked,'hidden');
    b.ariaLabel=b.title='Show '+blocked+' to share '+name;
    return b;
  }
  return eye('tools',name,s.hidden.tools.includes(name)?'hidden':name+'('+args.join(', ')+')');
}
function anchor(kind,b,offset=0) {
  const el=element('div',kind+' label');
  Object.assign(el.dataset,{x:b.x+b.w/2,y:b.y+b.h/2+offset,edge:b.x+b.w});
  return el;
}
function project() {
  if (!xray || bare || !s.data) return;
  const plane=$('plane'), shapes=[], content=[], legend=element('div','legend'), rest=element('div','unmapped');
  const rows=new Map(Object.values(s.data).flat().map(r=>[r.id,r]));
  const mapped=new Set(), rowFields=new Map();
  const edges=new Map(boxes.filter(b=>b.record).map(b=>[b.row,b.x+b.w]));
  function rowLabel(kind,b,offset=0) {
    const el=anchor(kind,kind==='value' && b.field && b.text ? b.text : b,offset);
    // Reveal the whole record while its object crosses the divider. A receipt
    // can put the name on its far left and the price all the way to the right.
    el.dataset.edge=Math.max(Number(el.dataset.edge),edges.get(b.row) || 0);
    return el;
  }
  for (const b of boxes.filter(b=>b.field)) {
    if (!rowFields.has(b.row)) rowFields.set(b.row,new Set());
    rowFields.get(b.row).add(b.field);
  }
  for (const b of boxes) {
    const row=rows.get(b.row);
    if (b.record || b.shape) shapes.push(shape(b));
    if (b.field && row && Object.hasOwn(row,b.field)) {
      const label=rowLabel('value',b);label.dataset.part=1;
      label.append(value(row,b.field));content.push(label);
    }
    if (b.record && row) {
      const missing=Object.keys(row).filter(k=>k!=='id' && !rowFields.get(b.row)?.has(k));
      if (missing.length) {
        const label=rowLabel('value',b);
        label.dataset.extra=b.row;label.dataset.part=1;
        for (const k of missing) label.append(value(row,k),element('br'));
        content.push(label);
      }
      // The same row as one block, shown instead when rows crowd each other.
      const block=rowLabel('value block',b);
      for (const k of [...(rowFields.get(b.row) || []),...missing].filter(k=>Object.hasOwn(row,k)))
        block.append(value(row,k),element('br'));
      if (block.childElementCount) content.push(block);
    }
    if (b.tool) {
      const control=toolEye(b.tool);
      if (control) {
        const label=rowLabel('tool',b,b.field || b.record ? Math.min(b.h/2,32)+8:0);
        label.dataset.signature=b.tool;label.append(control);content.push(label);mapped.add(b.tool);
      }
    }
  }
  for (const [group,records] of Object.entries(s.data)) {
    const schema=element('div','schema label');
    schema.append(document.createTextNode(group+' {'));
    for (const k of new Set(records.flatMap(r=>Object.keys(r)))) schema.append(eye('fields',k,k));
    schema.append(document.createTextNode('}'));legend.append(schema);
  }
  for (const t of s.tools.filter(t=>!mapped.has(t.name))) {
    const label=element('div','label');label.append(toolEye(t.name));rest.append(label);
  }
  if (!content.some(el=>el.classList.contains('value'))) {
    rest.classList.add('fallback-tools');
    const fallback=element('div','fallback');
    for (const row of rows.values()) {
      const line=element('div');
      for (const k of Object.keys(row)) {line.append(value(row,k),document.createTextNode('  '));}
      fallback.append(line);
    }
    content.push(fallback);
  }
  const extra=element('details','overflow-drawer');
  extra.append(element('summary','','More values'),element('div','overflow-values'));
  extra.hidden=true;
  plane.replaceChildren(...shapes,...content,rest,legend,extra);
  wipe();
}
function marks() {
  $('marks').replaceChildren();
  if (!showMarks || bare || Date.now()>markUntil) return;
  for (const id of markIds) {
    const b=boxes.find(b=>b.record && b.row===id);
    if (!b) continue;
    $('marks').append(position(element('span','mark','Codex'),Math.max(4,Math.min(innerWidth-50,b.x+b.w*.62)),
      Math.max(3,Math.min(innerHeight-29,b.y+b.h*.18))));
  }
}
function menu() {
  $('showCalls').setAttribute('aria-checked',showCalls);
  $('showMarks').setAttribute('aria-checked',showMarks);
  const list=$('hiddenList');list.replaceChildren();
  if (!s.hidden) return;
  const entries=Object.entries(s.hidden).flatMap(([kind,names])=>names.map(name=>({kind,name})));
  if (entries.length) list.append(element('hr'),element('small','','Hidden from your AI'));
  for (const {kind,name} of entries) {
    const b=element('button','',name);b.append(icon());b.ariaLabel='Show '+name;b.onclick=()=>visibility(kind,name,false);list.append(b);
  }
}
function history() {
  const target=$('history'), expanded=new Set([...target.querySelectorAll('details[open]')].map(el=>el.dataset.id));
  target.replaceChildren();
  if (!s.calls?.length) {target.append(element('p','','Your tool calls will appear here.'));return;}
  for (const call of s.calls) {
    const d=element('details'), title=element('summary');
    d.dataset.id=String(call.id);d.open=expanded.has(d.dataset.id);
    title.append(element('span','',call.who),element('code','',call.tool),
      element('span','',call.ok?JSON.stringify(call.input):call.result),
      element('time','',new Date(call.time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})));
    const detail='Input\n'+JSON.stringify(call.input,null,2)+'\n\nResult\n'+JSON.stringify(call.result,null,2);
    d.append(title,element('pre','',detail+(call.hiddenFields?.length?'\n\nHidden: '+call.hiddenFields.join(', '):'')));
    target.append(d);
  }
}
function toggleMenu(open) { $('menu').hidden=!open;$('eye').setAttribute('aria-expanded',open);if(open) menu(); }
function toggleSheet(open) { $('sheet').hidden=!open;$('calls').setAttribute('aria-expanded',open);if(open){toggleMenu(false);history();$('close').focus();} }
function mode(on) {
  xray=on;$('physical').setAttribute('aria-pressed',!on);$('xray').setAttribute('aria-pressed',on);
  $('plane').hidden=$('line').hidden=bare || !on;
  if (bare || !on) tell('split',{cut:null});
  toggleMenu(false);project();
}
function just(on) {
  bare=on;$('dock').hidden=on;$('handle').hidden=!on;toggleSheet(false);mode(xray);marks();
  if (on) $('status').hidden=true;
  (on?$('handle'):$('physical')).focus();
}
$('physical').onclick=()=>mode(false);$('xray').onclick=()=>mode(true);
$('eye').onclick=()=>toggleMenu($('menu').hidden);$('calls').onclick=()=>toggleSheet(true);
$('close').onclick=()=>{toggleSheet(false);$('calls').focus();};
$('just').onclick=()=>just(true);$('handle').onclick=()=>just(false);
$('showCalls').onclick=()=>{showCalls=!showCalls;$('calls').hidden=!showCalls;menu();};
$('showMarks').onclick=()=>{showMarks=!showMarks;marks();menu();};
document.addEventListener('keydown',e=>{
  if (e.key.toLowerCase()==='h' && !e.altKey && !e.ctrlKey && !e.metaKey) {e.preventDefault();just(!bare);}
  if (e.key==='Escape') {if (!$('sheet').hidden) $('close').click();else {toggleMenu(false);$('eye').focus();}}
});
function slider(el,axis,apply,min,max) {
  const move=e=>apply(Math.max(min,Math.min(max,axis==='x'?e.clientX/innerWidth*100:(1-e.clientY/innerHeight)*100)));
  el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);move(e);};
  el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId)) move(e);};
  el.onkeydown=e=>{
    const v=Number(el.getAttribute('aria-valuenow'));
    const vals={ArrowRight:v+4,ArrowLeft:v-4,ArrowUp:v+4,ArrowDown:v-4,Home:min,End:max};
    if(Object.hasOwn(vals,e.key)){e.preventDefault();apply(Math.min(max,Math.max(min,vals[e.key])));}
  };
}
slider($('line'),'x',v=>{cut=v;wipe();},0,100);
slider($('resize'),'y',v=>{$('sheet').style.height=v+'%';$('resize').setAttribute('aria-valuenow',Math.round(v));},24,90);
addEventListener('message',async e=>{
  if (e.source!==frame.contentWindow || e.origin!=='null' || e.data?.sandbox!==1) return;
  const msg=e.data;
  if (msg.type==='design' && s.instance) write('measure',{notes:msg.notes}).catch(()=>{});
  if (msg.type==='ready') {mounted=true;tell('data',{data:s.data});tell('measure');}
  if (msg.type==='hideChrome') just(!bare);
  if (msg.type==='geometry' && Array.isArray(msg.boxes)) {boxes=msg.boxes;project();marks();}
  if (msg.type==='call') {
    const instance=s.instance;
    try {
      const result=await write('call',{name:msg.name,args:msg.args});
      if (instance===s.instance) tell('answer',{id:msg.id,result});await refresh();
    } catch(e) { if (instance===s.instance) tell('answer',{id:msg.id,error:e.message});note(e.message); }
  }
});
async function refresh() {
  if (refreshing) {refreshAgain=true;return;}
  refreshing=true;
  try {
    const r=await fetch('/state');if (!r.ok) throw Error();
    const next=await r.json(), changed=next.instance!==s.instance || next.view!==s.view;
    // A replacement daemon issues a new browser token. Reload the shell, once.
    if (s.epoch && next.epoch!==s.epoch) {location.reload();return;}
    s=next;
    if (changed) {
      mounted=false;boxes=[];lastData='';lastMark=next.total;markIds=[];
      frame.hidden=!s.instance;
      if (s.instance) frame.src='/frame/'+s.instance;
      $('empty').hidden=!!s.instance;
      document.title=s.title || 'Sandbox';
    }
    if (s.warning) {
      document.title=s.warning;
      $('empty').textContent=s.warning;
      $('empty').hidden=false;
    } else {$('empty').hidden=!!s.instance;document.title=s.title || 'Sandbox';}
    const data=JSON.stringify(s.data);
    if (data!==lastData && mounted) tell('data',{data:s.data});
    lastData=data;
    $('count').textContent=String(s.total);
    const call=s.calls[0];
    if (call && call.id>lastMark) {
      lastMark=call.id;
      if (call.who==='Codex' && call.ok && Date.now()-call.time<2300) {
        markIds=call.seen;markUntil=call.time+2300;
        clearTimeout(markTimer);markTimer=setTimeout(marks,Math.max(0,markUntil-Date.now()+10));
      }
    }
    if (!$('sheet').hidden) history();
    menu();project();marks();
  } catch {note('Reconnecting to Sandbox…');}
  finally {refreshing=false;if (refreshAgain){refreshAgain=false;refresh();}}
}
const events=new EventSource('/events');
events.onmessage=refresh; events.onerror=()=>note('Reconnecting to Sandbox…');
events.onopen=()=>note('');
addEventListener('resize',()=>{tell('measure');project();});
refresh();
