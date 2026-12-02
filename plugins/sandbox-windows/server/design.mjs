// Static hints for the first paint. They never execute the student's page.
export const advice = {
  form:'Put entry fields inside a closed slip opened by one small +.',
  boxes:'Replace the repeated bordered boxes with parts of the physical object.',
  buttons:'Make each named object the action instead of repeating a button label.',
  eyebrow:'Remove the small spaced uppercase heading.',
  gradient:'Use flat material colours and drawn edges.',
  emoji:'Draw the object or use its name instead of emoji.',
  dash:'Replace the em dash with ordinary punctuation.',
  date:'Display dates as Fri, tomorrow or late.',
  type:'Keep one typeface or one deliberate pairing.',
  copy:'Remove promotional, sample-data and catch-all copy.',
  caption:'Remove the subtitle or instruction strip. Let the object and its names explain it.',
  tags:'Bind row IDs, field names and tool names with data-row, data-field and data-tool.',
  width:'Let the object shrink at 390 px.',
  object:'The drawing sits apart from the entries. Put the actions on the physical object.',
  overflow:'The page scrolls sideways here. Wrap or resize the object.',
  small:'Enlarge visible text to at least 13 px.',
  dock:'Move the last action clear of the bottom dock.'
};
export function lookAgain(html,collections) {
  const notes=new Set();
  const css=[...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(m=>m[1]).join('\n');
  const rules=[...css.matchAll(/([^{}]+)\{([^{}]+)\}/g)];
  const hiddenSelectors=rules.filter(([,s,v])=>/display\s*:\s*none|visibility\s*:\s*hidden/i.test(v)).map(m=>m[1].trim());
  const visible=html.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
    .replace(/<dialog\b(?![^>]*\bopen\b)[^>]*>[\s\S]*?<\/dialog>/gi,'');
  const stack=[];
  const labels=new Map();
  for(const match of visible.matchAll(/<(\/?)([\w-]+)\b([^>]*)>/g)) {
    const [,close,tag,attrs]=match;
    if(close) {const i=stack.map(el=>el.tag).lastIndexOf(tag);if(i>=0)stack.length=i;continue;}
    const cls=(attrs.match(/\bclass=["']([^"']+)/i)?.[1] || '').split(/\s+/);
    const id=attrs.match(/\bid=["']([^"']+)/i)?.[1];
    const hidden=stack.at(-1)?.hidden || /(?:^|\s)hidden(?:\s|=|$)|display\s*:\s*none|type=["']hidden/i.test(attrs) ||
      hiddenSelectors.some(s=>s.split(',').some(k=>cls.some(c=>'.'+c===k.trim()) || '#'+id===k.trim()));
    const parent=stack.at(-1);
    if(!hidden && parent) for(const c of cls.filter(Boolean)) {
      const n=(parent.counts.get(c)||0)+1;parent.counts.set(c,n);
      if(n===3 && rules.some(([,selector,body])=>selector.split(/[^\w-]+/).includes(c) && /(?:^|;)\s*(?:box-shadow|border)\s*:\s*(?!none|0(?:;|\s))/i.test(body))) notes.add('boxes');
    }
    if(!hidden && ['form','input','select'].includes(tag)) notes.add('form');
    if(!hidden && tag==='button') {
      const label=visible.slice(match.index+match[0].length).match(/^\s*([^<>]{1,45})\s*<\/button>/i)?.[1]?.trim();
      if(label && labels.has(label)) notes.add('buttons');else if(label)labels.set(label,true);
    }
    if(!/^(?:input|meta|link|img|hr|br|path|circle|rect|line|area|source|wbr)$/i.test(tag) && !attrs.endsWith('/'))stack.push({tag,hidden,counts:new Map()});
  }
  // Generated apps often render every row with one template inside map().
  // Trace the bound element's own class, not a nested paper tag or dialog.
  if (Object.values(collections).some(rows=>rows.length>=3) && /grid-template-columns/.test(css)) {
    const templates=[...html.matchAll(/<([a-z]+)\b([^<>]{0,450}\bdata-row=[^<>]{0,250})>/gi)];
    for(const [,tag,attrs] of templates) {
      const cls=attrs.match(/class=["']([\w-]+)/i)?.[1];
      if (cls && rules.some(([,selector,body])=>selector.trim()==='.'+cls &&
          /(?:^|;)\s*(?:box-shadow\s*:\s*[^;]*\dpx|border\s*:\s*[1-9])/i.test(body))) notes.add('boxes');
    }
  }
  if (/<header\b[^>]*>[\s\S]*?<p\b[^>]*>[^<>]+<\/p>[\s\S]*?<\/header>/i.test(visible) ||
      /(?:tap|click) (?:a |an |the )?[^<>]{0,22} to (?:reserve|book|edit|change)/i.test(visible)) notes.add('caption');
  if(rules.some(([,s,v])=>/text-transform\s*:\s*uppercase/i.test(v) && /letter-spacing\s*:/i.test(v))) notes.add('eyebrow');
  if(/(?:linear|radial|conic)-gradient\s*\(/i.test(css)) notes.add('gradient');
  const text=visible.replace(/<[^>]*>/g,' ')+' '+JSON.stringify(collections);
  if(/\p{Extended_Pictographic}/u.test(text)) notes.add('emoji');
  if(text.includes('—')) notes.add('dash');
  if(/\b\d{4}-\d{2}-\d{2}\b/.test(text) && !/Intl.DateTimeFormat|toLocaleDateString/.test(html)) notes.add('date');
  if(/\b(sample data|imagined locations|everything|effortlessly)\b/i.test(text)) notes.add('copy');
  const fonts=new Set([...css.matchAll(/font-family\s*:\s*([^;}]+)/gi)].map(m=>m[1].split(',')[0].trim().toLowerCase()));
  for(const [,font] of css.matchAll(/(?:^|[;{])\s*font\s*:\s*([^;}]+)/gi)) {
    const head=font.match(/(?:clamp\([^)]*\)|[\d.]+(?:px|rem|em|pt|%))(?:\/[\w.%]+)?\s+([^,]+)/i)?.[1];
    if(head)fonts.add(head.trim().toLowerCase());
  }
  if(fonts.size>2) notes.add('type');
  if(['row','field','tool'].some(k=>!html.includes('data-'+k) && !html.includes('dataset.'+k))) notes.add('tags');
  if(rules.some(([,s,v])=>/(?:^|;)\s*(?:min-)?width\s*:\s*(\d+(?:\.\d+)?)px/i.test(v) &&
    Number(v.match(/(?:^|;)\s*(?:min-)?width\s*:\s*(\d+(?:\.\d+)?)px/i)[1])>390 && !/max-width\s*:\s*(?:100%|100vw)/i.test(v))) notes.add('width');
  return [...notes].map(key=>advice[key]);
}
