// Draws the destination posters and the homepage horizon as flat SVG (original artwork, no photo licences needed).
//   node scripts/art.mjs      -> images/posters/*.svg, images/horizon.svg
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const W = 480, H = 600;

const r = (x, y, w, h, c, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"${rx ? ` rx="${rx}"` : ""} fill="${c}"/>`;
const ci = (x, y, rad, c) => `<circle cx="${x}" cy="${y}" r="${rad}" fill="${c}"/>`;
const el = (x, y, rx, ry, c) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`;
const p = (d, c) => `<path d="${d}" fill="${c}"/>`;
const ln = (d, c, w = 4) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const g = (x, y, s, inner, flip = false) => `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})">${inner}</g>`;

// Palm drawn like the one in the Seerat Holidays logo: curved trunk, separate leaf blades. Base at 0,0, about 200 tall
const blade = (a, l) => `<path transform="rotate(${a})" d="M5 0Q${l * .45} ${-l * .34} ${l} ${l * .1}Q${l * .5} ${-l * .04} 5 0Z"/>`;
const palm = (x, y, s, c, flip) => g(x, y, s, `<g fill="${c}"><path d="M-11 0Q-12 -110 40 -194L47 -190Q10 -105 13 0Z"/><g transform="translate(45 -194)">${[[-12, 78], [22, 84], [62, 78], [98, 72]].map(([a, l]) => blade(a, l)).join("")}<g transform="scale(-1 1)">${[[-8, 84], [24, 92], [58, 80]].map(([a, l]) => blade(a, l)).join("")}</g></g></g>`, flip);
const pine = (x, y, s, c) => g(x, y, s, p("M0 -100L24 -58H13L34 -26H18L42 0H6V14H-6V0H-42L-18 -26H-34L-13 -58H-24Z", c));
const birds = (x, y, s, c) => g(x, y, s, ln("M0 0Q10 -12 20 0Q30 -12 40 0M58 22Q66 12 74 22Q82 12 90 22", c, 4));
const glints = (list, c) => ln(list.map(([x, y, w]) => `M${x} ${y}h${w}`).join(""), c, 5);
const peak = (x, y, w, h, c, snow) => p(`M${x - w / 2} ${y}L${x} ${y - h}L${x + w / 2} ${y}Z`, c) + (snow ? p(`M${x - w * .16} ${y - h * .68}L${x} ${y - h}L${x + w * .16} ${y - h * .68}L${x + w * .07} ${y - h * .74}L${x + w * .01} ${y - h * .62}L${x - w * .06} ${y - h * .73}Z`, snow) : "");
const cloud = (x, y, s, c) => g(x, y, s, r(0, 0, 120, 18, c, 9) + r(28, -14, 64, 20, c, 10));

const houseboat = (x, y, s, hull, roof, win) => g(x, y, s,
  p("M-130 0Q-110 34 -80 34H92Q124 34 146 -8Q110 4 92 4H-92Q-112 4 -130 0Z", hull) + r(-84, -40, 168, 44, win) +
  [-62, -22, 18, 58].map((v) => r(v - 4, -40, 8, 44, hull)).join("") + p("M-100 -38Q-92 -92 -30 -92H44Q98 -92 104 -38Z", roof) + ln("M-60 -60H66", hull, 4));
const shikara = (x, y, s, hull, top, trim) => g(x, y, s,
  p("M-150 -14Q-100 26 -10 26Q96 26 150 -20Q96 2 0 2Q-96 2 -150 -14Z", hull) + r(-58, -54, 6, 58, hull) + r(52, -54, 6, 58, hull) +
  p("M-76 -50Q0 -92 76 -50V-38H-76Z", top) + ln("M-70 -38H70", trim, 6));
