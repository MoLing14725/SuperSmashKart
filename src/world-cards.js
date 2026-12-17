// Postcards are drawn once in the selection grid. A <use> projects the
// selected illustration into the larger preview without duplicating its DOM.
// The card is 384 x 256, with a safe image area of 384 x 192 above its title.
const group = (x, y, scale, body) => `<g transform="translate(${x} ${y}) scale(${scale})">${body}</g>`;
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const sun = (x, y, r, color = '#ffef9a') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const clouds = `<g fill="#fff" opacity=".8">
  <path d="M-8 80Q2 57 28 65C45 24 88 49 90 68Q112 56 130 80Z"/>
  <path d="M259 58Q266 42 284 46C298 18 326 15 345 49Q366 35 389 58Z"/>
</g>`;

const birds = `<g fill="none" stroke="#fffdf1" stroke-width="4" stroke-linecap="round">
  <path d="M0 8Q7 5 15 12Q18 3 27 3M29 22Q37 18 42 25Q45 16 54 16"/>
</g>`;
const ripples = `<path fill="#beffff" opacity=".75" d="M0 0H83L28 4ZM100 9H182L151 13ZM29 19H119L84 23ZM225 1H336L291 5ZM282 20H377L319 24Z"/>`;
const palm = `<path fill="#9f4f2e" d="M-7 112Q4 59-4 0H5Q18 63 8 112Z"/>
  <path fill="#067d69" d="M0 0Q-60-22-69 32Q-37 5-5 6Q-41 17-28 62Q-21 22 1 10Q44 29 46 63Q53 25 10 5Q43 1 69 28Q54-26 0 0"/>
  <path fill="#59d838" d="M0 1Q-12-42-52-41Q-29-1 0 1Q39 0 49-35Q16-37 0 1M-4 6Q-40-6-69 32Q-59-19-4 6"/>
  ${sun(0,4,8,'#ffae2b')}${sun(10,6,6,'#f7812b')}`;
const pennants = (sag, colors) => `<path d="M-8 0Q192 ${sag*2} 392 0" fill="none" stroke="#422455" stroke-width="3"/>
  ${repeat(16,i=>{
    const x = (i + .5) / 16;
    return `<path transform="translate(${x*400-8} ${4*x*(1-x)*sag}) rotate(${(1-2*x)*sag*.55})"
      d="M-12 0H12L0 28Z" fill="${colors[i%colors.length]}"/>`;
  })}`;
const bloom = `<path stroke="#653554" stroke-width="11" d="M81 99L37 33M38 48L9 53"/>
  <g fill="#ff81b0"><circle r="30"/><circle cx="-43" cy="15" r="29"/><circle cx="32" cy="24" r="31"/>
  <circle cx="3" cy="40" r="29"/><circle cx="63" cy="18" r="18"/></g>
  <g fill="#ffd5e7"><circle cx="-35" cy="2" r="29"/><circle cy="3" r="25"/><circle cx="28" cy="9" r="14"/></g>`;
const roof = `<path d="M0-30Q24-4 63-9L53 3H-53L-63-9Q-24-4 0-30Z" fill="#243869"/>
  <path d="M-60-8Q0 6 60-8" stroke="#fdd075" stroke-width="4" fill="none"/>`;

