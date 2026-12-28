/* Lifted from docs/v2/design/draw.js: portraits, icons, name plates, lanes as SVG text. Moving men are in rig.js. */
/* Drawing kit, "Low Sun". Every function returns an SVG string. No DOM, no state, no downloads.
   One light: low sun from the LEFT. Lit planes face left, shade planes face right, shadows fall right. */
let uid = 0;
const n1 = v => Math.round(v * 10) / 10;

/* ---------- people ---------- */
const SKIN = { // lit, base, shade, deep, lip
  a: ['#FFD9B8', '#F2B78E', '#C27E5C', '#7E4634', '#B5604C'],
  b: ['#F3C193', '#DB9A68', '#A3663F', '#653824', '#9A4F3B'],
  c: ['#D29A66', '#B0733F', '#784722', '#472512', '#7B3A28'],
  d: ['#A9713F', '#835025', '#543014', '#2E1808', '#5E2C1E'],
  e: ['#84543A', '#5F3823', '#3A1F12', '#1E0E07', '#4A2119'],
};
const HAIR = { black: ['#2B2730', '#15131A'], brown: ['#6B4128', '#3E2415'], fair: ['#E5B45C', '#A87530'], red: ['#C4552A', '#7E2F14'], grey: ['#B9BDC0', '#7D8488'], bleach: ['#F6E3AE', '#C2A469'] };
const KIT = {
  you:   { a: '#FF6A1F', b: '#C8430A', trim: '#FFFFFF', bg: '#FFB27F', bg2: '#FF8A47', ink: '#1B120B' },
  rival: { a: '#2456E6', b: '#143396', trim: '#FFFFFF', bg: '#A9C3FF', bg2: '#6E97FA', ink: '#FFFFFF' },
  free:  { a: '#FFFFFF', b: '#C3CCC8', trim: '#14261C', bg: '#CFE6D6', bg2: '#A5CDB3', ink: '#14261C' },
  gkyou: { a: '#17352A', b: '#0B1E17', trim: '#FF6A1F', bg: '#FFB27F', bg2: '#FF8A47', ink: '#FFFFFF' },
  gkrival:{ a: '#17352A', b: '#0B1E17', trim: '#7EA2FF', bg: '#A9C3FF', bg2: '#6E97FA', ink: '#FFFFFF' },
};
/* The cast. jaw: half jaw width, chin: half chin width, len: face length, brow: heaviness, look: -1 left / 1 right */
const CAST = {
  Moran:  { skin: 'a', hair: 'red',    cut: 'crop',   jaw: 33, chin: 14, len: 0,  brow: 1.1, beard: 'full' },
  Vask:   { skin: 'a', hair: 'fair',   cut: 'sweep',  jaw: 29, chin: 11, len: 3,  brow: .9 },
  Tully:  { skin: 'b', hair: 'black',  cut: 'curtain',jaw: 30, chin: 12, len: 2,  brow: 1.1, beard: 'stubble' },
  Quayle: { skin: 'b', hair: 'brown',  cut: 'bun',    jaw: 30, chin: 13, len: 4,  brow: 1, beard: 'full' },
  Oduya:  { skin: 'e', hair: 'black',  cut: 'fade',   jaw: 32, chin: 14, len: 0,  brow: 1, },
  Lund:   { skin: 'a', hair: 'bleach', cut: 'buzz',   jaw: 34, chin: 16, len: -2, brow: .8, beard: 'stubble' },
  Sefu:   { skin: 'd', hair: 'black',  cut: 'locs',   jaw: 30, chin: 12, len: 2,  brow: 1, beard: 'goatee' },
  Marchetti:{ skin: 'b', hair: 'black',cut: 'quiff',  jaw: 31, chin: 13, len: 2,  brow: 1.3, beard: 'tache' },
  Adeyo:  { skin: 'd', hair: 'black',  cut: 'afro',   jaw: 30, chin: 12, len: 0,  brow: 1 },
  Ruiz:   { skin: 'c', hair: 'black',  cut: 'curls',  jaw: 29, chin: 12, len: 0,  brow: 1.2 },
  Brandt: { skin: 'a', hair: 'grey',   cut: 'sweep',  jaw: 32, chin: 14, len: 2,  brow: 1.1, beard: 'full' },
  Kone:   { skin: 'e', hair: 'bleach', cut: 'fade',   jaw: 31, chin: 13, len: 1,  brow: 1, beard: 'goatee' },
  Ito:    { skin: 'a', hair: 'black',  cut: 'fringe', jaw: 29, chin: 12, len: 0,  brow: .9 },
  Bakker: { skin: 'a', hair: 'brown',  cut: 'bald',   jaw: 34, chin: 16, len: 2,  brow: 1.1, beard: 'full' },
  Silvano:{ skin: 'c', hair: 'black',  cut: 'band',   jaw: 30, chin: 12, len: 2,  brow: 1.1, beard: 'stubble' },
  Okoro:  { skin: 'e', hair: 'black',  cut: 'bald',   jaw: 34, chin: 16, len: 1,  brow: 1.2, beard: 'full' },
  Diallo: { skin: 'd', hair: 'black',  cut: 'curls',  jaw: 29, chin: 12, len: 1,  brow: 1 },
  Juric:  { skin: 'a', hair: 'brown',  cut: 'curtain',jaw: 32, chin: 14, len: 3,  brow: 1.2, beard: 'tache' },
  Costa:  { skin: 'c', hair: 'black',  cut: 'fringe', jaw: 31, chin: 13, len: 0,  brow: 1.2, beard: 'stubble' },
  Haas:   { skin: 'a', hair: 'fair',   cut: 'curls',  jaw: 32, chin: 14, len: 2,  brow: 1, beard: 'stubble' },
  Pires:  { skin: 'c', hair: 'black',  cut: 'locs',   jaw: 30, chin: 12, len: 1,  brow: 1.1 },
  Nwosu:  { skin: 'e', hair: 'black',  cut: 'buzz',   jaw: 33, chin: 15, len: 0,  brow: 1.1, beard: 'goatee' },
  Salas:  { skin: 'c', hair: 'black',  cut: 'quiff',  jaw: 30, chin: 12, len: 1,  brow: 1.1, beard: 'stubble' },
  Berg:   { skin: 'a', hair: 'bleach', cut: 'bun',    jaw: 32, chin: 14, len: 3,  brow: 1, beard: 'full' },
  Nakata: { skin: 'b', hair: 'black',  cut: 'band',   jaw: 30, chin: 12, len: 0,  brow: 1 },
  Timmy:  { skin: 'a', hair: 'red',    cut: 'curls',  jaw: 28, chin: 11, len: -3, brow: .8 },
  Alfie:  { skin: 'b', hair: 'fair',   cut: 'fringe', jaw: 28, chin: 11, len: -3, brow: .8 },
  Joe:    { skin: 'd', hair: 'black',  cut: 'fade',   jaw: 28, chin: 11, len: -3, brow: .8 },
  Finch:  { skin: 'a', hair: 'brown',  cut: 'crop',   jaw: 29, chin: 11, len: 0,  brow: .9 },
};

