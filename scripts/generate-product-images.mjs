import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { SEED_PRODUCTS } from '../server/seed/products.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const outputDir = path.resolve(__dirname, '..', 'public', 'products')
fs.mkdirSync(outputDir, { recursive: true })

const esc = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

const BASE_DEFS = `
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="__C1__"/>
    <stop offset="1" stop-color="__C2__"/>
  </linearGradient>
  <radialGradient id="glow" cx="0.5" cy="0.26" r="0.68">
    <stop offset="0" stop-color="#ffffff" stop-opacity=".42"/>
    <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="plastic" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#e4e9f5"/>
    <stop offset=".32" stop-color="#ffffff"/>
    <stop offset=".72" stop-color="#dce2ef"/>
    <stop offset="1" stop-color="#f7f9ff"/>
  </linearGradient>
  <linearGradient id="dark" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#0d1220"/>
    <stop offset=".42" stop-color="#2c344c"/>
    <stop offset="1" stop-color="#101522"/>
  </linearGradient>
  <linearGradient id="metal" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#f7f9fd"/>
    <stop offset=".42" stop-color="#a7b1c7"/>
    <stop offset=".6" stop-color="#e8ecf5"/>
    <stop offset="1" stop-color="#7a8499"/>
  </linearGradient>
  <linearGradient id="metalH" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#7b859a"/>
    <stop offset=".3" stop-color="#f5f7fb"/>
    <stop offset=".62" stop-color="#a9b3c7"/>
    <stop offset="1" stop-color="#697388"/>
  </linearGradient>
  <linearGradient id="shine" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffffff" stop-opacity=".5"/>
    <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="plate" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#353c52"/>
    <stop offset=".5" stop-color="#161b2b"/>
    <stop offset="1" stop-color="#2a3145"/>
  </linearGradient>
`