const kyoto = () => `
  ${sun(232,70,51,'#ff757c')}
  <path d="M0 153L123 57L221 148L290 108L384 147V220H0Z" fill="#927ec6"/>
  <path fill="#fff" d="M70 98L123 57L169 100L131 85L127 99L109 80Z"/>
  <path d="M0 153Q80 96 180 153Q302 130 384 114V202H0Z" fill="#698c8f"/>
  ${group(95,129,.79,`<path d="M0-110V9" stroke="#49283a" stroke-width="5"/>
    ${repeat(3,i=>group(0,-i*31,1-i*.12,`<path d="M-36 0H36V36H-36Z" fill="#eb3949"/><path d="M-29 16H28" stroke="#fff1c8" stroke-dasharray="10 5" stroke-width="16"/>${roof}`))}`)}
  <path fill="#ffacc6" d="M0 165L384 146V215H0Z"/><path fill="#fae3be" d="M152 210L219 151H248L332 210Z"/>
  ${group(9,76,1.22,bloom)}${group(349,47,1.27,bloom)}
  <path d="M182 200L189 76M291 200L284 76M147 70Q230 90 327 70M157 109H315M236 83V110" fill="none" stroke="#e63326" stroke-width="16"/>
  <path d="M138 59Q238 82 336 59M181 170L180 201M289 170L292 201" stroke="#322444" stroke-width="17" fill="none"/>
  <path d="M224 83H247V112H224Z" fill="#ffe585"/><path d="M229 88H242V107H229Z" fill="#382541"/>
`;

const mill = `<path fill="#a95735" d="M-17 0H17L34 93H-34Z"/><path fill="#fff0cc" d="M-25 43H25V51H-25Z"/>
  <path fill="#353a67" d="M-26 8L0-14L26 8ZM-8 77A8 8 0 0 1 8 77V93H-8Z"/>
  <g transform="rotate(28)">${repeat(4,i=>`<path transform="rotate(${90*i})" d="M0 0V-70H18V-24H0" stroke="#68393c" stroke-width="4" fill="#fff9e1"/>`)}</g>
  ${sun(0,0,10,'#54293c')}${sun(0,0,5,'#ffdf90')}`;
const dutch = () => `
  ${sun(295,68,37)}${clouds}
  <path d="M0 134Q100 96 275 128L384 112V202H0Z" fill="#79c840"/>
  ${group(291,88,.5,mill)}${group(73,97,.45,mill)}${group(165,62,.92,mill)}
  <path d="M0 138H384V195H0Z" fill="#2abadd"/>${group(10,141,1,ripples)}
  <path d="M0 147Q100 141 184 154T384 150V214H0Z" fill="#118661"/>
  ${repeat(36,i=>{
    const x=(i%18)*23-2, y=141+(i%3)*3+Math.floor(i/18)*20+6*Math.sin(i*.4);
    return group(x,y,1,`<path fill="${['#ff4366','#ffcc27','#ffe678','#fa6979'][i%4]}" d="M-10-4L-4 1L0-6L6 1L10-4Q12 15 0 16Q-12 15-10-4Z"/>`);
  })}
`;

const pyramid = `<path fill="#ffe080" d="M-107 0L0-122L103 0Z"/><path fill="#c9612a" d="M-16 0L0-122L103 0Z"/>
  <path fill="#fff4be" d="M-16-103L0-122L16-103Z"/>`;
const egypt = () => `
  ${sun(116,71,51,'#fff7c0')}${group(227,33,.88,birds)}
  <path fill="#ea7b3a" d="M0 99Q76 85 153 134Q319 95 384 112V193H0Z"/>
  ${group(90,160,.64,pyramid)}${group(309,146,.48,pyramid)}${group(193,150,1,pyramid)}
  <path fill="#ffb836" d="M0 138Q115 123 202 155Q326 125 384 143V217H0Z"/>
  <path d="M0 182Q264 120 406 165Q325 154 238 186L94 202H0Z" fill="#f39024"/>
  <path d="M25 208Q198 167 340 181Q239 182 182 208Z" fill="#ffe695"/>
  ${group(343,88,.83,palm)}${group(17,115,.59,palm)}
`;

