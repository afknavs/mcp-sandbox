(() => {
  'use strict';
  // The view communicates through postMessage. Disable peer connections too,
  // which browsers do not consistently cover with connect-src.
  for (const name of ['RTCPeerConnection','webkitRTCPeerConnection','WebTransport']) {
    Object.defineProperty(window,name,{value:undefined,configurable:false,writable:false});
  }
  const pending = new Map(), listeners = new Set();
  let data = window.__sandboxData || {}, next = 0, frame = 0, last = '', lastNotes=null, split=null;
  delete window.__sandboxData;
  const tell = (type, fields={}) => parent.postMessage({sandbox:1,type,...fields},'*');
  const rect = node => {
    const {x,y,width:w,height:h}=node.getBoundingClientRect();
    return {x,y,w,h};
  };
  function protectLabels() {
    if (!window.CSS?.highlights || !window.Highlight || !document.body) return;
    CSS.highlights.delete('sandbox-split');
    if (split===null) return;
    const line=innerWidth*split/100, ranges=[];
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    for (let text; (text=walker.nextNode());) {
      if (!text.textContent.trim() || text.parentElement?.closest('script,style')) continue;
      const range=new Range();range.selectNodeContents(text);
      const r=range.getBoundingClientRect();
      if (r.left<line && r.right>line) ranges.push(range);
    }
    if (ranges.length) CSS.highlights.set('sandbox-split',new Highlight(...ranges));
  }
  function checkLayout() {
    // A student has deliberately opened the entry slip. Audit the resting view.
    if (!document.body || document.querySelector('dialog[open]')) return;
    const notes=new Set(), labels=new Set(),siblings=new Map();
    const rows=[...document.querySelectorAll('[data-row]')].slice(0,200)
      .map(e=>e.getBoundingClientRect()).filter(r=>r.width && r.height && r.bottom>0 && r.top<innerHeight);
    if(rows.length>=3){
      const xs=rows.map(r=>r.x+r.width/2);
      if(Math.max(...xs)-Math.min(...xs)<innerWidth*.09){
        const graphics=[...document.querySelectorAll('svg,[data-shape]')].slice(0,160)
          .filter(e=>!e.closest('[data-row]')).map(e=>e.getBoundingClientRect());
        if(graphics.some(g=>g.width>innerWidth*.13 && g.height>100 && g.top<innerHeight && g.bottom>0 &&
            rows.every(r=>r.right<=g.left || r.left>=g.right || r.bottom<=g.top || r.top>=g.bottom)))
          notes.add('object');
      }
    }
    if (document.documentElement.scrollWidth>innerWidth+1) notes.add('overflow');
    for (const node of Array.from(document.body.querySelectorAll('*')).slice(0,1800)) {
      if (node.closest('svg,script,style,template,[hidden],dialog:not([open])')) continue;
      const b=node.getBoundingClientRect();
      if (!b.width || !b.height || b.bottom<=0 || b.top>=innerHeight) continue;
      const css=getComputedStyle(node);
      if (css.visibility!=='visible' || css.opacity==='0') continue;
      if (node.matches('form,input:not([type=hidden]),select')) notes.add('form');
      if ([...node.childNodes].some(n=>n.nodeType===3 && n.textContent.trim())) {
        if (parseFloat(css.fontSize)<13) notes.add('small');
        const text=[...node.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' ');
        if (/\b(?:sample data|imagined locations|effortlessly|everything)\b/i.test(text)) notes.add('copy');
        if (/\b\d{4}-\d{2}-\d{2}\b/.test(text)) notes.add('date');
        if (parseFloat(css.fontSize)<=16 && css.textTransform==='uppercase' && parseFloat(css.letterSpacing)>1) notes.add('eyebrow');
      }
      if (node.matches('button,[role=button]')) {
        const text=node.textContent.trim();
        if (text && labels.has(text)) notes.add('buttons');
        if (text) labels.add(text);
      }
      if (node.matches('[data-tool],input,button') && b.bottom>innerHeight-65 && b.top<innerHeight-14 &&
          b.right>innerWidth/2-116 && b.left<innerWidth/2+116 &&
          document.documentElement.scrollHeight-innerHeight-scrollY<b.bottom-(innerHeight-72)) notes.add('dock');
      if (node.matches('div,article,li,section') && css.borderRadius!=='50%' &&
          (parseFloat(css.borderTopWidth)>0 || css.boxShadow!=='none') && !node.hasAttribute('data-shape')) {
        const group=siblings.get(node.parentElement) || new Map();
        const key=node.tagName+':'+node.className;
        group.set(key,(group.get(key)||0)+1);siblings.set(node.parentElement,group);
        if (group.get(key)>=3) notes.add('boxes');
      }
    }
    const signature=JSON.stringify([...notes].sort());
    if (signature!==lastNotes) {lastNotes=signature;tell('design',{notes:[...notes]});}
  }
  function measure() {
    frame=0;
    const boxes=[];
    const bound='[data-row],[data-field],[data-tool],[data-shape]';
    for (const node of document.querySelectorAll(bound+',svg')) {
      const autoShape=!node.matches(bound);
      if (autoShape && (node.parentElement.closest('[data-shape],[data-row]') || !node.viewBox.baseVal.width)) continue;
      const b=rect(node);
      if (!b.w || !b.h || b.y+b.h<0 || b.y>innerHeight) continue;
      const style=getComputedStyle(node);
      if (style.visibility==='hidden' || style.display==='none') continue;
      const row=node.closest('[data-row]')?.dataset.row;
      const item={...b,row,record:node.hasAttribute('data-row'),field:node.dataset.field,tool:node.dataset.tool,
        shape:autoShape || node.hasAttribute('data-shape'),radius:style.borderRadius,clip:style.clipPath,
        outline:style.backgroundColor==='rgba(0, 0, 0, 0)' || b.w*b.h>innerWidth*innerHeight*.45};
      if (item.field && node.childNodes.length && node.textContent.trim()) {
        const range=document.createRange();range.selectNodeContents(node);
        const text=range.getBoundingClientRect();
        if (text.width && text.height) item.text={x:text.x,y:text.y,w:text.width,h:text.height};
      }
      // Send only drawing geometry from inline SVG, never markup or links.
      const drawing=(item.record || item.shape) && (node.matches('svg') ? node : node.querySelector('svg'));
      if (drawing && drawing.viewBox.baseVal.width) {
        const primitives=[];
        for (const part of drawing.querySelectorAll('path,rect,circle,ellipse,polygon,polyline,line')) {
          if (part.closest('defs,clipPath,mask,symbol')) continue;
          const m=part.getScreenCTM();
          if (!m) continue;
          const attrs={};
          for (const k of ['d','points','x','y','x1','y1','x2','y2','width','height','rx','ry','cx','cy','r'])
            if (part.hasAttribute(k)) attrs[k]=part.getAttribute(k);
          const css=getComputedStyle(part);
          primitives.push({tag:part.localName,attrs,m:[m.a,m.b,m.c,m.d,m.e-b.x,m.f-b.y],
            fill:css.fill!=='none',stroke:css.stroke!=='none',sw:parseFloat(css.strokeWidth)||1});
          if (primitives.length===100) break;
        }
        if (primitives.length) item.drawing=primitives;
      }
      boxes.push(item);
      if (boxes.length===500) break;
    }
    const json=JSON.stringify(boxes);
    if (json!==last) { last=json; tell('geometry',{boxes}); }
    protectLabels();checkLayout();
  }
  function schedule() { if (!frame) frame=requestAnimationFrame(measure); }
  window.app=Object.freeze({
    get data(){return data;},
    call(name,args={}) {
      const id=++next;
      return new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>{pending.delete(id);reject(Error('The window disconnected. Try again.'));},15000);
        pending.set(id,{resolve,reject,timer}); tell('call',{id,name,args});
      });
    },
    onChange(fn) {
      listeners.add(fn); fn(data);
      return ()=>listeners.delete(fn);
    }
  });
  addEventListener('message',e=>{
    if (e.source!==parent || e.data?.sandbox!==1) return;
    const msg=e.data;
    if (msg.type==='data') {
      data=msg.data;
      for (const fn of listeners) fn(data);
      schedule();
    } else if (msg.type==='answer') {
      const p=pending.get(msg.id);
      if (p) { pending.delete(msg.id);clearTimeout(p.timer);msg.error?p.reject(Error(msg.error)):p.resolve(msg.result); }
    } else if (msg.type==='measure') { last='';schedule(); }
    else if (msg.type==='split') { split=msg.cut;protectLabels(); }
  });
  addEventListener('keydown',e=>{
    if (e.key.toLowerCase()==='h' && !e.ctrlKey && !e.metaKey && !e.altKey &&
      !e.target.closest?.('input,textarea,select,[contenteditable=true]')) { e.preventDefault();tell('hideChrome'); }
  });
  document.addEventListener('click',e=>{
    if (e.target.closest?.('a[href]')) e.preventDefault();
  },true);
  // A script-only sandbox blocks native form submissions before onsubmit fires.
  // Let the app handle a valid click locally without granting navigation or forms.
  document.addEventListener('click', e => {
    const button = e.target.closest?.('button,input');
    if (e.defaultPrevented || !button?.form || button.type !== 'submit') return;
    e.preventDefault();
    const form = button.form;
    if (button.formNoValidate || form.noValidate || form.reportValidity()) {
      form.dispatchEvent(new SubmitEvent('submit', {bubbles:true,cancelable:true,submitter:button}));
    }
  });
  document.addEventListener('submit',e=>e.preventDefault(),true);
  addEventListener('DOMContentLoaded',()=>{
    const style=document.createElement('style');
    style.textContent='::highlight(sandbox-split){color:transparent}';
    document.head.append(style);
    new ResizeObserver(schedule).observe(document.documentElement);
    new MutationObserver(schedule).observe(document.documentElement,{subtree:true,childList:true,attributes:true,characterData:true});
    addEventListener('scroll',schedule,true);addEventListener('resize',schedule);
    tell('ready');schedule();
  });
})();
