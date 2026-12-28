// Horizon geometry for the portable SVG renderer. Keep the upper centre clear for sky events.
export function place(id,{path:p,repeat:n,light,far,near,dark,mid,glow}){
  const group=(x,y,s,body)=>`<g transform="translate(${x} ${y}) scale(${s})">${body}</g>`;
  const ground=(d,c)=>p(d+'V450H0Z',c);
  const hills=ground('M0 218 Q120 161 304 247 T800 194',far);
  const dunes=ground('M0 268Q135 216 315 266T800 231',near);
  const sand=ground('M0 307 Q159 239 419 321 T800 274',light);
  const shore=ground('M0 270H800','url(#water)')+glow;
  const rock=ground('M0 342L84 360L145 356L260 413L436 438L585 399L679 344L800 329',dark);
  const palm=group(0,0,1,p('M-12 3Q-20-109 25-175Q-10-65 8 4Z',dark)+
    n(7,i=>`<g transform="translate(21 -168) rotate(${i*31-189})">${p('M0 0Q37-63 99-8L65-17L73-8L44-18L51-11Q17-14 0 0',dark)}</g>`));
  const cedar=p('M-6 3L-4-46Q-52-29-86-45Q-72-67-36-66L-60-76Q-47-95-16-94L-41-102Q-31-117 8-131L46-105L18-96Q50-95 65-73L31-69Q71-64 81-44Q44-35 5-46L7 3Z',dark);
  const town=ground('M0 287H800',near)+n(23,i=>{
    const x=i*36, y=279-Math.round(58*Math.sin(i/7)**2)-i*17%30;
    return group(x,y,1,p('M0 0H40V118H0Z',near)+p('M0 0H15V118H0Z',far)+
      p('M-2 1H42V6H-2Z',light,.8)+(i%3?'':p('M0 0Q18-42 40 0Z',light))+
      n(3,j=>p(`M${6+j*12} 13h4v8h-4Z`,light)));
  });
  const column=p('M0 0H76V21H67L64 260H76V280H0V260H9L6 21H0Z',dark)+p('M59 23H67L64 260H59Z',near);
  switch(id){
    case 'forest':return hills+dunes+ground('M0 286L400 345L800 282',dark)+
      [0,1].map(i=>n(11,j=>group(i?800-j*34:j*34,307+j*4,1.7-j*.135,
        p('M-6 0V-110L-40-171L-7-131L-2-221L6-108L39-149L6-84L8 0Z',dark)+
        p('M-80-133Q-116-181-67-194Q-71-246 0-228Q44-246 51-204Q101-201 77-151Q66-119 21-133Q-53-98-80-133Z',j%2?near:dark)))).join('')+
      p('M391 321Q503 346 424 369T546 450H219Q418 397 392 384T391 321',far);
    case 'peaks':return ground('M0 82L108 155L173 129L348 291L536 224L652 99L800 172',far)+
      p('M0 82L108 155L173 129L225 178L164 153L142 194L106 169L81 196ZM652 99L800 172L698 151L651 176L636 129L536 224Z',light)+
      ground('M0 271L96 197L196 246L291 238L425 329L552 287L708 192L800 228',near)+
      ground('M0 203L92 305L246 340L349 403L515 350L628 334L800 241',dark);
    case 'hills':return hills+ground('M0 310Q141 201 348 315T800 247',near)+
      ground('M0 324Q125 410 392 309T800 258',light)+ground('M0 379Q192 349 444 310T800 296',far)+
      group(619,305,1.1,cedar)+ground('M0 301Q203 310 337 394T800 334',dark);
    case 'dunes':return hills+dunes+sand+ground('M0 319Q230 216 481 326Q632 271 800 325',far)+
      ground('M0 402Q166 424 440 335Q633 285 800 339',near)+p('M440 335Q633 285 800 339Q710 307 440 335Z',light)+ground('M0 329Q185 340 407 450H800',dark);
    case 'oasis':return hills+shore+
      ground('M0 308Q256 327 485 416L800 302',near)+group(80,370,1.42,palm)+group(173,364,.8,palm)+group(732,354,1.1,palm)+rock;
    case 'city':return hills+town+ground('M0 301L233 289L548 326L800 284',near)+
      ground('M0 342L329 354L800 328',dark)+p('M307 450L388 329H427L569 450Z',far)+
      n(7,i=>p(`M${382-i*10} ${339+i*i*2.4}h${61+i*24}v4h-${61+i*24}Z`,near));
    case 'gorge':return hills+dunes+p('M348 450L420 273L465 450Z',light)+
      [0,1].map(i=>`<g transform="translate(${800*i} ${i*39}) scale(${1-i*2} 1)">`+
        p('M0 62L143 111L166 181L226 197L249 261L330 276L361 460H0Z',far)+
        p('M0 62L129 116L122 177L194 201L212 288L293 312L324 458H0Z',near)+
        p('M0 92L82 130L65 216L131 229L174 338L281 389L305 450H0Z',dark)+'</g>').join('');
    case 'vineyard':return hills+dunes+ground('M0 350Q324 236 800 304',light)+
      n(15,i=>p(`M${335+i*6} 292L${-241+i*91} 450h${56+i%3*8}Z`,i%2?near:far))+
      n(8,i=>group(512+i*36,302+i*2,.6+i*.06,p('M-13 0Q-22-50 0-141Q25-53 13 0Z',dark)));
    case 'cedars':return hills+dunes+n(14,i=>group(i*62,353+i%2*12,.42+i%3*.19,nearTree()))+
      ground('M0 310Q368 422 800 297',dark)+group(122,350,1.82,cedar)+group(707,342,1.45,cedar);
    case 'portico':return hills+shore+ground('M0 370H800',near)+n(3,i=>p(`M0 ${376+i*27}H800v8H0Z`,dark))+
      [0,1].map(i=>group(i*722,38,1.2,column)+group(126+i*484,169,.73,column)).join('')+
      p('M0 0H164L0 104ZM800 0H636L800 104Z',dark);
    case 'terraces':return hills+n(6,i=>group(0,246+i*33,1,p(`M0 0Q${180+i*35} 85 480 21T800 18V90H0Z`,i%2?near:far)+p(`M0 0Q${180+i*35} 85 480 21T800 18Q689-4 480 29Q266 92 0 0`,light,.7)))+group(68,397,1.1,cedar)+ground('M0 357L174 450H800',dark);
    case 'islands':return shore+n(6,i=>group(i*151-30,282+i%2*38,.65+i%3*.14,p('M-90 0L-40-22L-24-64L21-77L54-30L102 0Z',i%2?near:far)))+rock;
    case 'gate':return hills+town+ground('M0 341H800',far)+p('M0 0H800V450H644V263Q637 109 400 20Q163 109 156 263V450H0Z',dark)+p('M156 450L362 341H444L644 450Z',light,.63)+n(5,i=>p(`M0 ${120+i*62}h146v5H0ZM654 ${120+i*62}h146v5H654Z`,near));
    case 'falls':return hills+dunes+shore+p('M0 122L174 153L211 287L0 384ZM800 159L645 192L581 312L800 360Z',near)+
      p('M73 134L151 148Q198 172 192 299L124 312Q145 169 73 134Z',light)+p('M93 138Q161 148 151 308L174 301Q187 172 116 143Z',mid,.55)+
      p('M47 311Q117 288 124 303Q168 254 227 300L270 309Z',light)+rock;
    case 'road':return hills+dunes+sand+ground('M0 298Q182 258 421 326T800 285',near)+
      p('M379 274Q522 282 394 315T522 356Q666 362 519 450H200Q532 379 413 368T370 311Q491 282 379 274Z',light)+
      group(97,367,1.12,cedar)+group(712,326,.71,cedar)+p('M0 339L210 407L98 450H0ZM800 310L571 450H800Z',dark);
    default:return '';
  }
  function nearTree(){return cedar.replace(dark,near)}
}