const carnival = () => `
  ${sun(295,45,36)}${clouds}
  <path d="M0 155Q84 135 111 103T158 112Q180 116 204 64Q237-4 281 113L320 139V195H0Z" fill="#14957c"/>
  <path d="M0 140H384V215H0Z" fill="#17bde5"/>${group(10,148,1,ripples)}
  ${repeat(16,i=>{
    const x=(i%8)*38-5, y=93+Math.abs((i%8)-3)*10+Math.floor(i/8)*39;
    return group(x,y,1,`<path fill="${['#fe3c66','#ffab38','#30daad','#9653d9','#f96534'][i%5]}" d="M0 0H38V54H0Z"/>
      <path stroke="#fff2b0" stroke-width="5" d="M-1 0H39"/><path stroke="#294674" stroke-width="14" stroke-dasharray="8 7" d="M7 18H31"/>`);
  })}
  ${group(328,76,1.2,palm)}${group(0,-5,1,pennants(44,['#f83a75','#ffb423','#77dc3a','#7a5cff']))}
`;
const mountain = `<path fill="#5074b0" d="M-142 0L0-125L129 0Z"/><path fill="#27497c" d="M0-125L129 0H18L-7-56L9-73Z"/>
  <path fill="#f5fbff" d="M-92-45L0-125L83-45L17-73L26-48L-14-72L-49-49L-40-70Z"/>`;
const aurora = () => `
  <defs><linearGradient id="polar-blaze" x2="0" y2="1">
    <stop stop-color="#b457fc" stop-opacity="0"/><stop offset=".64" stop-color="#16e6ce" stop-opacity=".6"/>
    <stop offset="1" stop-color="#9cfbc8"/></linearGradient></defs>
  ${repeat(27,i=>sun((i*41)%384,(i*79)%88,1+i%3*.58,'#fff'))}
  <path d="M0 8C185 75 145-79 408-21V71C238-10 191 169-6 84Z" fill="url(#polar-blaze)"/>
  <path d="M-4 84C171 169 255-16 403 68" fill="none" stroke="#b5ffd6" stroke-width="6"/>
  <path d="M191 83Q240 18 384-13V96Q311 51 191 83" fill="url(#polar-blaze)"/>
  ${group(104,159,.74,mountain)}${group(309,147,.82,mountain)}
  <path fill="#b6dfed" d="M0 137Q150 150 384 124V208H0Z"/>
  <ellipse cx="194" cy="170" rx="178" ry="20" fill="#23b5dc"/>
  <path fill="#4efafa" d="M102 167Q165 161 173 147C187 106 154 106 166 84Q191 88 191 105Q184 55 203 45Q211 51 204 90L228 68Q234 78 217 118Q204 161 263 169Z"/>
  <path fill="#fff" d="M168 173Q193 166 198 106Q209 157 218 173Z"/>
  ${group(66,164,.73,ripples)}${sun(245,85,7,'#b2ffff')}${sun(153,68,6,'#e3ffff')}${sun(141,109,4,'#fff')}
`;

const arcade = (colors) => repeat(4,i=>group(i*45,[5,-15,18,36][i],1,`
  <path fill="${colors[i%colors.length]}" d="M0 0H45V118H0Z"/>
  <path d="M-2 0H46" stroke="#9b3951" stroke-width="8"/>
  <path d="M10 24Q15 12 20 24V37H10ZM27 24Q32 12 37 24V37H27ZM12 65A11 11 0 0 1 34 65V97H12Z" fill="#404269"/>
  <path stroke="#fff1be" d="M-1 4H45M3 40H42" stroke-width="5"/>`));