const CUTS = ['crop','sweep','quiff','fringe','buzz','fade','bald','afro','curls','locs','curtain','band','bun'];
function face(name) { // the same name always gives the same man
  if (CAST[name]) return CAST[name];
  let h = 2166136261; for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  h ^= h >>> 13; h = Math.imul(h, 1540483477) >>> 0; h ^= h >>> 15;
  const r = n => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return (h >>> 16) % n; };
  const skin = 'aabbccddee'[r(10)], dark = skin > 'c', cut = dark ? ['fade','afro','locs','buzz','curls','bald','band'][r(7)] : ['crop','sweep','quiff','fringe','buzz','curls','curtain','bun','bald'][r(9)];
  return { skin, cut, hair: dark ? ['black','black','black','bleach'][r(4)] : skin === 'c' ? ['black','brown'][r(2)] : ['black','brown','fair','red','brown'][r(5)], jaw: 29 + r(6), chin: 11 + r(5), len: r(5) - 1, brow: .85 + r(5) / 10, beard: [null, null, 'stubble', 'full', 'goatee', 'tache', 'stubble'][r(7)] };
}
/* portrait(name, {kit, num, mood:'calm'|'roar', bg:true}) -> <svg viewBox="0 0 200 220"> crops from the top on slice */
function portrait(name, o = {}) {
  const P = typeof name === 'string' ? face(name) : name, k = KIT[o.kit || 'free'], id = 'p' + (++uid);
  const [lit, base, shade, deep, lip] = SKIN[P.skin], [h1, h2] = HAIR[P.hair];
  const J = P.jaw, C = P.chin, L = P.len, fx = 95, roar = o.mood === 'roar', cy = 152 + L + (roar ? 5 : 0);
  const head = `M61 90C58 46 80 36 101 36C124 36 143 48 139 92C139 106 ${100 + J + 3} 118 ${100 + J} 129C${100 + J - 4} 141 ${100 + C + 6} ${cy} ${98 + C * .4} ${cy + 1}C${96 - C * .4} ${cy + 2} ${96 - C - 5} ${cy - 2} ${99 - J} 131C${96 - J} 120 62 106 61 90Z`;
  // the shade plane: one confident edge from forehead to chin
  const shadeEdge = `M118 30C112 52 113 70 111 82C104 84 101 88 100 95C101 104 104 112 106 119C101 124 100 126 101 130C107 134 109 138 106 143C104 149 103 ${cy - 2} 99 ${cy + 6}L160 ${cy + 6}L160 30Z`;
  const eye = (x, inShade) => {
    const w = 8.4, y = 95, tone = inShade ? '#D9CDBF' : '#FFF9EF';
    return `<path d="M${x - w} ${y + 1}C${x - 4} ${y - 4} ${x + 4} ${y - 4} ${x + w} ${y + .5}C${x + 4} ${y + 4.6} ${x - 4} ${y + 4.8} ${x - w} ${y + 1}Z" fill="${tone}"/>
      <circle cx="${x - .8}" cy="${y - .2}" r="3.9" fill="#1D1512"/><circle cx="${x - 2.2}" cy="${y - 1.6}" r="1.1" fill="#fff"/>
      <path d="M${x - w - 1} ${y + 1.4}C${x - 4} ${y - 5.2} ${x + 4} ${y - 5.2} ${x + w + 1.4} ${y}" fill="none" stroke="${deep}" stroke-width="2.4" stroke-linecap="round"/>`;
  };
  const bw = 4.6 * P.brow, bc = P.hair === 'bleach' ? '#7A5A2C' : P.hair === 'grey' ? '#5F666A' : h2;
  const brow = (x, s) => `<path d="M${x - s * 12} ${83 - (s > 0 ? 0 : 0)}C${x - s * 4} ${80 - bw} ${x + s * 6} ${84 - bw} ${x + s * 11} ${88}C${x + s * 5} ${87} ${x - s * 4} ${84} ${x - s * 12} 85Z" fill="${bc}"/>`;
  const REST = ['calm', 'smile', 'smirk', 'grim', 'calm', 'smile'], m0 = o.mood || P.mood || REST[(J * 7 + C * 3 + L * 5 + P.cut.length + 40) % 6];
  const ml = { smile: ['M80 129C86 135.500 103 135.500 110 129', 'M81 129.500C88 134 101 134 109 129.500C104 139 87 139 81 129.500Z'], smirk: ['M81 133C88 133.500 100 133 110 127.500', 'M82 133C88 131 100 131 108 129C103 136 90 137 82 133Z'], grim: ['M80 133.500C86 130.500 103 130.500 110 133.500', 'M82 133C88 129.500 101 129.500 108 133C102 135 90 135 82 133Z'] }[m0];
  const mouth = ml ? `<path d="${ml[1]}" fill="${lip}"/><path d="${ml[0]}" fill="none" stroke="${deep}" stroke-width="2" stroke-linecap="round"/>${m0 === 'smile' ? `<path d="M77 124C75 127 75 130 77 132M113 124C115 127 115 130 113 132" stroke="${shade}" stroke-width="1.600" fill="none" stroke-linecap="round"/>` : ''}<path d="M86 139C92 141.500 99 141.500 104 138.500C99 143.500 91 143.500 86 139Z" fill="${shade}" opacity=".7"/>` : roar
    ? `<path d="M80 126C88 122 100 122 109 126C110 138 103 147 95 147C86 147 80 138 80 126Z" fill="#35100C"/><path d="M83 126.6C90 124 99 124 106 126.6L105 131C98 129.4 90 129.4 84 131Z" fill="#FFF6EA"/><path d="M87 143C91 138 99 138 103 143C99 147.500 91 147.500 87 143Z" fill="#B7443C"/>`
    : `<path d="M81 131C87 128.500 91 129 95 130C99 129 103 128.500 109 131C104 133 100 133.500 95 133.500C90 133.500 86 133 81 131Z" fill="${lip}"/><path d="M80 131.200C88 133 101 133 110 130.500" fill="none" stroke="${deep}" stroke-width="1.8" stroke-linecap="round"/><path d="M86 137.500C92 140 99 140 104 137C99 142 91 142 86 137.500Z" fill="${shade}" opacity=".75"/>`;
  const hairBack = {
    afro: `<path d="M100 8C62 6 40 34 44 66C40 84 46 98 58 104L144 104C158 94 160 78 156 64C160 32 138 9 100 8Z" fill="${h2}"/>`,
    locs: `<path d="M52 60C44 90 44 130 50 158C54 164 60 160 60 152L64 100L138 100L142 154C144 164 152 162 153 154C158 126 156 88 148 60Z" fill="${h2}"/>`,
    curtain: `<path d="M56 60C48 84 50 110 58 128L70 120L134 120L144 128C152 108 152 82 144 58Z" fill="${h2}"/>`,
    band: `<path d="M56 62C46 92 48 124 56 146L70 126L134 126L146 148C156 122 154 86 144 60Z" fill="${h2}"/>`,
    bun: `<circle cx="112" cy="24" r="17" fill="${h2}"/><path d="M98 20C100 10 112 6 120 10C110 12 104 18 104 30Z" fill="${h1}"/>`,
  }[P.cut] || '';
  const dots = (pts, r, f) => pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="${p[2] || r}" fill="${f}"/>`).join('');
  const hairFront = {
    crop: `<path d="M59 86C54 44 74 25 104 25C134 25 148 48 141 86L136 74C134 62 130 58 124 55C108 60 84 58 73 58C66 62 65 72 64 78Z" fill="${h2}"/><path d="M60 78C57 46 76 28 104 28C112 28 118 30 122 33C108 40 88 44 74 54C66 60 64 68 60 78Z" fill="${h1}"/>`,
    sweep: `<path d="M59 88C50 44 76 18 110 20C140 22 150 52 141 88C139 74 136 64 128 54C112 58 92 52 80 48C70 56 66 70 64 82Z" fill="${h2}"/><path d="M59 80C54 44 78 21 110 22C120 23 126 26 131 31C112 30 96 36 84 46C70 54 64 66 59 80Z" fill="${h1}"/><path d="M76 46C88 34 104 30 122 33C108 34 94 40 84 49Z" fill="${lit}" opacity=".35"/>`,
    quiff: `<path d="M61 84C54 56 60 34 78 22C100 8 140 14 142 42C144 58 142 74 139 86L134 66C124 58 104 56 82 52C70 58 66 70 64 80Z" fill="${h2}"/><path d="M61 76C56 50 64 34 80 24C96 14 118 16 130 24C110 24 92 34 84 48C70 54 66 64 61 76Z" fill="${h1}"/>`,
    fringe: `<path d="M58 90C48 44 72 20 104 20C138 20 152 48 142 92C138 82 137 74 134 68L126 76L118 66L108 77L98 65L88 77L78 66L68 78C65 82 63 86 62 90Z" fill="${h2}"/><path d="M58 84C52 46 74 23 104 22C112 22 118 24 123 27C104 30 84 44 78 66L68 78C64 80 61 82 58 84Z" fill="${h1}"/>`,
    buzz: `<path d="M61 80C57 46 78 32 102 32C128 32 143 48 139 80C137 68 132 61 124 58C106 55 86 55 76 58C68 62 64 70 61 80Z" fill="${h2}"/><path d="M61 78C58 48 78 34 102 34C108 34 113 35 117 37C98 42 80 50 72 60C66 66 63 72 61 78Z" fill="${h1}"/>`,
    fade: `<path d="M62 82C57 48 72 27 102 26C132 27 144 48 139 82C137 72 135 66 132 60L128 56C110 53 90 53 74 56L69 60C66 66 64 72 62 82Z" fill="${h2}" /><path d="M66 60C62 42 76 28 102 27C110 27 116 29 120 31C102 36 84 44 74 56Z" fill="${h1}"/><path d="M61 90C60 74 63 64 69 59L70 68C66 74 64 82 63 92Z" fill="${h2}" opacity=".5"/>`,
    bald: `<path d="M74 52C80 42 92 38 104 39C94 42 84 48 78 58Z" fill="#fff" opacity=".45"/>`,
    afro: `<path d="M60 84C60 66 68 57 80 55C100 51 120 53 130 58C138 64 141 74 140 86C150 74 150 40 132 26C104 8 66 16 54 44C50 60 52 76 60 84Z" fill="${h2}"/><path d="M58 80C50 62 52 38 70 24C82 15 98 12 112 15C92 22 80 36 76 54C66 58 60 66 58 80Z" fill="${h1}"/>`,
    curls: dots([[66,60,12],[76,44,14],[92,33,14],[110,32,14],[126,40,14],[138,55,12],[141,72,9],[60,76,9],[120,54,11],[104,50,12],[88,53,11],[74,60,9],[134,66,9]], 12, h2) + dots([[64,62,8],[73,46,10],[88,35,10],[104,33,9],[86,51,7],[59,76,6],[72,60,5]], 8, h1),
    locs: `<path d="M58 88C50 44 74 20 104 20C138 20 152 50 143 90L138 72C132 60 122 56 112 57L104 48L96 57C82 56 70 60 65 74Z" fill="${h2}"/>` + [[60,54,70,30],[70,54,84,24],[82,54,96,23],[94,53,106,24]].map(q => `<path d="M${q[0]} ${q[1]}C${q[0]} ${q[1] - 14} ${q[2] - 4} ${q[3] + 4} ${q[2]} ${q[3]}" stroke="${h1}" stroke-width="6" stroke-linecap="round" fill="none"/>`).join('') + `<path d="M55 78C50 104 51 130 55 150" stroke="${h1}" stroke-width="7" stroke-linecap="round" fill="none"/>`,
    curtain: `<path d="M58 112C46 60 66 22 102 22C140 22 156 62 143 112C143 88 138 66 112 46C108 42 104 42 101 46C78 60 66 82 64 106Z" fill="${h2}"/><path d="M57 106C48 62 66 25 100 24C104 24 106 26 104 32C98 44 80 56 72 72C66 84 64 94 63 106Z" fill="${h1}"/>`,
    band: `<path d="M58 88C48 44 70 20 102 20C138 20 152 48 142 90C140 74 134 60 122 52C106 46 86 48 74 56C66 64 64 76 62 88Z" fill="${h2}"/><path d="M58 82C52 46 72 23 102 23C108 23 113 24 117 26C98 32 82 42 74 54C66 62 62 72 58 82Z" fill="${h1}"/><path d="M60 68C80 50 122 48 140 66L140 75C120 57 82 59 61 78Z" fill="${k.a === '#FFFFFF' ? '#14261C' : k.a}"/>`,
    bun: `<path d="M60 84C54 46 74 28 104 28C134 28 148 50 140 84C137 70 132 60 122 54C108 50 88 50 76 56C67 62 63 72 60 84Z" fill="${h2}"/><path d="M60 80C56 48 76 30 104 30C110 30 115 31 119 33C100 38 82 46 74 57C66 62 62 70 60 80Z" fill="${h1}"/>`,
  }[P.cut] || '';
  const beardPath = `M${99 - J - 3} 112C${99 - J} 134 ${96 - C - 7} ${cy + 3} 97 ${cy + 5}C${100 + C + 8} ${cy + 3} ${100 + J + 1} 134 ${100 + J + 4} 112C${100 + J - 5} 120 ${100 + J - 9} 122 114 122C106 119 100 120 95 122C90 120 84 119 78 122C72 122 ${99 - J + 5} 120 ${99 - J - 3} 112Z`;
  const [b1, b2] = P.hair === 'bleach' ? HAIR.black : [h1, h2];
  const beard = !P.beard ? '' : P.beard === 'stubble' ? `<path d="${beardPath}" fill="${b2}" opacity=".26"/>`
    : P.beard === 'full' ? `<path d="${beardPath}" fill="${b2}"/><path d="M${99 - J - 3} 112C${99 - J} 134 ${96 - C - 7} ${cy + 3} 97 ${cy + 5}C92 146 82 140 78 122C72 122 ${99 - J + 5} 120 ${99 - J - 3} 112Z" fill="${b1}"/>`
    : P.beard === 'goatee' ? `<path d="M77 124C82 119 108 119 113 124C113 134 110 ${cy} 97 ${cy + 4}C84 ${cy} 77 136 77 124Z" fill="${b2}"/>`
    : `<path d="M76 129C80 120 90 119 95 122C100 119 110 120 114 129C106 126 100 127 95 127C90 127 84 126 76 129Z" fill="${b2}"/>`;
  const mouthBed = P.beard === 'full' || P.beard === 'goatee' ? `<path d="M82 131C88 126 102 126 108 131C103 138 87 138 82 131Z" fill="${base}"/>` : '';
  const collar = `<path d="M62 170L98 212L138 170L130 161L98 188L70 161Z" fill="${k.trim}"/><path d="M98 188L130 161L138 170L98 212Z" fill="#000" opacity=".14"/>`;
  const num = o.num != null ? `<text x="150" y="214" font-family="'DIN Condensed','Roboto Condensed','Arial Narrow',sans-serif" font-weight="700" font-size="26" fill="${k.trim}" text-anchor="middle">${o.num}</text>` : '';
  const bg = o.bg === false ? '' : `<rect x="-60" y="-60" width="320" height="340" fill="${k.bg}"/><path d="M-60 280L-60 150L200 -60L260 -60L260 280Z" fill="${k.bg2}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" class="pic" viewBox="${o.headOnly ? '30 0 140 180' : o.crop || '14 4 172 200'}"${o.at ? ` x="${o.at[0]}" y="${o.at[1]}" width="${o.at[2]}" height="${o.at[3]}"` : ''} preserveAspectRatio="xMidYMin slice" aria-hidden="true">
  <defs><clipPath id="${id}h"><path d="${head}"/></clipPath><clipPath id="${id}s"><path id="${id}b" d="M-14 250C-12 194 12 180 46 172L70 164L98 190L130 164L156 172C190 180 212 194 216 250Z"/></clipPath></defs>
  ${bg}${hairBack}
  ${o.headOnly ? '' : `  <path d="M70 118C71 146 68 158 48 170L98 200L152 170C132 158 128 146 129 116Z" fill="${shade}"/><path d="M70 124C71 146 68 158 48 170L84 186C80 170 80 152 78 138Z" fill="${base}"/>
  <g transform="translate(0 -9)"><path d="M-14 250C-12 194 12 180 46 172L70 164L98 190L130 164L156 172C190 180 212 194 216 250Z" fill="${k.a}"/>
  <g clip-path="url(#${id}s)"><path d="M98 188L130 160L226 166L226 256L112 256C104 226 102 204 98 188Z" fill="${k.b}"/><path d="M28 230C30 212 32 202 40 190" stroke="${k.b}" stroke-width="3" fill="none"/>${k.trim ? `<path d="M46 172C24 178 2 187 -9 209" stroke="${k.trim}" stroke-width="4" fill="none" opacity=".9"/><path d="M156 172C178 178 200 187 211 209" stroke="${k.trim}" stroke-width="4" fill="none" opacity=".55"/>` : ''}</g>
  ${collar}</g>
`}
  <path d="M63 88C53 82 50 94 54 104C57 113 63 116 67 112Z" fill="${base}"/><path d="M62 93C57 92 57 102 63 106Z" fill="${shade}"/>
  <path d="M137 88C147 82 150 94 146 104C143 113 137 116 133 112Z" fill="${shade}"/>
  <path d="${head}" fill="${base}"/>
  <g clip-path="url(#${id}h)">
    <path d="M56 40L82 40C70 60 69 84 72 104C74 122 80 140 90 ${cy + 4}L50 ${cy + 4}Z" fill="${lit}"/>
    <path d="M72 100C78 106 86 107 90 104C88 112 80 116 74 112Z" fill="${lit}"/>
    <path d="${shadeEdge}" fill="${shade}"/>
    <path d="M109 101C116 106 126 105 131 101C131 112 124 121 116 124C114 116 111 108 109 101Z" fill="${base}"/>
    <path d="M66 89C72 84 84 84 90 90C86 91 72 91 66 89Z" fill="${shade}" opacity=".6"/><path d="M101 90C108 84 122 84 128 90C120 92 108 92 101 90Z" fill="${deep}" opacity=".45"/>
    ${beard}${mouthBed}
  </g>
  ${eye(fx - 17, false)}${eye(fx + 21, true)}${brow(fx - 17, 1)}${brow(fx + 21, -1)}
  <path d="M93 92C91 104 88 111 86 116C88 121 93 121 96 122C101 122 105 121 106 117" fill="none" stroke="${deep}" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>
  <path d="M91 119.500C94 118 98 118.500 100 120.500C97 122.500 93 122.500 91 119.500Z" fill="${deep}" opacity=".8"/>
  <path d="M90 96C89 104 87.500 109 88 113C90 114 92 113 92.500 110C93 104 92.500 99 92.500 95Z" fill="${lit}" opacity=".9"/>
  ${mouth}${hairFront}${num}</svg>`;
}

/* ---------- men on the pitch: a high camera, so you see the whole man ---------- */
/* Joints in a 100-high figure, feet at 0,0. sh = shoulders, hp = hips, a = arms (elbow, hand), l = legs (knee, foot). First arm and leg are nearer the light. */
const POSE = {
  stand: { h: [0,-89], sh: [[-12,-76],[12,-76]], hp: [[-7,-46],[7,-46]], a: [[[-17,-60],[-16,-44]],[[17,-60],[16,-44]]], l: [[[-8,-25],[-9,-3]],[[8,-25],[9,-3]]] },
  run:   { h: [7,-89], sh: [[-8,-76],[14,-75]], hp: [[-6,-46],[7,-46]], a: [[[-20,-64],[-24,-49]],[[21,-60],[30,-68]]], l: [[[-7,-26],[-25,-17]],[[19,-34],[20,-11]]] },
  run2:  { h: [7,-88], sh: [[-9,-75],[13,-76]], hp: [[-6,-46],[7,-46]], a: [[[-12,-58],[2,-54]],[[22,-64],[17,-49]]], l: [[[4,-27],[14,-5]],[[4,-25],[-15,-10]]] },
  shoot: { h: [-5,-88], sh: [[-15,-74],[7,-77]], hp: [[-7,-46],[6,-46]], a: [[[-29,-70],[-40,-78]],[[17,-62],[25,-52]]], l: [[[-8,-24],[-10,-2]],[[21,-36],[38,-26]]] },
  arms:  { h: [0,-90], sh: [[-12,-77],[12,-77]], hp: [[-7,-46],[7,-46]], a: [[[-25,-92],[-27,-112]],[[25,-92],[27,-112]]], l: [[[-10,-25],[-13,-3]],[[9,-25],[13,-3]]] },
  sad:   { h: [1,-86], sh: [[-12,-75],[12,-75]], hp: [[-7,-46],[7,-46]], a: [[[-20,-61],[-10,-49]],[[20,-61],[10,-49]]], l: [[[-8,-25],[-9,-3]],[[8,-25],[10,-3]]] },
  dive:  { h: [28,-46], sh: [[14,-52],[17,-31]], hp: [[-15,-43],[-13,-29]], a: [[[34,-62],[52,-62]],[[36,-34],[54,-44]]], l: [[[-34,-46],[-50,-36]],[[-34,-26],[-52,-20]]] },
  slide: { h: [-24,-50], sh: [[-26,-36],[-10,-42]], hp: [[-6,-16],[4,-20]], a: [[[-38,-22],[-40,-6]],[[2,-46],[12,-54]]], l: [[[14,-8],[34,-5]],[[8,-26],[24,-9]]] },
};
const J = p => `${p[0]} ${p[1]}`;
/* flat black figure, for shadows and signs */
function silhouette(pose, fill) { const P = POSE[pose]; return `<g stroke="${fill}" fill="${fill}" stroke-linecap="round" stroke-linejoin="round"><path d="M${J(P.sh[0])}L${J(P.sh[1])}L${J(P.hp[1])}L${J(P.hp[0])}Z" stroke-width="7"/><g fill="none" stroke-width="7">${P.a.map((q, i) => `<path d="M${J(P.sh[i])}L${J(q[0])}L${J(q[1])}"/>`).join('')}${P.l.map((q, i) => `<path stroke-width="9" d="M${J(P.hp[i])}L${J(q[0])}L${J(q[1])}"/>`).join('')}</g></g><circle cx="${P.h[0]}" cy="${P.h[1]}" r="8" fill="${fill}"/>`; }

/* man(): x,y = his feet, in px. s = size (he is 2.3 x s tall). dir = way he faces, 0 up the pitch, 90 right, 180 to us.
   From s = 34 he gets his own drawn face. label, tag: name plate under the feet. ring: he has the ball. yards: open grass round him. */
function man(o) {
  const { x, y, s = 24, dir = 0, pose = 'run', kit = 'you', num, label, tag, ring, dim, yards = 0, noshade } = o, k = KIT[kit], u = s * 2.3 / 100, p = POSE[pose];
  const P = o.who ? face(o.who) : {}, sk = SKIN[P.skin || o.skin || 'b'], hr = P.cut === 'bald' ? [sk[1], sk[2]] : HAIR[P.hair || o.hair || 'black'];
  const d = ((dir % 360) + 360) % 360, left = d > 180 && d < 350, back = d < 60 || d > 300, close = s >= 34, gk = kit.startsWith('gk'), mine = !kit.includes('rival');
  const shorts = gk ? [k.trim, k.trim] : mine ? ['#FFFFFF', '#CFD6D2'] : ['#143396', '#0E246E'], sock = gk ? [k.a, k.b] : mine ? [k.a, k.b] : ['#FFFFFF', '#C9D3EE'];
  const mid = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], ln = (a, b, w, c) => `<path d="M${J(a)}L${J(b)}" stroke="${c}" stroke-width="${w}"/>`;
  const leg = i => { const [kn, ft] = p.l[i], h = p.hp[i]; return ln(h, kn, 9.5, sk[i ? 2 : 1]) + ln(h, mid(h, kn, .62), 12.5, shorts[i]) + ln(mid(kn, ft, .22), ft, 7.4, sock[i]) + `<path d="M${n1(ft[0] - 1.5)} ${n1(ft[1] + .5)}l5.500 0" stroke="#15120F" stroke-width="6.500"/>`; };
  const arm = i => { const [el, hd] = p.a[i], h = p.sh[i], sl = gk ? 1 : .8; return ln(el, hd, 5.4, gk ? (i ? k.b : k.a) : sk[i ? 2 : 1]) + ln(h, el, 6.4, sk[i ? 2 : 1]) + ln(h, mid(h, el, sl), 9, i ? k.b : k.a) + (gk ? `<circle cx="${hd[0]}" cy="${hd[1]}" r="5" fill="${k.trim}" stroke="none"/>` : `<circle cx="${hd[0]}" cy="${hd[1]}" r="3.200" fill="${sk[i ? 2 : 1]}" stroke="none"/>`); };
  const T = `M${J(p.sh[0])}L${J(p.sh[1])}L${J(p.hp[1])}L${J(p.hp[0])}Z`, tm = mid(p.sh[0], p.sh[1], .58), hm = mid(p.hp[0], p.hp[1], .58);
  const torso = `<path d="${T}" fill="${k.a}" stroke="${k.a}" stroke-width="8"/><path d="M${J(tm)}L${J(p.sh[1])}L${J(p.hp[1])}L${J(hm)}Z" fill="${k.b}" stroke="${k.b}" stroke-width="8"/><path d="M${J(tm)}L${J(hm)}" stroke="${k.a}" stroke-width="3"/>`;
  const no = num != null || back ? '' : '';
  const [hx, hy] = p.h, tilt = pose === 'dive' ? 62 : pose === 'slide' ? -24 : 0;
  const head = close ? portrait(o.who || { skin: 'b', cut: 'crop', hair: 'black', jaw: 31, chin: 13, len: 0, brow: 1 }, { bg: false, headOnly: true, mood: o.mood || (pose === 'arms' ? 'roar' : pose === 'sad' ? 'grim' : null), at: [hx - 14, hy - 17, 28, 36] })
    : `<path d="M${hx - 3} ${hy + 6}L${hx + 3} ${hy + 6}L${hx + 3} ${hy + 14}L${hx - 3} ${hy + 14}Z" fill="${sk[2]}"/><circle cx="${hx}" cy="${hy}" r="8" fill="${back ? hr[0] : sk[1]}"/><path d="M${hx + 1.5} ${hy - 7.800}A8 8 0 0 1 ${hx + 1.5} ${hy + 7.800}C${hx + 4} ${hy + 3} ${hx + 4} ${hy - 3} ${hx + 1.5} ${hy - 7.800}Z" fill="${back ? hr[1] : sk[2]}"/>${back ? '' : `<path d="M${hx - 8.200} ${hy + .5}A8.200 8.400 0 0 1 ${hx + 8.200} ${hy + .5}C${hx + 6} ${hy - 4} ${hx - 5} ${hy - 4} ${hx - 8.200} ${hy + .5}Z" fill="${hr[0]}"/>`}`;
  const rim = mine ? '#FFFFFF' : '#0A1F66', under = `<g stroke="${rim}" fill="${rim}" stroke-linecap="round" stroke-linejoin="round"><path d="${T}" stroke-width="13"/><g fill="none">${p.a.map((q, i) => `<path stroke-width="${i || 1 ? 12 : 12}" d="M${J(p.sh[i])}L${J(q[0])}L${J(q[1])}"/>`).join('')}${p.l.map((q, i) => `<path stroke-width="14" d="M${J(p.hp[i])}L${J(q[0])}L${J(q[1])}"/>`).join('')}</g></g>${close ? '' : `<circle cx="${hx}" cy="${hy}" r="10.500" fill="${rim}"/>`}`;
  const headT = tilt ? `<g transform="rotate(${tilt} ${hx} ${hy})">${head}</g>` : head;
  const sc = n1(u * 1000) / 1000, body = `<g transform="translate(${n1(x)} ${n1(y)}) scale(${left ? -sc : sc} ${sc})">${under}<g fill="none" stroke-linecap="round" stroke-linejoin="round">${leg(1)}${arm(1)}${leg(0)}${torso}${back && !close ? '' : ''}${arm(0)}</g>${headT}</g>`;
  const sh = noshade ? '' : `<g transform="translate(${n1(x)} ${n1(y)}) matrix(${left ? -sc : sc} 0 ${n1(-u * .62 * 1000) / 1000 * -1 * -1} ${n1(u * .34 * 1000) / 1000} 0 0)" opacity=".17">${silhouette(pose, '#0B2A14')}</g>`;
  const r = (yards ? `<ellipse cx="${n1(x)}" cy="${n1(y - s * .15)}" rx="${n1(s * (1.1 + yards * .75))}" ry="${n1(s * (.62 + yards * .42))}" fill="#D8F58A" opacity=".55"/><ellipse cx="${n1(x)}" cy="${n1(y - s * .15)}" rx="${n1(s * (1.1 + yards * .75))}" ry="${n1(s * (.62 + yards * .42))}" fill="none" stroke="#fff" stroke-width="2.500" stroke-dasharray="5 5"/>` : '') + (ring ? `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(s * .72)}" ry="${n1(s * .36)}" fill="#fff" opacity=".4"/><ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(s * .72)}" ry="${n1(s * .36)}" fill="none" stroke="#fff" stroke-width="3"/>` : '');
  const pl = label ? plate(x, o.above ? y - s * 2.45 - 22 : y + s * .3 + 2, label, kit, tag) : '';
  if (o.part) return { sh: r + sh, body, plate: pl, y };
  return `<g class="man"${dim ? ' opacity=".55"' : ''}>${r}${sh}${body}${pl}</g>`;
}
/* squad(): many men. Shadows first, then men from far to near, then name plates. */
function squad(list) { const p = list.map(o => man({ ...o, part: 1 })).sort((a, b) => a.y - b.y); return `<g>${p.map(q => q.sh).join('')}</g><g>${p.map(q => q.body).join('')}</g><g>${p.map(q => q.plate).join('')}</g>`; }
/* plate(): name label. Width is estimated from the text so it never clips. */
function plate(x, y, text, kit = 'you', tag, size = 14) {
  const k = KIT[kit], tw = n1(text.length * size * .47 + 12), gw = tag != null ? n1(String(tag).length * size * .52 + 12) : 0, w = tw + gw, x0 = n1(x - w / 2), h = size + 6;
  return `<g class="plate" font-family="'Avenir Next Condensed','Roboto Condensed','Arial Narrow',sans-serif" font-weight="700" font-size="${size}"><rect x="${x0}" y="${n1(y)}" width="${w}" height="${h}" rx="3" fill="#FFFFFF"/>${gw ? `<path d="M${x0 + 3} ${n1(y)}h${gw - 3}v${h}h${-(gw - 3)}a3 3 0 0 1 -3 -3v${-(h - 6)}a3 3 0 0 1 3 -3z" fill="${k.a}"/><text x="${n1(x0 + gw / 2)}" y="${n1(y + h - 5.500)}" fill="${kit === 'you' ? '#14261C' : k.ink}" text-anchor="middle">${tag}</text>` : ''}<text x="${n1(x0 + gw + tw / 2)}" y="${n1(y + h - 5.500)}" fill="#14261C" text-anchor="middle">${text}</text></g>`;
}
function ball(x, y, r = 5, h = 0) { // h = height off the grass in px: the shadow slides away
  return `<ellipse cx="${n1(x + 3 + h * .9)}" cy="${n1(y - 1 - h * .35)}" rx="${n1(r * 1.25)}" ry="${n1(r * .8)}" fill="#12301A" opacity=".5"/><g transform="translate(${n1(x)} ${n1(y - h * .15)}) scale(${n1((r + h * .06) * 10) / 100})"><circle r="10" fill="#fff"/><path d="M3 -9.500A10 10 0 0 1 3 9.500C7 4 7 -4 3 -9.500Z" fill="#B9C4BE"/><path d="M0 -4L4 -1L2.500 4L-2.500 4L-4 -1Z" fill="#14261C"/><path d="M0 -10L2 -7.500L-2 -7.500ZM9.500 -3L7 -1L8 3ZM-9.500 -3L-7 -1L-8 3ZM6 8L4 6.500L6.500 5ZM-6 8L-4 6.500L-6.500 5Z" fill="#14261C"/></g>`;
}
/* pitch(): real 68 x 105 m markings. (cx, cy) = metres shown at the middle, m = px per metre. cy 0 = goal line at the top. */
function pitch(o) {
  const { W = 375, H = 400, cx = 34, cy = 26, m = 5.5, inner = '', soft } = o, X = v => n1(W / 2 + (v - cx) * m), Y = v => n1(H / 2 + (v - cy) * m), id = 'g' + (++uid);
  let st = ''; const sw = 5.25; for (let i = -4; i < 25; i++) if (i % 2 === 0) { const y = Y(i * sw), h = sw * m; if (y < H && y + h > 0) st += `<rect x="0" y="${y}" width="${W}" height="${n1(h)}" fill="#66A03C"/>`; }
  const w = Math.max(2, m * .3), box = (a, b, c, d) => `<rect x="${X(a)}" y="${Y(b)}" width="${n1((c - a) * m)}" height="${n1((d - b) * m)}"/>`;
  const net = (y0, y1) => { let s = `<rect x="${X(30.34)}" y="${Math.min(Y(y0), Y(y1))}" width="${n1(7.32 * m)}" height="${n1(Math.abs(y1 - y0) * m)}" fill="#fff" opacity=".22"/><g stroke="#fff" stroke-width=".8" opacity=".7">`; for (let i = 0; i <= 8; i++) s += `<path d="M${X(30.34 + i * .915)} ${Y(y0)}V${Y(y1)}"/>`; for (let i = 0; i <= 3; i++) s += `<path d="M${X(30.34)} ${Y(y0 + (y1 - y0) * i / 3)}H${X(37.66)}"/>`; return s + `</g><path d="M${X(30.34)} ${Y(y0)}H${X(37.66)}" stroke="#fff" stroke-width="${w * 1.6}"/>`; };
  return `<svg class="pitch" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1=".7" x2="1" y2=".3"><stop offset="0" stop-color="#FFE98A" stop-opacity=".30"/><stop offset=".5" stop-color="#FFE98A" stop-opacity=".06"/><stop offset="1" stop-color="#0D3B2A" stop-opacity=".28"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="#588F34"/>${st}<rect width="${W}" height="${H}" fill="url(#${id})"/>
  <g fill="none" stroke="#FFFDF2" stroke-width="${n1(w)}" opacity="${soft ? .55 : .92}">${box(0, 0, 68, 105)}<path d="M${X(0)} ${Y(52.5)}H${X(68)}"/><circle cx="${X(34)}" cy="${Y(52.5)}" r="${n1(9.15 * m)}"/>${box(13.84, 0, 54.16, 16.5)}${box(24.84, 0, 43.16, 5.5)}${box(13.84, 88.5, 54.16, 105)}${box(24.84, 99.5, 43.16, 105)}<path d="M${X(26.7)} ${Y(16.5)}A${9.15 * m} ${9.15 * m} 0 0 0 ${X(41.3)} ${Y(16.5)}M${X(26.7)} ${Y(88.5)}A${9.15 * m} ${9.15 * m} 0 0 1 ${X(41.3)} ${Y(88.5)}"/></g>
  <g fill="#FFFDF2">${[11, 52.5, 94].map(v => `<circle cx="${X(34)}" cy="${Y(v)}" r="${n1(w * .9)}"/>`).join('')}</g>${net(0, -2.4)}${net(105, 107.4)}
  ${typeof inner === 'function' ? inner(X, Y, m) : inner}</svg>`;
}
/* lane(): a run or pass painted on the grass. kind: pass (solid) | run (dashed) | shot (thick) */
function lane(pts, o = {}) {
  const { color = '#fff', w = 5, dash, head = 11, op = 1 } = o, [a, c, b] = pts.length === 3 ? pts : [pts[0], [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2], pts[1]];
  const t = Math.atan2(b[1] - c[1], b[0] - c[0]), bx = b[0] - Math.cos(t) * head, by = b[1] - Math.sin(t) * head, q = (d, r) => `${n1(b[0] + Math.cos(t + d) * r)} ${n1(b[1] + Math.sin(t + d) * r)}`;
  return `<g opacity="${op}"><path d="M${n1(a[0])} ${n1(a[1])}Q${n1(c[0])} ${n1(c[1])} ${n1(bx)} ${n1(by)}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="${dash ? 'butt' : 'round'}"${dash ? ` stroke-dasharray="${dash}"` : ''}/><path d="M${n1(b[0])} ${n1(b[1])}L${q(2.6, head * 1.7)}L${q(-2.6, head * 1.7)}Z" fill="${color}"/></g>`;
}