const longtail = (x, y, s, hull, cloth) => g(x, y, s, p("M-150 -50Q-120 24 -40 24H96Q126 24 134 -4Q60 4 -30 2Q-110 0 -150 -50Z", hull) + p("M-40 -34H70L84 -20H-54Z", cloth) + ln("M-36 -20V2M66 -20V2", hull, 5) + ln("M-143 -38L-128 -30", cloth, 10));
const junk = (x, y, s, hull, sail) => g(x, y, s, p("M-90 -6H100L78 34H-66Z", hull) + p("M-60 -14Q-84 -90 -44 -140Q-14 -80 -14 -14Z", sail) + p("M-4 -14Q-20 -120 26 -176Q66 -90 60 -14Z", sail) + p("M68 -14Q62 -70 88 -104Q108 -54 102 -14Z", sail));
const karst = (x, y, w, h, c, top) => p(`M${x} ${y}Q${x + w * .02} ${y - h * .7} ${x + w * .26} ${y - h * .86}Q${x + w * .46} ${y - h * 1.1} ${x + w * .68} ${y - h * .84}Q${x + w * .98} ${y - h * .6} ${x + w} ${y}Z`, c) +
  p(`M${x + w * .12} ${y - h * .7}Q${x + w * .26} ${y - h * .9} ${x + w * .42} ${y - h * .96}Q${x + w * .62} ${y - h * 1} ${x + w * .8} ${y - h * .68}Q${x + w * .6} ${y - h * .78} ${x + w * .5} ${y - h * .62}Q${x + w * .36} ${y - h * .8} ${x + w * .12} ${y - h * .7}Z`, top);
const chhatri = (x, y, s, c, dk) => g(x, y, s, r(-22, -34, 44, 34, c) + r(-12, -26, 24, 26, dk) + r(-28, -40, 56, 8, c) + p("M-24 -40Q-24 -72 0 -76Q24 -72 24 -40Z", c) + r(-2, -90, 4, 18, c));
const fort = (x, y, s, c, dk) => g(x, y, s, r(-190, -110, 380, 110, c) +
  Array.from({ length: 19 }, (_, i) => r(-190 + i * 20.5, -122, 11, 14, c, 3)).join("") +
  r(-170, -160, 62, 160, c) + r(108, -160, 62, 160, c) + r(-52, -176, 104, 176, c) + chhatri(-139, -158, 1, c, dk) + chhatri(139, -158, 1, c, dk) + chhatri(0, -174, 1.35, c, dk) +
  p("M-26 0V-58Q-26 -88 0 -98Q26 -88 26 -58V0Z", dk) + [-150, -128, 128, 150].map((v) => r(v - 4, -124, 8, 22, dk, 4)).join("") + [-90, -66, 66, 90].map((v) => r(v - 4, -80, 8, 24, dk, 4)).join("") + [-30, 0, 30].map((v) => r(v - 5, -146, 10, 24, dk, 5)).join(""));