const venice = () => `
  ${sun(223,60,37,'#ffeeaa')}${clouds}
  <path fill="#f36d4a" d="M190 160V39H217V160Z"/>
  <path fill="#fff5cd" d="M185 39H222V67H185Z"/>
  <path d="M182 40L203 3L225 40Z" fill="#15888b"/>
  <path d="M192 54H217" stroke="#553c50" stroke-width="13" stroke-dasharray="5 4"/>
  <path d="M0 138H384V222H0Z" fill="#24c8d4"/>${group(-23,146,1,ripples)}
  ${group(-18,62,.9,arcade(['#ff8653','#ffdf8f','#ff7198']))}
  <g transform="translate(401 59) scale(-.94 .94)">${arcade(['#f56d45','#efce9a','#f89963'])}</g>
  <path d="M66 156L66 119Q188 64 315 119V156H274Q196 92 118 156Z" fill="#fff1c7"/>
  <path d="M69 119Q188 66 314 119" fill="none" stroke="#c57054" stroke-width="8" stroke-dasharray="5 6"/>
  <path fill="#19275a" d="M135 159Q180 185 274 151L282 133Q294 141 280 167L236 181H158Z"/>
  <path d="M48 184V87M340 189V78" stroke="#fb495f" stroke-width="16"/>
  <path d="M48 184V87M340 189V78" stroke="#fff" stroke-width="16" stroke-dasharray="11 11"/>
`;

const cactus = `<path d="M0 0V-98M0-50Q-32-49-32-67V-80M0-31Q31-30 31-47V-64"
  stroke="#00805e" stroke-linecap="round" stroke-width="19" fill="none"/>
  <path d="M-3-6V-95M-36-75V-65M27-57V-45" stroke="#5ee269" stroke-width="6" stroke-linecap="round" fill="none"/>`;
const mexico = () => `
  ${sun(173,84,44,'#ffe474')}
  <path d="M0 130L73 70L150 126L272 58L384 114V156H0Z" fill="#c88aaf"/>
  ${group(-57,83,1,arcade(['#ffd561','#f73f95','#ff8937']))}
  ${group(239,81,1,arcade(['#f43693','#f59537','#f33551']))}
  <path d="M141 170V88H161Q192 60 223 88H242V171Z" fill="#ffb72b"/>
  <path d="M139 88H160Q192 60 224 88H245" fill="none" stroke="#f94754" stroke-width="7"/>
  ${sun(192,96,11,'#fff2c7')}${sun(192,96,7,'#099ea9')}
  <path d="M171 163V135A21 21 0 0 1 213 135V163Z" fill="#52316f"/>
  <path fill="#ffbd77" d="M0 155H384V200H0Z"/><path fill="#f06249" d="M90 205L172 155H213L286 205Z"/>
  ${group(45,195,1.11,cactus)}${group(327,196,1.25,cactus)}
  ${group(0,-10,1,pennants(46,['#f53084','#fc9c24','#198fe7','#f45336']))}
  ${group(54,-12,.83,pennants(89,['#fffbc1','#fd4864','#ffd944','#962fa3']))}
`;

const paris = () => `
  ${sun(293,68,45,'#ffdaad')}
  <path fill="#a3558a" d="M0 120H56V97H82V124H115V107H145V128H234V98H278V118H319V99H384V192H0Z"/>
  <g fill="#441f56">${repeat(12,i=>group(i*35-15,109+13*Math.cos(i*3),1,
    `<path d="M0 0H42V68H0ZM-2 0L8-13H32L42 0Z"/>
     <path d="M6 10H38M6 24H38" stroke="#ffee9a" stroke-width="6" stroke-dasharray="5 5"/>`))}</g>
  <path fill="#d088c7" d="M0 162H384V212H0Z"/>${group(5,164,1,ripples)}
  <path d="M183 25H199Q203 100 270 178H237Q192 111 149 178H111Q181 97 183 25Z" fill="#572963" stroke="#ffe091" stroke-width="5"/>
  <path d="M190 8V31M164 87H218M149 121H233" stroke="#552a67" stroke-width="10"/>
  <path d="M191 32L167 121H215ZM130 171L173 114M253 171L211 116" stroke="#ffbc41" stroke-width="5" fill="none" stroke-dasharray="6 5"/>
  <path d="M151 119H234M162 85H220M182 24H199" stroke="#fff58e" stroke-width="5"/>
  <g fill="none" stroke="#ffec81" stroke-width="5">${repeat(10,i=>`<path transform="translate(87 66) rotate(${36*i})" d="M0-14V-31"/>`)}</g>
  ${sun(86,66,6,'#fff')}${sun(248,53,3,'#fff')}
`;
const acacia = `<path d="M-10 0Q4-47-7-73L-50-96L-18-89L-26-108L0-84L22-106L13-82L54-102L7-68L12 0Z" fill="#572736"/>
  <path d="M-92-101Q-81-121-44-116Q-23-136 12-121Q61-129 62-111Q88-115 91-93Q30-82 8-92Q-14-80-92-101Z" fill="#594831"/>
  <path d="M-92-100Q-79-121-42-116Q-23-137 14-121Q62-130 65-111Q87-116 92-93Q43-87 37-105Q-7-89-30-102Q-61-95-92-100Z" fill="#7f962f"/>`;
