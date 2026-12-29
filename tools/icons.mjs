// node tools/icons.mjs : draws the app icons from our own emblems with a local Chrome (CHROME and PUPPETEER may point elsewhere)
import { mkdirSync, writeFileSync } from 'node:fs';
import { emblem, fir } from '../src/emblems.js';
const { default: pp } = await import(process.env.PUPPETEER || 'puppeteer-core');
// 512 units. scale: size of the drum. Everything that matters stays inside the middle 80% circle of the maskable one.
export const art = (k, radius = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><clipPath id="c"><rect width="512" height="512" rx="${radius}"/></clipPath><radialGradient id="g" cx=".5" cy=".42" r=".62"><stop offset="0" stop-color="#2f6b54"/><stop offset="1" stop-color="#163a2c"/></radialGradient></defs><g clip-path="url(#c)"><rect width="512" height="512" fill="url(#g)"/>
<g opacity=".55">${[[60, 372, 2.3], [150, 356, 1.7], [372, 356, 1.8], [458, 374, 2.4]].map(([x, y, s]) => fir(x, y, s)).join('')}</g>
<path d="M0 372C90 340 170 352 256 360C350 368 430 340 512 362V512H0Z" fill="#e6ecec"/><path d="M0 430C120 404 250 446 360 428C430 416 480 424 512 432V512H0Z" fill="#cfdade"/>
<ellipse cx="${256 + 20}" cy="${256 + 39 * k}" rx="${46 * k}" ry="${7 * k}" fill="#8fa3ae" opacity=".6"/>
<g transform="translate(${256 - 50 * k} ${246 - 56 * k}) scale(${k})">${emblem('drum', 'green')}</g></g></svg>`;
mkdirSync('icons', { recursive: true });
const b = await pp.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: true }), p = await b.newPage();
for (const [name, size, k, r] of [['icon-192', 192, 3.6, 96], ['icon-512', 512, 3.6, 96], ['maskable-192', 192, 2.8, 0], ['maskable-512', 512, 2.8, 0], ['apple-180', 180, 3.4, 0]]) {
  await p.setViewport({ width: size, height: size });
  await p.setContent(`<style>*{margin:0}svg{display:block;width:${size}px}</style>${art(k, r)}`);
  await p.screenshot({ path: `icons/${name}.png`, omitBackground: r > 0 });
}
writeFileSync('icons/icon.svg', art(3.6, 96));
await b.close();