const temple = (x, y, s, c, dk, flag) => g(x, y, s, r(-96, -12, 192, 12, dk) + r(-84, -78, 92, 66, c) + p("M-92 -78L-38 -112L16 -78Z", dk) + r(2, -92, 76, 80, c) + p("M2 -92Q6 -168 30 -194H50Q74 -168 78 -92Z", c) + r(24, -204, 32, 10, dk) + r(38, -236, 4, 34, dk) + p("M42 -236L72 -226L42 -216Z", flag) + p("M-52 -12V-44Q-38 -62 -24 -44V-12Z", dk) + ln("M14 -112H66M18 -134H62M24 -156H56", dk, 4));
const burj = (x, y, s, c, dk) => g(x, y, s, p("M-30 0V-130H-20V-220H-12V-300H-5V-360L0 -420L5 -360V-300H12V-220H20V-130H30V0Z", c) + p("M0 -420L5 -360V-300H12V-220H20V-130H30V0H0Z", dk));
const sail = (x, y, s, c, dk) => g(x, y, s, p("M0 0V-200Q96 -140 104 0Z", c) + p("M0 0V-200L-8 -212V0Z", dk) + ln("M8 -46H96M8 -86H84M8 -126H62", dk, 4));
const skyline = (x, y, c) => [[0, 46, 120], [52, 36, 170], [94, 50, 96], [300, 44, 140], [350, 34, 190], [390, 56, 110]].map(([dx, w, h]) => r(x + dx, y - h, w, h, c)).join("");
const marina = (x, y, s, c, dk) => g(x, y, s, [-110, -18, 74].map((v) => p(`M${v} 0L${v + 8} -170H${v + 36}L${v + 46} 0Z`, c) + p(`M${v + 22} 0V-170H${v + 36}L${v + 46} 0Z`, dk)).join("") + p("M-138 -178Q-120 -170 0 -170H150L168 -190Q100 -186 0 -186Q-110 -186 -138 -178Z", dk));
const supertree = (x, y, s, c, dk) => g(x, y, s, p("M-8 0Q-4 -90 -46 -136H46Q4 -90 8 0Z", c) + el(0, -138, 56, 12, dk) + ln("M-30 -134Q-6 -100 -3 -40M30 -134Q6 -100 3 -40M0 -134V-40", dk, 3));
const chalet = (x, y, s, wall, roof, win) => g(x, y, s, r(-44, -46, 88, 46, wall) + p("M-60 -42L0 -88L60 -42L54 -34L0 -74L-54 -34Z", roof) + r(-28, -34, 16, 16, win) + r(12, -34, 16, 16, win) + r(-6, -26, 12, 26, roof));
const villa = (x, y, s, wall, roof, dk) => g(x, y, s, ln("M-40 0V44M-14 0V50M14 0V50M40 0V44", dk, 5) + r(-52, -4, 104, 8, dk) + r(-40, -36, 80, 34, wall) + r(-10, -28, 20, 26, dk) + p("M-60 -32Q-24 -50 0 -88Q24 -50 60 -32Z", roof));
const church = (x, y, s, c, dk, trim) => g(x, y, s, r(-96, -120, 192, 120, c) + r(-112, -170, 44, 170, c) + r(68, -170, 44, 170, c) + p("M-112 -170L-90 -204L-68 -170ZM68 -170L90 -204L112 -170Z", trim) + p("M-58 -120Q-50 -168 -22 -172V-210H22V-172Q50 -168 58 -120Z", c) + p("M-22 -210L0 -236L22 -210Z", trim) + r(-2, -258, 4, 24, trim) + r(-9, -252, 18, 4, trim) + p("M-10 -180V-194Q0 -206 10 -194V-180Z", dk) + p("M-20 0V-46Q0 -70 20 -46V0Z", dk) + [-90, -48, 48, 90].map((v) => p(`M${v - 9} -66V-92Q${v} -104 ${v + 9} -92V-66Z`, dk)).join("") + r(-112, -126, 224, 6, trim));
const baliGate = (x, y, s, c, dk) => { const half = p("M14 0V-250H26V-222H42V-194H58V-164H76V-130H94V-92H114V-46H134V0Z", c) + r(26, -206, 12, 8, dk) + r(40, -178, 16, 8, dk) + r(30, -148, 40, 8, dk) + r(30, -114, 58, 8, dk) + r(30, -74, 76, 8, dk) + r(30, -32, 92, 10, dk); return g(x, y, s, half) + g(x, y, s, half, true); };