const safari = () => `
  ${sun(196,96,74,'#ffe986')}${group(135,57,.8,birds)}${group(259,42,.9,birds)}
  <path fill="#bf5541" d="M0 127L92 89L202 137L346 101L384 146V220H0Z"/>
  <path fill="#f4972c" d="M0 147Q112 120 384 161V205H0Z"/>
  ${group(73,169,1,acacia)}${group(355,172,.66,acacia)}
  <g fill="#46233b">
    <path d="M170 183L163 136Q141 137 138 94L130 124Q110 175 100 141Q116 140 122 91Q128 53 168 90Q219 81 239 105Q265 110 256 145L244 127L239 185H222L214 149H196L186 183Z"/>
    <ellipse cx="171" cy="112" rx="24" ry="31" fill="#7d4555"/>
    <path d="M266 173L267 155Q251 154 250 135Q239 164 232 150Q244 148 248 128Q257 114 275 127Q301 120 304 143L308 181H295L288 159L279 181Z"/>
  </g>
  <path fill="#fff1cd" d="M154 117Q139 135 122 124Q134 143 151 131Z"/>${sun(144,101,3,'#fff')}
  <path fill="#924328" d="M0 170Q161 187 312 171T390 173V210H0Z"/>
`;

const spruce = `<path d="M-21 0L-9-22H-17L-6-40H-12L0-68L12-40H6L17-22H9L21 0Z" fill="#0a5367"/>
  <path d="M-16-24L-5-41H-11L0-69L11-41H6L15-24L-2-35Z" fill="#f9fdff"/>`;
const alpine = () => `
  ${sun(290,57,34)}${clouds}
  ${group(96,129,.87,mountain)}${group(281,157,1.16,mountain)}
  <path d="M0 141Q166 85 384 144V207H0Z" fill="#d0efff"/>
  ${repeat(10,i=>group(i*43-8,150,1-(i%3)*.14,spruce))}
  <g transform="translate(0 19) rotate(-5 192 120)">
    <path d="M0 145H384V200H0Z" fill="#8b6061"/>
    ${repeat(6,i=>group(i*72-6,200,1,'<path d="M-7 0V-22A28 28 0 0 1 49-22V0Z" fill="#193765"/>'))}
    <g transform="translate(52 94)">
      <path d="M0 0H231Q266 0 289 46Q289 51 281 51H0Z" fill="#f52c46"/>
      <path d="M0 20H216" stroke="#d1f7ff" stroke-width="18" stroke-dasharray="25 7"/>
      <path d="M232 9H252L273 28H231Z" fill="#194862"/>
      <path d="M0 40H287" stroke="#fff6cf" stroke-width="7"/>
    </g>
  </g>
  ${group(20,203,1.67,spruce)}${group(371,181,1.43,spruce)}
`;

const karst = `<path d="M-62 0Q-42-9-32-64C-27-136 8-152 27-94Q38-26 57 0Z" fill="#338b88"/>
  <path d="M-50 0Q-33-8-31-64Q-23-130 6-117Q22-110 23-83Q-14-113-16-47L-24 0Z" fill="#65c596"/>
  <path d="M35-19Q-13 10-25-7L-61 0H60Q60-37 35-19Z" fill="#256967"/>`;