/* ---------- the goal from the spot ---------- */
/* goal(): front view. gx, gy, gw, gh = the goal mouth in px inside W x H. */
function goal(o) {
  const { W = 375, H = 380, gx = 14, gy = 40, gw = 347, gh = 208, inner = '', spot = true } = o, id = 'n' + (++uid), g = gy + gh;
  let net = ''; for (let i = 1; i < 22; i++) net += `<path d="M${n1(gx + gw * i / 22)} ${gy}L${n1(gx + 16 + (gw - 32) * i / 22)} ${g - 8}"/>`; for (let i = 1; i < 13; i++) net += `<path d="M${gx} ${n1(gy + gh * i / 13)}H${gx + gw}"/>`;
  return `<svg class="goalview" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFE98A" stop-opacity=".45"/><stop offset=".6" stop-color="#FFE98A" stop-opacity="0"/><stop offset="1" stop-color="#0D3B2A" stop-opacity=".3"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="#2C6153"/><path d="M0 0H${W}V${gy + 30}L0 ${gy + 86}Z" fill="#3F7C69"/><rect y="${g - 26}" width="${W}" height="26" fill="#1C4539"/>
  <g stroke="#fff" stroke-width="1" opacity=".42">${net}</g>
  <rect y="${g}" width="${W}" height="${H - g}" fill="#588F34"/><rect y="${g + 18}" width="${W}" height="${n1((H - g) * .3)}" fill="#66A03C"/><rect y="${n1(g + 18 + (H - g) * .62)}" width="${W}" height="${H}" fill="#66A03C"/><rect y="${g}" width="${W}" height="${H - g}" fill="url(#${id})"/>
  <path d="M0 ${g + 2.500}H${W}" stroke="#FFFDF2" stroke-width="5"/>
  <path d="M${gx + gw} ${g}L${gx + gw + 60} ${g + 26}" stroke="#12301A" stroke-width="7" opacity=".4"/><path d="M${gx} ${g}L${gx + 96} ${g + 40}" stroke="#12301A" stroke-width="7" opacity=".4"/>
  <path d="M${gx} ${g + 2}V${gy}H${gx + gw}V${g + 2}" fill="none" stroke="#fff" stroke-width="9" stroke-linejoin="round"/><path d="M${gx + 3.500} ${g + 2}V${gy + 4}M${gx + gw + 3} ${g + 2}V${gy}M${gx} ${gy + 3.500}H${gx + gw}" stroke="#B9C4BE" stroke-width="3" fill="none"/>
  ${spot ? `<ellipse cx="${W / 2}" cy="${H - 26}" rx="9" ry="3.500" fill="#FFFDF2"/>${ball(W / 2, H - 38, 13)}` : ''}${inner}</svg>`;
}
/* keeper(): full stretch. (x, y) = where the hands are, side = -1 dives left, 1 right, 0 straight up. s = size (1 = 190 px long). */
function keeper(o) {
  const { x, y, side = 1, s = 1, who = 'Bakker', kit = 'gkyou', lean = 28, miss } = o, k = KIT[kit], P = face(who), sk = SKIN[P.skin], line = (d, w, c) => `<path d="${d}" stroke="${c}" stroke-width="${w}"/>`;
  const glove = (gx, gy, r) => `<g transform="translate(${gx} ${gy}) rotate(${r})"><path d="M-11 10L-13 -8C-13 -15 -7 -17 -5 -11C-5 -20 2 -22 3 -13C5 -21 12 -18 11 -10C14 -15 19 -11 16 -5L12 10Z" fill="${k.trim}"/><path d="M3 -13C5 -21 12 -18 11 -10C14 -15 19 -11 16 -5L12 10L2 10Z" fill="#000" opacity=".2"/></g>`;
  // drawn upright, arms overhead, then turned
  const b = `<g stroke-linecap="round" stroke-linejoin="round" fill="none">
   ${line('M-9 62L-16 100L-30 134', 19, sk[1])}${line('M-17 104L-31 136', 19, k.a)}${line('M9 62L22 92L16 132', 19, sk[2])}${line('M22 98L16 134', 19, k.b)}<path d="M-34 140l-9 9M15 139l8 9" stroke="#15120F" stroke-width="15"/>
   ${line('M-17 4L-27 -34L-14 -70', 17, k.a)}${line('M17 4L28 -32L16 -68', 17, k.b)}</g>
   <path d="M-24 0C-14 -9 14 -9 24 0C24 24 21 44 21 58L-21 58C-21 44 -24 24 -24 0Z" fill="${k.a}"/><path d="M4 -7C14 -7 20 -4 24 0C24 24 21 44 21 58L2 58C10 38 10 12 4 -7Z" fill="${k.b}"/>
   <path d="M-22 52L22 52L25 82L3 82L0 70L-3 82L-25 82Z" fill="${k.trim}"/><path d="M2 52L22 52L25 82L3 82L0 70Z" fill="#000" opacity=".2"/>
   ${portrait(who, { bg: false, headOnly: true, at: [-29, -66, 58, 74], mood: o.mood })}${glove(-12, -84, -6)}${glove(15, -82, 8)}`;
  const a = side * (90 - lean), dy = 84 * s, rad = a * Math.PI / 180, px = x - Math.sin(rad) * dy, py = y + Math.cos(rad) * dy;
  return `<g class="keeper"><g transform="translate(${n1(px)} ${n1(py)}) rotate(${a}) scale(${s})">${b}</g></g>`;
}
/* small signs, 24 x 24, currentColor */
const ICON = {
  glove: 'M7 21L6 11.500C5.800 9.800 8 9.500 8.300 11L8.500 5.500C8.500 3.800 10.700 3.800 10.800 5.500L11 4C11.200 2.400 13.300 2.500 13.300 4.200L13.400 5.200C13.700 3.800 15.700 4 15.700 5.600L15.700 10L17 8.600C18.200 7.500 19.700 8.800 18.900 10.200L16.800 14.500L16.500 21Z',
  star: 'M12 2.500L14.900 8.800L21.700 9.600L16.700 14.300L18 21.100L12 17.700L6 21.100L7.300 14.300L2.300 9.600L9.100 8.800Z',
  ball: 'M12 2A10 10 0 1 0 12 22A10 10 0 1 0 12 2ZM12 7.500L16 10.400L14.500 15.200L9.500 15.200L8 10.400Z',
  right: 'M20 12L11 20V15H4V9H11V4Z', up: 'M12 4L20 13H15V20H9V13H4Z', down: 'M12 20L4 11H9V4H15V11H20Z', lock: 'M7 10V7.500A5 5 0 0 1 17 7.500V10H18.500V20H5.500V10ZM9.500 10H14.500V7.500A2.500 2.500 0 0 0 9.500 7.500Z',
  tick: 'M4 12.500L9.500 18L20 6.500', x: 'M6 6L18 18M18 6L6 18',
};
const icon = (n, s = 20) => ['tick', 'x'].includes(n) ? `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24"><path d="${ICON[n]}" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>` : `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24"><path d="${ICON[n]}" fill="currentColor" fill-rule="evenodd"/></svg>`;
/* legs(): his strength over the spells to come, as falling steps */
function legs(start, drop, n = 6, W = 96, H = 44) { let s = ''; const bw = W / n; for (let i = 0; i < n; i++) { const v = start - drop * i, h = Math.max(5, (v - 52) / 36 * H); s += `<rect x="${n1(i * bw + 1)}" y="${n1(H - h)}" width="${n1(bw - 2)}" height="${n1(h)}" rx="1.500" fill="#14261C" opacity="${n1(1 - i * .09)}"/>`; } return `<svg class="legs" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${s}</svg>`; }
export const Draw = { squad, goal, keeper, icon, ICON, legs, face, pitch, man, ball, lane, plate, silhouette, POSE, portrait, CAST, KIT, SKIN, HAIR, n1, next: () => ++uid };