const out = (file, w, h, body, bg) => fs.writeFileSync(path.join(root, "images", file), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${bg ? r(0, 0, w, h, bg) : ""}${body}</svg>\n`);

const INK = "#0C3A3F";
const scenes = {
  kerala: ["#FBD08A", ci(330, 210, 74, "#F0703C") + birds(90, 130, 1, INK) + [20, 90, 160, 420, 360].map((x, i) => palm(x, 372, .55 + (i % 3) * .1, "#2C7A62", i % 2)).join("") + r(0, 362, W, 28, "#2C7A62") + r(0, 386, W, 214, "#1B8A8F") + glints([[40, 440, 70], [320, 426, 90], [180, 540, 110], [360, 560, 60], [60, 570, 50]], "#7CCFC6") + houseboat(252, 470, 1.15, "#5A2E1E", "#D99A4E", "#FBE3B8") + palm(52, 640, 2, INK)],
  kashmir: ["#CFE7EC", ci(112, 120, 40, "#FFF6DC") + peak(120, 350, 330, 190, "#6F9FB2", "#FFFFFF") + peak(370, 350, 380, 250, "#4E8299", "#FFFFFF") + r(0, 330, W, 40, "#2F6B5A") + [30, 66, 98, 380, 416, 452].map((x, i) => p(`M${x} 360Q${x - 16} 300 ${x} ${262 + (i % 3) * 14}Q${x + 16} 300 ${x} 360Z`, "#3F8A5E")).join("") + r(0, 364, W, 236, "#2A8C98") + glints([[30, 410, 90], [330, 400, 70], [70, 560, 70], [330, 566, 110]], "#8FD3D3") + shikara(240, 478, 1.3, "#7A3B22", "#E4572E", "#F5B82E") + [[70, 520], [410, 526], [130, 556]].map(([x, y]) => el(x, y + 8, 30, 7, "#2F6B5A") + p(`M${x - 16} ${y}Q${x - 12} ${y - 20} ${x} ${y - 24}Q${x + 12} ${y - 20} ${x + 16} ${y}Q${x} ${y + 10} ${x - 16} ${y}Z`, "#F49AB0")).join("")],
  himachal: ["#F7C9A9", ci(150, 160, 52, "#FFF1D2") + peak(90, 420, 360, 230, "#7E9DB5", "#FFFFFF") + peak(310, 440, 460, 330, "#55799A", "#FFFFFF") + p("M0 400Q120 350 240 410T480 390V600H0Z", "#2F6B5A") + [40, 96, 400, 446].map((x, i) => pine(x, 452 + (i % 2) * 16, 1, "#1E5347")).join("") + p("M0 480Q160 430 300 490T480 480V600H0Z", "#3F8A5E") + chalet(236, 506, 1.1, "#FBE3B8", "#B23A1C", "#F5B82E") + [60, 130, 360, 420].map((x, i) => pine(x, 572 + (i % 2) * 12, 1.4, INK)).join("")],
  uttarakhand: ["#BFE0E6", cloud(40, 110, 1.1, "#FFFFFF") + cloud(320, 170, 1, "#FFFFFF") + peak(250, 430, 520, 340, "#6C8FA8", "#FFFFFF") + peak(60, 440, 300, 210, "#4E7691", "#FFFFFF") + peak(440, 440, 280, 190, "#4E7691", "#FFFFFF") + p("M0 420Q240 370 480 420V600H0Z", "#5E8F5A") + temple(230, 470, 1.15, "#D8C3A0", "#6B4B34", "#E4572E") + p("M0 470Q240 450 480 476V600H0Z", "#3F7A52") + p("M300 474Q210 520 290 560Q330 580 300 600H420Q430 560 360 530Q320 506 340 474Z", "#7CCFD6") + pine(60, 580, 1.2, INK) + pine(120, 596, .9, INK) + pine(446, 590, 1.1, INK)],
  rajasthan: ["#F9B262", ci(240, 210, 96, "#F0703C") + birds(60, 120, 1, "#7A2E17") + fort(240, 430, 1.12, "#C8552B", "#7A2E17") + p("M0 420Q130 390 260 430T480 416V600H0Z", "#E9A24C") + p("M0 480Q170 430 320 486T480 480V600H0Z", "#D98836") + p("M0 548Q200 500 480 560V600H0Z", "#B9652A") + ln("M60 520Q150 494 220 520M300 462Q350 452 400 466", "#F6C27A", 4)],
  andaman: ["#BFEBEA", ci(376, 120, 44, "#FFE7A3") + birds(70, 130, 1, INK) + p("M-20 300Q60 220 160 250Q240 190 340 300Z", "#2F7D5B") + p("M40 300Q110 250 200 300Z", "#46986A") + r(0, 296, W, 160, "#1FA3A8") + r(0, 350, W, 120, "#45C1BC") + r(0, 406, W, 80, "#86DDD0") + glints([[40, 330, 80], [300, 336, 100], [200, 384, 70], [60, 430, 60]], "#D8F6EF") + p("M0 470Q160 420 480 480V600H0Z", "#F8E3B4") + p("M0 462Q160 410 480 470V482Q160 424 0 476Z", "#FFFFFF") + palm(96, 560, 1.75, INK) + palm(410, 590, 1.35, "#1E5347", true) + g(250, 540, 1, p("M0 -20L6 -6L20 -6L9 3L13 18L0 9L-13 18L-9 3L-20 -6L-6 -6Z", "#E4572E"))],
  goa: ["#FFD9A0", ci(90, 150, 46, "#F0703C") + palm(58, 440, 1.5, "#2C7A62") + palm(440, 440, 1.45, "#2C7A62", true) + church(244, 420, 1.12, "#FFFFFF", "#2A8C98", "#E3B04B") + p("M0 416H480V600H0Z", "#3F8A5E") + p("M170 418H318L400 600H88Z", "#FBF1DC") + ln("M158 448H332M142 482H346M126 520H364M108 562H384", "#D9C39A", 5) + ci(50, 520, 34, "#2C7A62") + ci(440, 530, 38, "#2C7A62") + ci(440, 520, 6, "#E4572E") + ci(422, 540, 6, "#E4572E") + ci(40, 512, 6, "#F5B82E") + ci(60, 530, 6, "#F5B82E")],
  meghalaya: ["#D5E9DD", cloud(40, 96, 1.2, "#FFFFFF") + cloud(300, 70, 1.1, "#FFFFFF") + p("M0 190Q120 150 200 180V600H0Z", "#5FA06E") + p("M480 160Q360 150 290 190V600H480Z", "#4A8C62") + r(200, 182, 90, 300, "#FFFFFF") + ln("M222 190V470M246 200V476M268 190V470", "#BFE4E6", 5) + p("M0 260Q90 240 170 300V600H0Z", "#2F7553") + p("M480 250Q400 240 322 310V600H480Z", "#2A6B4E") + p("M120 600Q160 470 245 470Q330 470 370 600Z", "#5CC0C0") + ln("M60 420Q240 350 430 420", "#5A3A22", 16) + ln("M60 380Q240 312 430 380", "#5A3A22", 8) + ln("M100 366V408M150 350V394M200 340V384M250 338V382M300 344V386M350 354V398M400 370V410", "#5A3A22", 6) + ln("M60 420Q40 500 70 600M60 420Q100 500 90 600M430 420Q450 500 420 600M430 420Q390 510 400 600", "#5A3A22", 10) + ci(20, 560, 50, "#1E5347") + ci(466, 566, 54, "#1E5347")],
  thailand: ["#FFDCB0", ci(350, 150, 56, "#F0703C") + karst(250, 400, 120, 150, "#7FB7A5", "#9CCBB4") + karst(20, 410, 190, 290, "#3E8B78", "#5DAA86") + karst(330, 410, 190, 230, "#2F7767", "#4F9A78") + r(0, 400, W, 200, "#1B9AA0") + glints([[40, 436, 80], [250, 430, 90], [60, 560, 90], [300, 574, 120]], "#8ADCD5") + longtail(250, 505, 1.35, "#6B321C", "#E4572E") + g(48, 438, 1, ln("M0 0V12", "#F5B82E", 6) + ci(0, 0, 8, "#E4572E"))],
  dubai: ["#FBC58F", ci(120, 190, 62, "#FFE9BF") + skyline(20, 450, "#E79A68") + skyline(250, 450, "#E79A68") + burj(250, 456, 1.02, "#21606A", INK) + sail(350, 456, .9, "#FFFFFF", "#2A8C98") + [[70, 46, 150], [124, 40, 110], [300, 40, 130]].map(([x, w, h]) => r(x, 456 - h, w, h, "#2F7F88")).join("") + p("M0 446Q160 410 300 452T480 440V600H0Z", "#E9A24C") + p("M0 506Q180 456 330 512T480 500V600H0Z", "#D98836") + p("M0 566Q200 520 480 574V600H0Z", "#B9652A")],
  bali: ["#F6B7A0", ci(240, 190, 60, "#FFF1D2") + p("M-20 420L170 226Q240 200 310 226L500 420Z", "#7F8FB0") + p("M0 400Q240 370 480 400V600H0Z", "#3F8A5E") + baliGate(240, 500, 1.2, "#5B4038", "#E6A15A") + p("M222 600L230 420H250L258 600Z", "#F3DDB4") + p("M0 498H480V600H0Z", "#2F6B5A") + p("M190 498H290L330 600H150Z", "#F3DDB4") + palm(30, 560, 1.15, INK) + palm(452, 560, 1.15, INK, true)],
  singapore: ["#BFE3EA", ci(96, 130, 44, "#FFE7A3") + skyline(10, 420, "#8DBFC9") + skyline(120, 420, "#8DBFC9") + marina(230, 430, 1.4, "#FFFFFF", "#2F7F88") + r(0, 424, W, 176, "#1B8A8F") + glints([[40, 462, 70], [200, 456, 100], [380, 470, 60]], "#7CCFC6") + p("M0 520Q240 480 480 520V600H0Z", "#2F7553") + supertree(70, 570, 1.25, "#B03A6A", "#E06A92") + supertree(170, 590, .95, "#B03A6A", "#E06A92") + supertree(420, 576, 1.4, "#B03A6A", "#E06A92") + supertree(330, 592, .85, "#B03A6A", "#E06A92")],
  vietnam: ["#F5E3B8", ci(330, 170, 60, "#F0703C") + karst(150, 400, 150, 180, "#A7CDB8", "#B9DAC2") + karst(-30, 410, 180, 260, "#4F9A86", "#6CB394") + karst(300, 410, 210, 300, "#3B8473", "#5BA685") + r(0, 400, W, 200, "#2A8C82") + glints([[30, 440, 80], [330, 436, 110], [40, 570, 110], [330, 560, 80]], "#93D3C0") + junk(232, 512, 1.25, "#5A2E1E", "#C8401D")],
  maldives: ["#C9F0F0", ci(110, 140, 48, "#FFE7A3") + cloud(290, 120, 1.1, "#FFFFFF") + r(0, 300, W, 300, "#1597A5") + r(0, 340, W, 260, "#2FB5B8") + r(0, 420, W, 180, "#66D3CB") + p("M0 520Q220 470 480 530V600H0Z", "#A9EBDD") + glints([[30, 326, 90], [330, 322, 110], [60, 460, 80], [250, 560, 110], [40, 556, 60]], "#E4FBF5") + ln("M60 396Q250 372 470 420", "#8A5A34", 10) + villa(110, 360, 1.05, "#F8E3B4", "#A5672F", "#6B3F20") + villa(250, 354, 1.2, "#F8E3B4", "#A5672F", "#6B3F20") + villa(404, 372, 1.35, "#F8E3B4", "#A5672F", "#6B3F20") + palm(40, 620, 1.5, INK)],
  mauritius: ["#FFE0B5", cloud(60, 120, 1.1, "#FFFFFF") + p("M120 360L180 230Q200 190 250 184L360 178Q400 190 420 250L480 340V380H120Z", "#4C6F7C") + p("M180 230Q200 190 250 184L270 250L230 320L210 270ZM330 180L360 178Q400 190 420 250L380 300Z", "#6A8F98") + p("M60 380Q240 320 480 350V390H60Z", "#2F7D5B") + r(0, 376, W, 224, "#1FA3A8") + r(0, 440, W, 160, "#54C9C0") + glints([[40, 410, 80], [330, 420, 90], [60, 540, 100], [300, 570, 70]], "#D8F6EF") + g(180, 500, 1.2, p("M-70 0H76L56 24H-50Z", "#FFFFFF") + p("M0 -8V-150L70 -8Z", "#E4572E") + p("M-8 -8V-120L-54 -8Z", "#F5B82E")) + p("M260 600Q360 530 480 540V600Z", "#F8E3B4") + palm(424, 600, 1.5, INK, true)],
  switzerland: ["#CDE6F1", cloud(40, 130, 1, "#FFFFFF") + peak(70, 420, 300, 170, "#86A9BF", "#FFFFFF") + peak(420, 420, 300, 190, "#86A9BF", "#FFFFFF") + p("M90 420L214 170Q232 120 262 110L284 160L400 420Z", "#55799A") + p("M190 218L214 170Q232 120 262 110L284 160L306 214L276 196L252 236L226 200Z", "#FFFFFF") + p("M0 400Q240 350 480 400V600H0Z", "#5FA06E") + r(0, 440, W, 70, "#2A8C98") + glints([[40, 464, 80], [300, 476, 110]], "#8FD3D3") + p("M0 500Q240 470 480 506V600H0Z", "#3F8A5E") + chalet(110, 540, 1.1, "#FBE3B8", "#7A3B22", "#F5B82E") + r(0, 566, W, 6, "#6B4B34") + r(210, 530, 130, 36, "#C8401D", 8) + r(348, 530, 132, 36, "#C8401D", 8) + [224, 254, 284, 314, 364, 394, 424, 454].map((x) => r(x, 538, 18, 14, "#FFFFFF", 3)).join("") + pine(40, 440, .8, INK) + pine(450, 436, .8, INK)],
};
fs.mkdirSync(path.join(root, "images/posters"), { recursive: true });
for (const [slug, [bg, body]] of Object.entries(scenes)) out(`posters/${slug}.svg`, W, H, body, bg);

// One unbroken horizon, Himalaya to city skyline. Transparent sky so it sits on the page colour.
const hz = [
  peak(150, 520, 520, 330, "#86A9BF", "#FFFFFF"), peak(420, 520, 560, 420, "#55799A", "#FFFFFF"), peak(700, 520, 420, 250, "#86A9BF", "#FFFFFF"),
  ci(1180, 300, 130, "#F5B82E"),
  p("M0 480Q300 420 640 480T1000 500V700H0Z", "#3F8A5E"), temple(560, 500, .95, "#D8C3A0", "#6B4B34", "#C8401D"),
  [60, 120, 250, 330, 720].map((x, i) => pine(x, 520 + (i % 2) * 16, 1.2, "#1E5347")).join(""),
  fort(930, 520, .92, "#C8552B", "#7A2E17"), p("M640 520Q820 470 1000 500T1250 530V700H600Z", "#E9A24C"), p("M700 580Q900 530 1100 570L1200 590V700H700Z", "#D98836"),
  r(1250, 520, 1150, 180, "#1B8A8F"), p("M1180 530Q1260 500 1360 540Q1400 600 1340 700H1100Z", "#2F7553"),
  palm(1230, 560, 1.5, INK), palm(1300, 590, 1.15, "#1E5347", true), houseboat(1500, 570, .85, "#5A2E1E", "#D99A4E", "#FBE3B8"),
  karst(1640, 524, 120, 190, "#3E8B78", "#5DAA86"), karst(1740, 524, 90, 120, "#6FB09B", "#8CC5AB"),
  [[1890, 46, 150], [1944, 40, 110], [2150, 44, 170], [2200, 50, 110], [2330, 60, 150]].map(([x, w, h]) => r(x, 530 - h, w, h, "#2F7F88")).join(""),
  burj(2070, 532, .98, "#21606A", INK), sail(2256, 532, .8, "#FFFFFF", "#2A8C98"),
  p("M1860 530H2400V570Q2100 540 1860 560Z", "#F8E3B4"),
  glints([[1420, 640, 90], [1600, 610, 120], [1800, 650, 90], [1960, 610, 120], [2180, 640, 130]], "#7CCFC6"),
  p("M0 590Q260 540 620 600Q900 640 1080 700H0Z", "#2F6B5A"), [40, 180, 420, 660].map((x, i) => pine(x, 640 + (i % 2) * 14, 1.3, INK)).join(""),
].join("");
out("horizon.svg", 2400, 700, hz);
console.log(`Drew ${Object.keys(scenes).length} posters and the horizon`);