const guilin = () => `
  ${sun(197,71,43,'#fc8763')}
  <path d="M0 130Q37-45 72 74T151 69Q175 51 188 95Q202 124 217 93Q256 22 284 92L349 113V192H0Z" fill="#95d2c4"/>
  ${group(37,151,1.12,karst)}${group(109,140,.78,karst)}${group(302,151,1.13,karst)}${group(376,143,.89,karst)}
  <path d="M0 139H384V212H0Z" fill="#54cec3"/>${group(38,157,.9,ripples)}
  <path d="M-4 202Q127 171 195 138H210Q135 171 164 202" fill="#a6f6e8"/>
  <path d="M0 160Q44 141 115 155L128 174H0Z" fill="#00855b"/>
  <path d="M39 102V158M105 102V158M73 69V95" stroke="#e64436" stroke-width="10"/>
  ${group(72,111,.89,roof)}
  <path d="M209 172H314L301 181H230Z" fill="#5b3c33"/>
  <path d="M256 173Q250 148 264 117Q276 151 280 173" fill="#ffe1a1"/>
  ${group(216,41,.86,birds)}
`;

const mesa = `<path fill="#b63832" d="M-146 0L-112-36L-90-91L-42-116H33L67-110L112-81L127-26L153 0Z"/>
  <path d="M-146 0L-111-38L-89-92L-42-116H32L67-110L111-81L69-89L62-50L47-88L27-95L18-59L13-104L0-94L-15-35L-19-71L-36-83L-50-65L-55-11L-71-74L-86-28L-130 0Z" fill="#ff7235"/>
  <path d="M-110-31L-90-91L-41-116H33L71-110L-39-105L-79-82Z" fill="#ffab54"/>`;
const outback = () => `
  ${sun(286,77,47,'#ffe074')}${group(87,27,.9,birds)}
  ${group(301,145,.45,mesa)}${group(151,153,.88,mesa)}
  <path d="M0 144H384V211H0Z" fill="#fb9938"/>
  <path d="M211 145H229L344 211H18Z" fill="#704451"/>
  <path d="M220 148L217 155M210 161L201 175M195 183L182 209" stroke="#ffdf85" stroke-width="7"/>
  <g transform="translate(304 139) rotate(7)"><path d="M0-24V42" stroke="#404a60" stroke-width="8"/>
    <path d="M0-74L38-36L0 2L-38-36Z" fill="#ffde27" stroke="#342f3a" stroke-width="5"/>
    <path d="M-26-22Q-5-41 0-40L4-53L-3-58L10-59L15-53L10-48L9-38L16-33L5-34L-5-30L6-20H-4L-11-29Z" fill="#232238"/>
  </g>
  ${group(26,187,.72,acacia)}
`;

const dome = `<path d="M-31 0C-59-34-13-42 0-66C11-44 60-30 31 0Z" fill="#00a4ac"/>
  <path d="M-24 0Q-48-30 0-53Q-24-27-10 0Z" fill="#6cf4cc"/>
  <path d="M0-60V-81" stroke="#ce803b" stroke-width="5"/>${sun(0,-79,6,'#ffda57')}`;
const marrakesh = () => `
  ${sun(118,69,50,'#ffec9b')}${group(195,17,.87,birds)}
  ${group(81,113,.8,dome)}${group(302,109,1.1,dome)}
  <path fill="#d94836" d="M0 105H384V210H0Z"/>
  <path d="M-9 101H410" stroke="#fe9351" stroke-width="21" stroke-dasharray="15 9"/>
  <path d="M108 208V78H275V208Z" fill="#ff9553"/>
  <path d="M102 73H281" stroke="#943d53" stroke-width="13"/>
  <path d="M127 192V146Q132 102 191 84Q253 102 257 146V192Z" fill="#593166" stroke="#ffd983" stroke-width="8"/>
  <path d="M157 192V155Q160 126 191 117Q224 126 225 155V192Z" fill="#e77c74"/>
  <path d="M130 209L190 162L254 209Z" fill="#ffcc89"/>
  <path d="M0 134H100L119 174H0ZM277 133H384V174H259Z" fill="#ffe689"/>
  <path d="M13 134L8 174M44 134V174M77 134L95 174M293 134L279 174M325 134V174M365 134L369 174" stroke="#d83867" stroke-width="14"/>
  <path d="M191 8V134" stroke="#69345a" stroke-width="4"/>
  <path d="M175 119L191 106L207 119L202 138L191 147L180 138Z" fill="#ffef56" stroke="#aa5748" stroke-width="4"/>
`;

