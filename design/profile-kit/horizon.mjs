// Serialized into the standalone studio. All coordinates use the same 800 × 450 canvas.
export function horizon({background,sky,air,event}){
  const palettes={
    sunrise:'403278 d67490 ffd88b bb6375 643965 241943',
    lagoon:'123966 4da8b2 ffe5ae 538da1 225372 0d2641',
    dusk:'28215e 995097 ffad77 a85379 593667 20183e',
    night:'090f36 253a84 93b9ec 4664a2 223872 0c1232',
    violet:'191344 6142ab f6acdc 8654af 49337d 160f38',
    polar:'0c143e 165281 84e8dd 337093 1e3969 0b1536',
  };
  const [top,mid,light,far,near,dark]=palettes[sky].split(' ').map(c=>'#'+c);
  const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
  const grad=(id,...colors)=>`<linearGradient id="${id}" x2="0" y2="1">${colors.map((c,i)=>`<stop stop-color="${c}" offset="${i/(colors.length-1)}"/>`).join('')}</linearGradient>`;
  const path=(d,c,a=1)=>`<path d="${d}" fill="${c}" opacity="${a}"/>`;
  const shine=(x,y,w,h)=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="url(#shine)"/>`;
  const wings=[1,-1].map(k=>`<g transform="scale(${k} 1)">
    ${path('M1 4Q10-21 32-26Q51-31 69-56Q69-30 39-15Q52-18 61-27Q57-9 30-4L48-7Q38 6 16 5L31 8Q19 15 4 9Z','url(#silk)')}
    ${path('M6 1Q15-20 41-25Q23-17 17-7L38-14L13 1Z','#fff8cf')}
    </g>`).join('');
  function angel(x,y,s,angle){
    return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${s})">
    ${shine(0,0,94,88)}${wings}
    <circle cy="-13" r="12" stroke="#ffe39b" stroke-width="1.7" fill="none"/>
    <circle cy="-12" r="6.5" fill="#fffce5"/>
    ${path('M-6-4Q0-7 6-4L24 17L9 10Q10 28 23 50Q9 45 2 54L-3 45L-20 52Q-8 27-9 10L-24 17Z','url(#silk)')}
    ${path('M0 4L-3 37L-13 46Q-5 25 0 4M4 13L8 41L15 44Z','#f3b964',.64)}</g>`;
  }
  const open=event==='open';
  const clouds=`M0 0Q56-12 91-32Q128-46 157-31Q193-80 247-57Q290-48 318-21Q349-25 394 0Z`;
  const mist=(x,y,k,a)=>`<g transform="translate(${x} ${y}) scale(${k} ${Math.abs(k)*.6})">${path(clouds,light,a)}</g>`;
  let art=`<defs>${grad('heaven',top,mid,light)}${grad('water',light,mid,near,dark)}${grad('silk','#fffef4','#fffce0','#ffcf73')}
  <radialGradient id="shine"><stop stop-color="#fffbd3"/><stop offset=".4" stop-color="#ffdf89" stop-opacity=".5"/><stop offset="1" stop-color="#ffd075" stop-opacity="0"/></radialGradient>
  <linearGradient id="curtain" x2=".18" y2="1"><stop stop-color="#53e8f9" stop-opacity="0"/><stop offset=".76" stop-color="#64ffe0" stop-opacity=".73"/><stop offset="1" stop-color="#ae85ff" stop-opacity="0"/></linearGradient>
  </defs>`;
  art+=path('M0 0H800V310H0Z','url(#heaven)');
  if(air==='aurora')art+=path('M-5-20H810Q534 208 328 118T-5 173Z','url(#curtain)')+path('M160-20H810V68Q650 46 565 128T160-20Z','url(#curtain)');
  if(air==='stars'||air==='aurora')art+=repeat(64,i=>`<g transform="translate(${(311*i+13)%800} ${(79*i+i*i*13+17)%192}) scale(${i%9?1.5:4})">${path('M0-1Q.08-.08.8 0Q.08.08 0 1Q-.08.08-.8 0Q-.08-.08 0-1','#fff8db')}</g>`);
  if(air==='clouds')art+=mist(-50,110,1,.22)+mist(865,149,-1.3,.27)+mist(190,183,.6,.18);
  if(open){
    art+=repeat(11,i=>path(`M${360+i*8} 48l${-435+82*i} 260h${i%2?17:48}L${371+i*8} 48Z`,'#fff2af',i%2?.14:.28));
    art+=shine(400,59,345,179)+shine(400,50,220,69);
    for(const k of [1,-1])art+=`<g transform="translate(400 0) scale(${k} 1)">
      ${path('M0 0H400V112Q365 66 309 87Q277 39 213 59Q165 19 113 47Q70 17 0 19Z',top,.64)}
      ${path('M31 41Q111 9 169 34Q236 0 286 35Q339 20 400 53V0H0V30Z',mid,.75)}
      ${path('M0 55Q91 55 133 32Q204 45 261 18Q205 56 135 39Q81 66 0 58Z','#fff6bb')}</g>`;
    art+=shine(400,49,188,43)+shine(400,47,112,17);
  }else art+=shine(400,218,174,153)+'<circle cx="400" cy="218" r="39" fill="#fff6cc"/>';
  if(event!=='quiet')art+=angel(400,open?139:111,open?.85:.94,0);
  if(event==='choir'||open)art+=angel(253,open?114:144,.56,-13)+angel(547,open?114:144,.56,13);
  art+=mist(-64,204,1.1,.24)+mist(850,214,-1.07,.3);
  const mountain=background==='lake'||background==='peaks';
  art+=mountain?path('M0 178L60 202L150 144L206 198L237 185L337 248L389 248L443 254L562 172L593 184L658 130L743 192L800 153V303H0Z',far)
    +path('M150 144L105 208L143 180L156 189L166 177L206 198ZM658 130L593 184L645 164L657 174L667 160L709 167Z',light,.76):
    path('M0 188Q120 162 240 223T512 232Q683 149 800 192V307H0Z',far);
  art+=path('M0 180Q96 187 205 238T455 278Q600 249 686 211T800 197V311H0Z',near,.66);
  if(background==='lake'||background==='coast'){
    art+=path('M0 275H800V450H0Z','url(#water)')+shine(400,292,75,58);
    art+=path('M0 227Q150 235 265 284L351 296H0ZM800 204Q729 229 694 255L493 288H800Z',near);
    art+=path('M0 305Q140 329 351 326L0 334ZM800 294L519 315L800 310Z',light,.33);
  }else{
    art+=path('M0 262Q172 243 352 286T800 249V450H0Z',far)+path('M0 266Q250 355 505 291T800 275V450H0Z',near);
    art+=path('M0 266Q215 329 372 305Q225 346 0 287ZM800 275Q696 249 501 307Q697 230 800 261Z',light,.55);
    if(background==='river')art+=path('M386 279Q559 282 396 308T507 338Q616 359 386 407L247 381Q582 348 430 343Q174 333 381 302Q505 284 386 279Z','url(#water)');
  }
  const pine=(x,y,h)=>`<g transform="translate(${x} ${y}) scale(${h})">${path('M-3 10V-17L-29-12L-13-37L-24-32L-10-59L-17-54L0-108L17-54L10-59L24-32L13-37L29-12L3-17V10Z',dark)}</g>`;
  art+=path('M0 300Q91 342 193 348C298 354 358 410 429 403Q555 386 620 377T800 299V450H0Z',dark);
  if(['forest','lake','peaks'].includes(background))art+=repeat(20,i=>pine(i<10?i*23:800-(i-10)*20,343+i%10*6,(1.54-i%10*.12)*(i%3?.75:1)));
  return art;
}
