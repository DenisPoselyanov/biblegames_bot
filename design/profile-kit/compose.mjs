// Shared by the Node exporter and the portable browser catalog. No network or DOM.
export function createComposer({ choices, colors, lanterns, trees }, files) {
  const svg = (size, title, body) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size}" role="img"><title>${title}</title>${body}</svg>`;
  const repeat = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('');
  const icon = (x,y,r) => `<path transform="translate(${x} ${y}) scale(${r})" d="M0-1Q.15-.14.86 0Q.15.14 0 1Q-.15.14-.86 0Q-.15-.14 0-1Z"/>`;
  function frame(id) {
    if (!Object.hasOwn(choices.frame,id)) throw Error('Unknown frame');
    const [color,type] = id.split('-');
    const [,light,mid,dark] = colors[color];
    let trim = '';
    if (type==='rays') trim=repeat(16,i =>
      `<g transform="rotate(${i*22.5} 100 100)">${icon(100,10,i%4?5:10)}</g>`);
    if (type==='laurel') trim=[1,-1].map(scale =>
      `<g transform="translate(100 100) scale(${scale} 1)">`+repeat(11,i =>
        `<g transform="rotate(${i*10+16}) translate(0 90)"><path d="M6 0Q-4-12-12-8Q-9 0 6 0M6 0Q-4 12-12 8Q-9 0 6 0" fill="${i%2?light:mid}"/></g>`)+'</g>').join('');
    if (type==='crown') trim=`<path fill="url(#rim)" stroke="${dark}" d="M78 3 92 11 100 1 108 11 122 3 116 22H84Z"/>
      <path d="M100 8 105 14 100 20 95 14Z" fill="${dark}"/>${icon(100,190,10)}
      <circle cx="100" cy="100" r="81" fill="none" stroke="${light}" stroke-width="2" stroke-dasharray="2 7"/>`;
    return svg('200 200', choices.frame[id],`<defs><linearGradient id="rim" x2=".3" y2="1">
      <stop stop-color="${light}"/><stop offset=".4" stop-color="${mid}"/><stop offset=".75" stop-color="${dark}"/><stop offset="1" stop-color="${light}"/></linearGradient></defs>
      <circle cx="100" cy="100" r="90" fill="none" stroke="#17152a" stroke-width="13"/>
      <circle cx="100" cy="100" r="90" fill="none" stroke="url(#rim)" stroke-width="8"/>
      <circle cx="100" cy="100" r="84" fill="none" stroke="${light}" stroke-width="1.5"/>
      <g fill="${light}">${trim}</g>`);
  }

  function badge(id) {
    if (!Object.hasOwn(choices.badge,id)) throw Error('Unknown medal');

    const palette=Object.values(colors)[Object.keys(choices.badge).indexOf(id)%5];
    return svg('200 200', choices.badge[id],`<defs>
      <radialGradient id="enamel" cx=".45" cy=".3" r=".72"><stop stop-color="${palette[2]}"/><stop offset="1" stop-color="#11132c"/></radialGradient>
      <linearGradient id="gold" x2=".3" y2="1"><stop stop-color="#ffe6a7"/><stop offset=".55" stop-color="#b36927"/><stop offset="1" stop-color="#ffe6a7"/></linearGradient></defs>
      <circle cx="100" cy="100" r="91" fill="url(#enamel)" stroke="url(#gold)" stroke-width="9"/>
      <circle cx="100" cy="100" r="82" fill="none" stroke="#ffda82" stroke-width="2" stroke-dasharray="2 4"/>
      <g fill="#ffe9bb">${icon(100,12,12)}${icon(100,188,12)}${icon(12,100,12)}${icon(188,100,12)}</g>
      <g transform="translate(100 100) scale(1.52)">${files.objects[id]}</g>`);
  }

  function compose(recipe) {
    for(const [key,allowed] of Object.entries(choices)){
      if(typeof recipe[key]!=='string'||!Object.hasOwn(allowed,recipe[key])) throw Error('Unknown '+key);
    }
    if(Object.keys(recipe).some(k=>!Object.hasOwn(choices,k))) throw Error('Unexpected layer');
    const {background,traveler,gear,decor} = recipe;
    const hand=lanterns.includes(gear);
    const equipment= gear==='none' ? '' : hand ?
      `<g transform="translate(341 298)"><circle r="42" fill="url(#glow)"/><g transform="scale(.5)">${files.objects[gear]}</g></g>` :
      `<g transform="${gear==='backpack'?'translate(273 250) scale(.86)':gear==='satchel'?'translate(299 261) scale(.74)':'translate(376 346) scale(.74)'}">${files.objects[gear]}</g>`;
    const scenery=decor==='none'?'':`<g transform="${trees.includes(decor)?'translate(694 313) scale(2.3)':'translate(574 398) scale(.87)'}">${files.objects[decor]}</g>`;
    const cover=svg('800 450',choices.background[background],
      files.background[background]+scenery+files.traveler[traveler]+equipment);
    const rim=frame(recipe.frame);
    const avatar=svg('200 200',choices.traveler[traveler],`<g transform="scale(1.5625)">${files.portrait[traveler]}</g>
      ${rim.slice(rim.indexOf('<defs>'),-6)}`);
    return { cover, avatar, frame:rim, badge:badge(recipe.badge) };
  }
  function thumbnail(group,id){
    if(group==='frame'||group==='badge')return group==='frame'?frame(id):badge(id);
    if(group==='background')return svg('800 450',choices[group][id],files.background[id]);
    if(group==='traveler')return svg('128 128',choices[group][id],files.portrait[id]);
    return svg('100 100',choices[group][id],'<g transform="translate(50 50)">'+files.objects[id]+'</g>');
  }
  return { frame, badge, compose, thumbnail };
}