const orbit = () => `
  ${repeat(58, i => sun((i * 53) % 385, (i*i*19+17) % 174, i%5 ? 1 : 2, '#fff5be'))}
  <g transform="rotate(-20 285 63)">
    ${sun(285,63,45,'#fd877b')}${sun(280,55,40,'#ffbf75')}
    <path d="M243 51Q280 59 329 52M251 32Q293 43 313 29" stroke="#ffeb94" stroke-width="8" fill="none"/>
    <path d="M241 54C143 57 195 85 286 79S400 53 329 54" fill="none" stroke="#98fbff" stroke-width="9"/>
  </g>
  ${['#fff','#fc477e','#ffa93e','#fff680','#53f6a2','#23dcff','#5479ff','#c261fa','#fff'].map((color,i)=>{
    const ribbon = k => [24+k*33,385+k*13,294+k*11,175+k*9,58+k*5,136+k*3];
    const [a,b,c,d,f,h]=ribbon(i), [l,m,n,o,q,r]=ribbon(i+1);
    return `<path d="M${a} 235 C${b} 164 ${c} 115 ${d} 113 S${f} 83 ${h} 40 L${r} 40 C${q} 83 ${2*o-n} 111 ${o} 113 C${n} 115 ${m} 164 ${l} 235Z" fill="${color}"/>`;
  }).join('')}
  <path d="M65 124V119a73 73 0 0 1 146 0v6" stroke="#fff9bb" stroke-width="8" fill="none"/>
  <path d="m138 28 11 21 22 4-16 17 4 23-21-11-21 11 4-23-16-17 22-4Z" fill="#ffdf3d" stroke="#fffde3" stroke-width="4"/>`;
const cards = {
  'rainbow-orbit': ['#120941','#ad63fc',orbit],
  'kyoto-bloom': ['#9286ed', '#ffefdb', kyoto],
  'dutch-windmills': ['#249df4', '#c6faff', dutch],
  'giza-sands': ['#fb7d46', '#ffde73', egypt],
  'rio-carnival': ['#2797fc', '#88eeff', carnival],
  'iceland-lights': ['#10095b', '#066ab4', aurora],
  'venice-tide': ['#ec8f95', '#ffddb3', venice],
  'mexico-fiesta': ['#09b2df', '#d6f6fd', mexico],
  'paris-glow': ['#4137a8', '#ff7993', paris],
  'kenya-safari': ['#ec4e3f', '#ffc044', safari],
  'alpine-rail': ['#3b73cb', '#81ebff', alpine],
  'guilin-river': ['#8cdacc', '#fff8b4', guilin],
  'outback-rush': ['#6f69d4', '#ffbe74', outback],
  'marrakesh-market': ['#fa7188', '#ffdb8d', marrakesh],
};

export function worldCardArt(map) {
  const card = cards[map];
  if (!card) return null;
  const [top, horizon, draw] = card;
  return `<defs>
    <linearGradient id="${map}-sky" x2="0" y2="1">
      <stop stop-color="${top}"/><stop offset=".6" stop-color="${horizon}"/>
    </linearGradient>
  </defs>
  <rect width="384" height="256" fill="url(#${map}-sky)"/>${draw()}`;
}