function shell(product, inner, extraDefs = '') {
  const defs = BASE_DEFS.replace('__C1__', product.color).replace(
    '__C2__',
    product.color2,
  )
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500">
<defs>${defs}${extraDefs}</defs>
<rect width="800" height="500" fill="url(#bg)"/>
<rect width="800" height="500" fill="url(#glow)"/>
<g fill="#ffffff" opacity=".14">
  <circle cx="92" cy="88" r="48"/>
  <circle cx="706" cy="112" r="62"/>
  <circle cx="640" cy="382" r="26"/>
  <circle cx="142" cy="392" r="20"/>
  <circle cx="470" cy="64" r="16"/>
</g>
<ellipse cx="400" cy="452" rx="270" ry="30" fill="#050814" opacity=".26"/>
${inner}
</svg>
`
}

function jar(product, options = {}) {
  const {
    brand,
    label,
    sub,
    width = 232,
    height = 244,
    cx = 400,
    top = 168,
    accent = product.color,
    motif = 'pill',
  } = options
  const x = cx - width / 2
  const y = top
  const lx = x + 22
  const lw = width - 44
  const ly = y + 60
  const lh = height - 96
  let motifSvg = ''
  if (motif === 'pill') {
    motifSvg = `<g transform="translate(${cx} ${ly + lh - 42}) rotate(-28)">
      <rect x="-31" y="-12" width="62" height="24" rx="12" fill="${accent}"/>
      <path d="M0 -12 A12 12 0 0 1 0 12" fill="${accent}" opacity=".55"/>
      <rect x="-31" y="-12" width="62" height="24" rx="12" fill="none" stroke="#fff" stroke-opacity=".6"/>
    </g>`
  } else if (motif === 'bolt') {
    motifSvg = `<path d="M${cx + 12} ${ly + lh - 66} L${cx - 20} ${ly + lh - 38} L${cx + 2} ${ly + lh - 38} L${cx - 12} ${ly + lh - 16} L${cx + 24} ${ly + lh - 48} L${cx + 2} ${ly + lh - 48} Z" fill="${accent}"/>`
  } else if (motif === 'drop') {
    motifSvg = `<path d="M${cx} ${ly + lh - 68} C${cx - 26} ${ly + lh - 46} ${cx - 24} ${ly + lh - 22} ${cx} ${ly + lh - 18} C${cx + 24} ${ly + lh - 22} ${cx + 26} ${ly + lh - 46} ${cx} ${ly + lh - 68} Z" fill="${accent}"/>`
  } else {
    motifSvg = `<circle cx="${cx}" cy="${ly + lh - 40}" r="20" fill="${accent}" opacity=".8"/>`
  }
  return `<g>
    <rect x="${x}" y="${y}" width="${width}" height="${height}" rx="36" fill="url(#plastic)"/>
    <rect x="${x + width * 0.62}" y="${y + 18}" width="${width * 0.28}" height="${height - 36}" rx="20" fill="#101728" opacity=".09"/>
    <rect x="${x + 16}" y="${y + 34}" width="16" height="${height - 66}" rx="8" fill="#ffffff" opacity=".6"/>
    <rect x="${x - 10}" y="${y - 44}" width="${width + 20}" height="62" rx="22" fill="url(#dark)"/>
    <rect x="${x - 4}" y="${y - 54}" width="${width + 8}" height="20" rx="10" fill="#3a425c"/>
    <rect x="${x + 8}" y="${y - 48}" width="${width * 0.4}" height="7" rx="4" fill="#ffffff" opacity=".18"/>
    <rect x="${lx}" y="${ly}" width="${lw}" height="${lh}" rx="20" fill="#ffffff" opacity=".95"/>
    <path d="M${lx} ${ly + 20} Q${lx} ${ly} ${lx + 20} ${ly} L${lx + lw - 20} ${ly} Q${lx + lw} ${ly} ${lx + lw} ${ly + 20} L${lx + lw} ${ly + 46} L${lx} ${ly + 46} Z" fill="${accent}"/>
    <rect x="${lx}" y="${ly + 40}" width="${lw}" height="6" fill="${accent}" opacity=".85"/>
    <text x="${cx}" y="${ly + 94}" text-anchor="middle" font-family="Arial, DejaVu Sans, sans-serif" font-size="13" font-weight="700" letter-spacing="2.2" fill="#6c7891">${esc(brand)}</text>
    <text x="${cx}" y="${ly + 129}" text-anchor="middle" font-family="Arial, DejaVu Sans, sans-serif" font-size="25" font-weight="800" fill="#121828">${esc(label)}</text>
    <text x="${cx}" y="${ly + 154}" text-anchor="middle" font-family="Arial, DejaVu Sans, sans-serif" font-size="12" fill="#64708a">${esc(sub)}</text>
    ${motifSvg}
    <rect x="${x + 14}" y="${y + 24}" width="${width - 28}" height="16" rx="8" fill="url(#shine)"/>
  </g>`
}

function bag(product) {
  return `<g>
    <path d="M286 160 Q286 138 310 138 L490 138 Q514 138 514 160 L534 402 Q536 446 490 448 L310 448 Q264 446 266 402 Z" fill="url(#plastic)"/>
    <path d="M286 160 L514 160 L520 236 Q400 258 280 236 Z" fill="${product.color}" opacity=".9"/>
    <rect x="292" y="130" width="216" height="26" rx="10" fill="#252c42"/>
    <g stroke="#ffffff" stroke-opacity=".65" stroke-width="3">
      <line x1="300" y1="130" x2="300" y2="156"/><line x1="320" y1="130" x2="320" y2="156"/>
      <line x1="340" y1="130" x2="340" y2="156"/><line x1="360" y1="130" x2="360" y2="156"/>
      <line x1="380" y1="130" x2="380" y2="156"/><line x1="400" y1="130" x2="400" y2="156"/>
      <line x1="420" y1="130" x2="420" y2="156"/><line x1="440" y1="130" x2="440" y2="156"/>
      <line x1="460" y1="130" x2="460" y2="156"/><line x1="480" y1="130" x2="480" y2="156"/>
      <line x1="500" y1="130" x2="500" y2="156"/>
    </g>
    <rect x="298" y="212" width="204" height="182" rx="22" fill="#ffffff" opacity=".94"/>
    <text x="400" y="264" text-anchor="middle" font-family="Arial, DejaVu Sans, sans-serif" font-size="13" font-weight="700" letter-spacing="2" fill="#6c7891">SPORTMIX</text>
    <text x="400" y="304" text-anchor="middle" font-family="Arial, DejaVu Sans, sans-serif" font-size="29" font-weight="800" fill="#121828">MASS UP</text>
    <text x="400" y="332" text-anchor="middle" font-family="Arial, DejaVu Sans, sans-serif" font-size="12" fill="#64708a">Гейнер · 1 кг</text>
    <rect x="336" y="348" width="128" height="12" rx="6" fill="${product.color}"/>
    <rect x="360" y="370" width="80" height="9" rx="4" fill="#d6dce9"/>
    <rect x="310" y="168" width="14" height="220" rx="7" fill="#ffffff" opacity=".5"/>
  </g>`
}

function bottle(product, { amber = false, label, sub }) {
  const bodyFill = amber
    ? 'url(#amber)'
    : 'url(#plastic)'
  return `<g>
    <rect x="326" y="196" width="148" height="230" rx="28" fill="${bodyFill}"/>
    <rect x="342" y="160" width="116" height="58" rx="16" fill="url(#dark)"/>
    <rect x="348" y="152" width="104" height="18" rx="9" fill="#3a425c"/>
    <rect x="336" y="246" width="128" height="128" rx="14" fill="#ffffff" opacity=".96"/>
    <rect x="336" y="246" width="128" height="30" rx="14" fill="${product.color}"/>
    <text x="400" y="306" text-anchor="middle" font-family="Arial, DejaVu Sans, sans-serif" font-size="11.5" font-weight="700" letter-spacing="1.5" fill="#6c7891">${esc(product.brand)}</text>
    <text x="400" y="332" text-anchor="middle" font-family="Arial, DejaVu Sans, sans-serif" font-size="18" font-weight="800" fill="#121828">${esc(label)}</text>
    <text x="400" y="352" text-anchor="middle" font-family="Arial, DejaVu Sans, sans-serif" font-size="10.5" fill="#64708a">${esc(sub)}</text>
    <rect x="338" y="212" width="14" height="196" rx="7" fill="#ffffff" opacity=".55"/>
    <g transform="translate(544 370) rotate(-24)">
      <rect x="-42" y="-18" width="84" height="36" rx="18" fill="${amber ? '#f2b84b' : '#f7a8c4'}"/>
      <rect x="-42" y="-18" width="42" height="36" rx="18" fill="${amber ? '#ffd97a' : '#ffd1e1'}"/>
      <ellipse cx="0" cy="-5" rx="26" ry="7" fill="#fff" opacity=".35"/>
    </g>
    <g transform="translate(236 402) rotate(18)">
      <rect x="-34" y="-15" width="68" height="30" rx="15" fill="${amber ? '#e8a93a' : '#b9e6ff'}"/>
      <rect x="-34" y="-15" width="34" height="30" rx="15" fill="${amber ? '#ffe08f' : '#e4f5ff'}"/>
    </g>
  </g>`
}

function dumbbellGroup(product) {
  return `<g transform="translate(0 8)">
    <g transform="rotate(-16 400 260)">
      <rect x="232" y="238" width="336" height="34" rx="17" fill="url(#metalH)"/>
      <g fill="url(#plate)" stroke="${product.color}" stroke-width="5">
        <rect x="166" y="196" width="62" height="118" rx="22"/>
        <rect x="244" y="208" width="40" height="94" rx="16"/>
        <rect x="572" y="196" width="62" height="118" rx="22"/>
        <rect x="516" y="208" width="40" height="94" rx="16"/>
      </g>
      <rect x="166" y="211" width="62" height="14" rx="7" fill="#fff" opacity=".14"/>
      <rect x="572" y="211" width="62" height="14" rx="7" fill="#fff" opacity=".14"/>
      <text x="197" y="276" text-anchor="middle" font-family="Arial, DejaVu Sans, sans-serif" font-size="16" font-weight="800" fill="#ffffff">10</text>
      <text x="603" y="276" text-anchor="middle" font-family="Arial, DejaVu Sans, sans-serif" font-size="16" font-weight="800" fill="#ffffff">10</text>
    </g>
    <g transform="rotate(-16 400 260)">
      <rect x="290" y="264" width="220" height="20" rx="10" fill="#1b2236" opacity=".16"/>
    </g>
  </g>`
}

function vinylDumbbells(product) {
  return `<g>
    <g transform="rotate(-18 400 260)">
      <rect x="250" y="236" width="300" height="32" rx="16" fill="url(#metalH)"/>
      <g>
        <circle cx="240" cy="252" r="76" fill="url(#vinylA)"/>
        <circle cx="240" cy="252" r="76" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="4"/>
        <circle cx="240" cy="252" r="22" fill="#ffffff" opacity=".22"/>
        <circle cx="560" cy="252" r="76" fill="url(#vinylB)"/>
        <circle cx="560" cy="252" r="76" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="4"/>
        <circle cx="560" cy="252" r="22" fill="#ffffff" opacity=".22"/>
        <text x="240" y="260" text-anchor="middle" font-family="Arial, DejaVu Sans, sans-serif" font-size="24" font-weight="800" fill="#fff">2</text>
        <text x="560" y="260" text-anchor="middle" font-family="Arial, DejaVu Sans, sans-serif" font-size="24" font-weight="800" fill="#fff">2</text>
      </g>
    </g>
  </g>`
}

function barbell(product, ez = false) {
  if (ez) {
    return `<g transform="rotate(-9 400 250)">
      <path d="M150 286 L196 258 Q230 280 264 250 Q298 220 332 250 Q366 280 400 250 Q434 220 468 250 Q502 280 536 250 Q570 228 604 256 L650 232" fill="none" stroke="url(#metal)" stroke-width="22" stroke-linecap="round"/>
      <path d="M150 282 L196 254 Q230 276 264 246 Q298 216 332 246 Q366 276 400 246 Q434 216 468 246 Q502 276 536 246 Q570 224 604 252 L650 228" fill="none" stroke="#ffffff" stroke-opacity=".45" stroke-width="5" stroke-linecap="round"/>
      <g fill="url(#dark)">
        <rect x="112" y="242" width="30" height="76" rx="14"/>
        <rect x="658" y="208" width="30" height="76" rx="14"/>
      </g>
      <g fill="${product.color}">
        <rect x="140" y="252" width="14" height="56" rx="7"/>
        <rect x="646" y="218" width="14" height="56" rx="7"/>
      </g>
      <text x="400" y="400" text-anchor="middle" font-family="Arial, DejaVu Sans, sans-serif" font-size="15" font-weight="700" letter-spacing="2" fill="#ffffff" fill-opacity=".85">EZ-ГРИФ · 120 СМ</text>
    </g>`
  }
  return `<g transform="rotate(-7 400 250)">
    <rect x="92" y="238" width="616" height="22" rx="11" fill="url(#metalH)"/>
    <g stroke="#2a3145" stroke-width="3" opacity=".35">
      <line x1="250" y1="242" x2="250" y2="256"/><line x1="270" y1="242" x2="270" y2="256"/>
      <line x1="290" y1="242" x2="290" y2="256"/><line x1="310" y1="242" x2="310" y2="256"/>
      <line x1="330" y1="242" x2="330" y2="256"/><line x1="350" y1="242" x2="350" y2="256"/>
      <line x1="450" y1="242" x2="450" y2="256"/><line x1="470" y1="242" x2="470" y2="256"/>
      <line x1="490" y1="242" x2="490" y2="256"/><line x1="510" y1="242" x2="510" y2="256"/>
      <line x1="530" y1="242" x2="530" y2="256"/><line x1="550" y1="242" x2="550" y2="256"/>
    </g>
    <g>
      <rect x="144" y="184" width="38" height="130" rx="15" fill="url(#plate)" stroke="${product.color}" stroke-width="5"/>
      <rect x="104" y="204" width="30" height="90" rx="12" fill="url(#plate)" stroke="${product.color2}" stroke-width="4"/>
      <rect x="618" y="184" width="38" height="130" rx="15" fill="url(#plate)" stroke="${product.color}" stroke-width="5"/>
      <rect x="666" y="204" width="30" height="90" rx="12" fill="url(#plate)" stroke="${product.color2}" stroke-width="4"/>
    </g>
    <text x="400" y="410" text-anchor="middle" font-family="Arial, DejaVu Sans, sans-serif" font-size="15" font-weight="700" letter-spacing="2" fill="#ffffff" fill-opacity=".85">ОЛИМПИЙСКИЙ ГРИФ · 120 СМ</text>
  </g>`
}

function plates(product, { count = 3, weight = '5', label = 'НАБОР БЛИНОВ' }) {
  const sizes = [86, 78, 70]
  let svg = '<g>'
  const cxList = count === 4 ? [275, 355, 435, 515] : [315, 405, 495]
  const centers = cxList.filter((_, index) => index < Math.max(count, 2))
  centers.forEach((cx, index) => {
    const r = sizes[index % sizes.length] - 6
    const cy = 282
    svg += `<g transform="rotate(${index % 2 === 0 ? -8 : 6} ${cx} ${cy})">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#plate)" stroke="${index % 2 === 0 ? product.color : product.color2}" stroke-width="7"/>
      <circle cx="${cx}" cy="${cy}" r="${r - 13}" fill="none" stroke="#ffffff" stroke-opacity=".14" stroke-width="3"/>
      <circle cx="${cx}" cy="${cy}" r="18" fill="#0a0e19" stroke="#ffffff" stroke-opacity=".22" stroke-width="4"/>
      <text x="${cx}" y="${cy + 7}" text-anchor="middle" font-family="Arial, DejaVu Sans, sans-serif" font-size="17" font-weight="800" fill="#ffffff">${weight}</text>
    </g>`
  })
  svg += `<text x="400" y="430" text-anchor="middle" font-family="Arial, DejaVu Sans, sans-serif" font-size="15" font-weight="700" letter-spacing="2" fill="#ffffff" fill-opacity=".85">${esc(label)}</text></g>`
  return svg
}

function bench(product) {
  return `<g>
    <g opacity=".9">
      <rect x="210" y="150" width="18" height="230" rx="9" fill="url(#metal)"/>
      <rect x="572" y="150" width="18" height="230" rx="9" fill="url(#metal)"/>
      <rect x="196" y="364" width="46" height="16" rx="8" fill="#1a2032"/>
      <rect x="558" y="364" width="46" height="16" rx="8" fill="#1a2032"/>
      <path d="M200 196 Q400 168 600 196" fill="none" stroke="url(#metalH)" stroke-width="14" stroke-linecap="round"/>
      <g transform="rotate(-4 400 240)">
        <rect x="272" y="188" width="34" height="86" rx="14" fill="url(#plate)" stroke="${product.color}" stroke-width="5"/>
        <rect x="494" y="188" width="34" height="86" rx="14" fill="url(#plate)" stroke="${product.color}" stroke-width="5"/>
      </g>
    </g>
    <g>
      <rect x="302" y="238" width="196" height="28" rx="14" fill="url(#dark)"/>
      <rect x="310" y="244" width="180" height="8" rx="4" fill="#ffffff" opacity=".14"/>
      <rect x="250" y="272" width="300" height="22" rx="11" fill="url(#dark)"/>
      <rect x="258" y="278" width="284" height="6" rx="3" fill="#ffffff" opacity=".12"/>
      <path d="M292 294 L262 384 M508 294 L538 384 M282 384 L292 294 M518 384 L508 294" stroke="url(#metal)" stroke-width="16" stroke-linecap="round"/>
      <rect x="240" y="382" width="70" height="16" rx="8" fill="#151b2c"/>
      <rect x="490" y="382" width="70" height="16" rx="8" fill="#151b2c"/>
      <rect x="382" y="294" width="36" height="86" rx="14" fill="${product.color}" opacity=".9"/>
    </g>
  </g>`
}

function rack(product) {
  const dumbbells = [
    [292, 214, 0.78],
    [400, 214, 0.82],
    [508, 214, 0.78],
    [292, 306, 0.9],
    [400, 306, 0.94],
    [508, 306, 0.9],
  ]
  let items = ''
  for (const [cx, cy, scale] of dumbbells) {
    items += `<g transform="translate(${cx} ${cy}) scale(${scale})">
      <rect x="-56" y="-11" width="112" height="22" rx="11" fill="url(#metalH)"/>
      <rect x="-76" y="-30" width="28" height="60" rx="12" fill="url(#plate)" stroke="${product.color}" stroke-width="4"/>
      <rect x="48" y="-30" width="28" height="60" rx="12" fill="url(#plate)" stroke="${product.color}" stroke-width="4"/>
    </g>`
  }
  return `<g>
    <path d="M214 420 L278 160 L304 160 L260 420 Z" fill="url(#dark)"/>
    <path d="M586 420 L522 160 L496 160 L540 420 Z" fill="url(#dark)"/>
    <rect x="264" y="222" width="272" height="18" rx="9" fill="${product.color}"/>
    <rect x="246" y="312" width="308" height="18" rx="9" fill="${product.color2}"/>
    <rect x="240" y="410" width="320" height="18" rx="9" fill="url(#metal)"/>
    ${items}
    <text x="400" y="466" text-anchor="middle" font-family="Arial, DejaVu Sans, sans-serif" font-size="14" font-weight="700" letter-spacing="2" fill="#ffffff" fill-opacity=".82">СТОЙКА ДЛЯ ГАНТЕЛЕЙ</text>
  </g>`
}

function mat(product) {
  return `<g>
    <g transform="rotate(-24 400 270)">
      <rect x="150" y="214" width="470" height="122" rx="61" fill="url(#matGrad)"/>
      <rect x="166" y="228" width="430" height="16" rx="8" fill="#ffffff" opacity=".22"/>
      <ellipse cx="176" cy="275" rx="42" ry="61" fill="#2e7d52"/>
      <ellipse cx="176" cy="275" rx="30" ry="46" fill="#e9f7ef"/>
      <path d="M176 275 m-18 0 a18 28 0 1 1 18 28" fill="none" stroke="#2e7d52" stroke-width="7" stroke-linecap="round"/>
      <ellipse cx="176" cy="275" rx="11" ry="17" fill="#2e7d52"/>
      <rect x="330" y="206" width="78" height="138" rx="8" fill="#14202c" opacity=".75"/>
      <text x="369" y="270" text-anchor="middle" transform="rotate(90 369 270)" font-family="Arial, DejaVu Sans, sans-serif" font-size="14" font-weight="700" letter-spacing="2" fill="#ffffff">YOGA · 6 ММ</text>
    </g>
  </g>`
}

function jumpRope(product) {
  return `<g>
    <path d="M250 168 C330 410 470 410 550 168" fill="none" stroke="${product.color}" stroke-width="10" stroke-linecap="round"/>
    <path d="M250 168 C330 410 470 410 550 168" fill="none" stroke="#ffffff" stroke-opacity=".35" stroke-width="3" stroke-dasharray="10 12"/>
    <g transform="rotate(-28 224 152)">
      <rect x="196" y="96" width="56" height="112" rx="28" fill="url(#dark)"/>
      <rect x="212" y="106" width="10" height="78" rx="5" fill="#ffffff" opacity=".2"/>
      <rect x="220" y="94" width="8" height="22" rx="4" fill="url(#metalH)"/>
    </g>
    <g transform="rotate(28 576 152)">
      <rect x="548" y="96" width="56" height="112" rx="28" fill="url(#dark)"/>
      <rect x="564" y="106" width="10" height="78" rx="5" fill="#ffffff" opacity=".2"/>
      <rect x="572" y="94" width="8" height="22" rx="4" fill="url(#metalH)"/>
    </g>
    <text x="400" y="452" text-anchor="middle" font-family="Arial, DejaVu Sans, sans-serif" font-size="14" font-weight="700" letter-spacing="2" fill="#ffffff" fill-opacity=".82">СКОРОСТНАЯ СКАКАЛКА</text>
  </g>`
}

function straps(product) {
  return `<g>
    <g transform="rotate(-14 330 270)">
      <path d="M206 180 Q246 148 286 180 L286 356 Q246 388 206 356 Z" fill="url(#strapA)"/>
      <path d="M206 180 Q246 148 286 180 L286 356 Q246 388 206 356 Z" fill="none" stroke="${product.color}" stroke-width="5"/>
      <rect x="222" y="188" width="48" height="152" rx="10" fill="#111726" opacity=".45"/>
      <path d="M234 190 L234 348 M258 190 L258 348" stroke="#ffffff" stroke-opacity=".35" stroke-width="2.5" stroke-dasharray="7 7"/>
      <circle cx="246" cy="360" r="17" fill="none" stroke="url(#metal)" stroke-width="8"/>
    </g>
    <g transform="rotate(13 486 278)">
      <path d="M430 190 Q470 158 510 190 L510 362 Q470 394 430 362 Z" fill="url(#strapB)"/>
      <path d="M430 190 Q470 158 510 190 L510 362 Q470 394 430 362 Z" fill="none" stroke="${product.color2}" stroke-width="5"/>
      <rect x="446" y="198" width="48" height="152" rx="10" fill="#111726" opacity=".4"/>
      <path d="M458 200 L458 356 M482 200 L482 356" stroke="#ffffff" stroke-opacity=".35" stroke-width="2.5" stroke-dasharray="7 7"/>
      <circle cx="470" cy="368" r="17" fill="none" stroke="url(#metal)" stroke-width="8"/>
    </g>
  </g>`
}

function belt(product) {
  return `<g>
    <path d="M180 280 Q400 156 620 280 L604 342 Q400 232 196 342 Z" fill="url(#leather)" stroke="${product.color}" stroke-width="6"/>
    <path d="M206 286 Q400 184 594 286" fill="none" stroke="#ffffff" stroke-opacity=".22" stroke-width="4" stroke-dasharray="10 9"/>
    <g fill="#20140d" opacity=".65">
      <circle cx="260" cy="304" r="6"/><circle cx="300" cy="288" r="6"/><circle cx="340" cy="278" r="6"/>
      <circle cx="480" cy="278" r="6"/><circle cx="520" cy="288" r="6"/><circle cx="560" cy="304" r="6"/>
    </g>
    <g transform="translate(400 270)">
      <rect x="-58" y="-50" width="116" height="100" rx="18" fill="none" stroke="url(#metal)" stroke-width="12"/>
      <rect x="-38" y="-32" width="76" height="64" rx="10" fill="none" stroke="url(#metal)" stroke-width="6"/>
      <rect x="-6" y="-48" width="12" height="96" rx="6" fill="url(#metal)"/>
    </g>
    <text x="400" y="448" text-anchor="middle" font-family="Arial, DejaVu Sans, sans-serif" font-size="14" font-weight="700" letter-spacing="2" fill="#ffffff" fill-opacity=".82">ПОЯС ДЛЯ ТЯЖЁЛОЙ АТЛЕТИКИ</text>
  </g>`
}

function bands(product) {
  const colors = ['#7c6cff', '#ff7eb6', '#39d4c4', '#f5b942', '#6cb6ff']
  let loops = ''
  colors.forEach((color, index) => {
    const cx = 250 + index * 60
    const cy = 300 - index * 22
    const rx = 86 - index * 4
    const ry = 124 - index * 8
    loops += `<g transform="rotate(${-16 + index * 8} ${cx} ${cy})">
      <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${color}" stroke-width="26" opacity=".92"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="#ffffff" stroke-opacity=".22" stroke-width="6"/>
    </g>`
  })
  return `<g>${loops}
    <text x="400" y="458" text-anchor="middle" font-family="Arial, DejaVu Sans, sans-serif" font-size="14" font-weight="700" letter-spacing="2" fill="#ffffff" fill-opacity=".82">НАБОР ЭСПАНДЕРОВ · 5 УРОВНЕЙ</text>
  </g>`
}

const RENDERERS = {
  'whey-protein': (p) =>
    jar(p, {
      brand: 'IRONLAB',
      label: 'WHEY GOLD',
      sub: 'Сывороточный протеин · 900 г',
      motif: 'pill',
    }),
  'mass-gainer': (p) => bag(p),
  'creatine-mono': (p) =>
    jar(p, {
      brand: 'PUREPOWER',
      label: 'CREATINE',
      sub: 'Моногидрат · 300 г',
      width: 206,
      height: 222,
      top: 186,
      motif: 'bolt',
    }),
  bcaa: (p) =>
    jar(p, {
      brand: 'SPORTMIX',
      label: 'BCAA 2:1:1',
      sub: 'Аминокислоты · 250 г',
      width: 206,
      height: 218,
      top: 186,
      motif: 'pill',
    }),
  'pre-workout': (p) =>
    jar(p, {
      brand: 'IRONLAB',
      label: 'PRE-FIRE',
      sub: 'Предтренировочный комплекс · 300 г',
      width: 208,
      height: 226,
      top: 182,
      motif: 'bolt',
    }),
  isotonic: (p) =>
    jar(p, {
      brand: 'AQUAFIT',
      label: 'ELECTRO',
      sub: 'Изотоник · 700 г',
      width: 200,
      height: 216,
      top: 190,
      motif: 'drop',
    }),
  'vitamins-sport': (p) =>
    bottle(p, { label: 'VITAMINS', sub: '60 капсул · комплекс' }),
  'omega-3': (p) =>
    bottle(p, { amber: true, label: 'OMEGA-3', sub: '90 капсул · EPA/DHA' }),
  'dumbbells-20': (p) => dumbbellGroup(p),
  'dumbbells-vinyl': (p) => vinylDumbbells(p),
  'barbell-olympic': (p) => barbell(p),
  'barbell-ez': (p) => barbell(p, true),
  'plates-20-set': (p) =>
    plates(p, { count: 4, weight: '5', label: 'НАБОР БЛИНОВ · 20 КГ' }),
  'plates-rubber-10': (p) =>
    plates(p, { count: 2, weight: '10', label: 'ОБРЕЗИНЕННЫЕ БЛИНЫ · 2×10 КГ' }),
  'bench-press': (p) => bench(p),
  'dumbbell-rack': (p) => rack(p),
  'fitness-mat': (p) => mat(p),
  'jump-rope': (p) => jumpRope(p),
  'lifting-straps': (p) => straps(p),
  'lifting-belt': (p) => belt(p),
  'resistance-band': (p) => bands(p),
}

const EXTRA_DEFS = {
  'dumbbells-vinyl': `
    <linearGradient id="vinylA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8fc0"/><stop offset="1" stop-color="#b07cff"/></linearGradient>
    <linearGradient id="vinylB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb36b"/><stop offset="1" stop-color="#ff7eb6"/></linearGradient>`,
  'vitamins-sport': `
    <linearGradient id="amber" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d89a2c"/><stop offset=".4" stop-color="#f8c25c"/><stop offset="1" stop-color="#c88722"/></linearGradient>`,
  'omega-3': `
    <linearGradient id="amber" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b87820"/><stop offset=".4" stop-color="#e3a33a"/><stop offset="1" stop-color="#9b6418"/></linearGradient>`,
  'fitness-mat': `
    <linearGradient id="matGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#52c97a"/><stop offset="1" stop-color="#1f7e52"/></linearGradient>`,
  'lifting-straps': `
    <linearGradient id="strapA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8e3ff"/><stop offset="1" stop-color="#b8a9ff"/></linearGradient>
    <linearGradient id="strapB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9ecff"/><stop offset="1" stop-color="#8fb8ff"/></linearGradient>`,
  'lifting-belt': `
    <linearGradient id="leather" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a261a"/><stop offset=".5" stop-color="#1f130c"/><stop offset="1" stop-color="#2d1b11"/></linearGradient>`,
}

for (const product of SEED_PRODUCTS) {
  const renderer = RENDERERS[product.id]
  if (!renderer) {
    console.warn('No renderer for', product.id)
    continue
  }
  const svg = shell(product, renderer(product), EXTRA_DEFS[product.id] ?? '')
  fs.writeFileSync(path.join(outputDir, `${product.id}.svg`), svg)
}

console.log(`Generated ${SEED_PRODUCTS.length} product images in ${outputDir}`)
