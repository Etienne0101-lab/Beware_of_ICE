#!/usr/bin/env node
/* Generates sources.html from sources.json, in the Template v3 design.
   Re-run after editing sources.json:  node scripts/build-sources-page.js
   The <style> blocks are lifted verbatim from index.html (Template v3) and
   alerts.html (v4 additions: crumbs, orgcard), so the page matches the
   rest of the hub. Entry text comes only from sources.json — nothing here
   invents a source, a URL, or a phone number. */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const STAMP = 'GitHub Pages build v7 · Dec 5, 2026';

const CATS = [
  ['news', 'News & trackers', 'Noticias y rastreadores'],
  ['nonprofit', 'Nonprofits & legal aid', 'Organizaciones sin fines de lucro y ayuda legal'],
  ['coalition', 'Coalitions & alert networks', 'Coaliciones y redes de alerta'],
  ['rapid-response', 'Rapid-response hotlines', 'Líneas directas de respuesta rápida'],
  ['government', 'Government & official data', 'Gobierno y datos oficiales'],
  ['social', 'Social & community channels', 'Canales sociales y comunitarios'],
];
const CONSUMPTION = {
  rss: ['RSS feed', 'Feed RSS'],
  'bluesky-rss': ['Bluesky RSS', 'RSS de Bluesky'],
  dataset: ['Dataset', 'Conjunto de datos'],
  web: ['Web link', 'Enlace web'],
  phone: ['Phone hotline', 'Línea telefónica'],
  app: ['App', 'Aplicación'],
  manual: ['Manual / link only', 'Manual / solo enlace'],
};

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function telHref(phone) {
  return 'tel:+1' + phone.replace(/\D/g, '').replace(/^1/, '');
}

const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const alertsHtml = fs.readFileSync(path.join(ROOT, 'alerts.html'), 'utf8');
const styleMain = indexHtml.match(/<style>[\s\S]*?<\/style>/)[0];
const styleV4 = alertsHtml.match(/<style>\n\/\* ---- v4 additions[\s\S]*?<\/style>/)[0];
const inv = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources.json'), 'utf8'));
const sources = inv.sources;

let sections = '';
for (const [cat, en, es] of CATS) {
  const list = sources.filter((s) => s.category === cat);
  if (!list.length) continue;
  let cards = '';
  for (const s of list) {
    const cons = CONSUMPTION[s.consumption] || [s.consumption, s.consumption];
    let meta = '';
    if (s.phone) meta += ' · <a class="tel" href="' + telHref(s.phone) + '">' + esc(s.phone) + '</a>';
    if (s.feed) meta += ' · <a href="' + esc(s.feed) + '" target="_blank" rel="noopener">Feed</a>';
    cards += '    <div class="orgcard">\n'
      + '      <div class="cat">' + esc(cons[0]) + '</div>\n'
      + '      <h3><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.name) + '</a></h3>\n'
      + '      <p>' + esc(s.what) + '</p>\n'
      + '      <p class="small"><strong><span class="en">Coverage:</span><span class="es">Cobertura:</span></strong> ' + esc(s.coverage) + meta + '</p>\n'
      + (s.notes ? '      <p class="small">' + esc(s.notes) + '</p>\n' : '')
      + '    </div>\n';
  }
  sections += '<section class="plain">\n'
    + '  <div class="kicker blue"><span class="en">' + esc(en) + '</span><span class="es">' + esc(es) + '</span></div>\n'
    + '  <h2><span class="en">' + esc(en) + ' (' + list.length + ')</span><span class="es">' + esc(es) + ' (' + list.length + ')</span></h2>\n'
    + '  <div class="orggrid">\n' + cards + '  </div>\n</section>\n\n';
}

const counts = {};
for (const s of sources) counts[s.category] = (counts[s.category] || 0) + 1;
const total = sources.length;
const rssCount = sources.filter((s) => s.consumption === 'rss' || s.consumption === 'bluesky-rss').length;
const phoneCount = sources.filter((s) => s.phone).length;

const html = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />\n<meta name="color-scheme" content="light dark" />\n<link rel="icon" href="data:," />\n<title>Sources — Beware of ICE</title>\n<meta name="description" content="Every source behind the Beware of ICE feed and map: ' + total + ' live sources — news trackers, nonprofits, coalitions, rapid-response hotlines, government data, and social channels — with how each one is consumed." />\n<link rel="canonical" href="https://etienne0101-lab.github.io/Beware_of_ICE/sources.html" />\n' + styleMain + '\n' + styleV4 + '\n</head>\n<body>\n<div class="wrap">\n\n<div class="topbar">\n  <strong>STOPICE &middot; ICE OUT &mdash; QR HUB</strong>\n  <div class="langtoggle" role="group" aria-label="Language / Idioma">\n    <button id="btnEn" aria-pressed="true" onclick="setLang(\'en\')">EN</button>\n    <button id="btnEs" aria-pressed="false" onclick="setLang(\'es\')">ES</button>\n  </div>\n</div>\n<div class="crumbs"><a href="index.html">Hub</a><span aria-hidden="true"> &middot; </span><a href="report.html">Report</a><span aria-hidden="true"> &middot; </span><a href="call.html">Call</a><span aria-hidden="true"> &middot; </span><a href="legal-help.html">Legal Help</a><span aria-hidden="true"> &middot; </span><a href="locator.html">Locator</a><span aria-hidden="true"> &middot; </span><a href="legal-aid.html">Legal Aid</a><span aria-hidden="true"> &middot; </span><a href="court.html">Court Case</a><span aria-hidden="true"> &middot; </span><a href="alerts.html">Alerts</a><span aria-hidden="true"> &middot; </span><a href="feed.html">Activity Feed</a><span aria-hidden="true"> &middot; </span><span aria-current="page">Sources</span></div>\n\n<header class="hero">\n  <div class="eyebrow"><span class="en">Sources &middot; Where every alert comes from</span><span class="es">Fuentes &middot; De d&oacute;nde viene cada alerta</span></div>\n  <h1><span class="en">Every source, in the open.</span><span class="es">Todas las fuentes, a la vista.</span></h1>\n  <p class="lede en">' + total + ' live sources feed this hub — ' + rssCount + ' by RSS, the rest by dataset, web link, phone, or app. Each entry says what the source publishes, where it covers, and exactly how our feed consumes it.</p>\n  <p class="lede es">' + total + ' fuentes en vivo alimentan este centro — ' + rssCount + ' por RSS, el resto por conjunto de datos, enlace web, teléfono o aplicación. Cada entrada dice qué publica la fuente, qué zona cubre y exactamente cómo la consume nuestro feed.</p>\n  <details class="honest">\n    <summary><span class="en">Read this first — what no source can show you</span><span class="es">Lee esto primero — lo que ninguna fuente puede mostrarte</span></summary>\n    <p><span class="en">No single source shows live ICE-officer locations, and no government agency publishes them. Crowdsourced reports are <strong>tips</strong>, not confirmations — corroborate every one with a local rapid-response network before treating it as confirmed or sharing it further. Our feed labels every item by its source and whether it is a <strong>sighting</strong> (a crowdsourced tip, always marked unverified) or <strong>news</strong> (policy, litigation, or an official release — never plotted as a sighting). Statistics from datasets (removals, detention counts) are numbers about the system, never map alerts. Sources that were removed, shut down, or never had a verified address are not listed here at all.</span>\n    <span class="es">Ninguna fuente muestra la ubicación en vivo de los agentes de ICE, y ninguna agencia del gobierno las publica. Los reportes comunitarios son <strong>avisos</strong>, no confirmaciones — corrobora cada uno con una red local de respuesta rápida antes de tratarlo como confirmado o compartirlo. Nuestro feed etiqueta cada elemento por su fuente y si es un <strong>avistamiento</strong> (un aviso comunitario, siempre marcado sin verificar) o una <strong>noticia</strong> (política, litigio o comunicado oficial — nunca se marca como avistamiento). Las estadísticas de los conjuntos de datos (deportaciones, cifras de detención) son números sobre el sistema, nunca alertas en el mapa. Las fuentes eliminadas, cerradas o sin dirección verificada no aparecen aquí.</span></p>\n  </details>\n</header>\n\n' + sections
  + '<section class="plain">\n  <div class="kicker"><span class="en">How the feed uses them</span><span class="es">Cómo las usa el feed</span></div>\n  <h2><span class="en">Machine-readable first, human-verified always</span><span class="es">Primero lo legible por máquina, siempre verificado por personas</span></h2>\n  <p><span class="en">The automated feed polls the verified RSS feeds (ACLU, NILC, American Immigration Council, ICE.gov, and the Bluesky accounts listed above) and the Strait Research and Vera Institute datasets. Everything else on this page is link-out or phone-only: it is here so you can check it yourself, and so a local rapid-response network can confirm a tip. ' + phoneCount + ' hotlines are listed with their numbers. The full inventory lives in <a href="sources.json">sources.json</a>, and the feed itself in <a href="feed.html">the Activity Feed</a>.</span><span class="es">El feed automático consulta los feeds RSS verificados (ACLU, NILC, American Immigration Council, ICE.gov y las cuentas de Bluesky listadas arriba) y los conjuntos de datos de Strait Research y Vera Institute. Todo lo demás en esta página es solo enlace o teléfono: está aquí para que puedas consultarlo tú mismo y para que una red local de respuesta rápida pueda confirmar un aviso. Hay ' + phoneCount + ' líneas directas con sus números. El inventario completo está en <a href="sources.json">sources.json</a>, y el feed en <a href="feed.html">el Feed de Actividad</a>.</span></p>\n</section>\n\n</div>\n\n<nav class="actionbar" aria-label="Quick actions">\n  <div class="inner">\n    <a class="a" href="report.html"><span class="en">Report</span><span class="es">Reportar</span></a>\n    <a class="b" href="call.html"><span class="en">Call</span><span class="es">Llamar</span></a>\n    <a class="c" href="legal-help.html"><span class="en">Legal Help</span><span class="es">Ayuda Legal</span></a>\n  </div>\n</nav>\n\n<script>\nfunction setLang(l){\n  document.body.classList.toggle(\'lang-es\', l===\'es\');\n  document.documentElement.lang = l;\n  document.getElementById(\'btnEn\').setAttribute(\'aria-pressed\', l===\'en\');\n  document.getElementById(\'btnEs\').setAttribute(\'aria-pressed\', l===\'es\');\n}\nif((navigator.language||\'\').toLowerCase().indexOf(\'es\')===0){ setLang(\'es\'); }\n</script>\n\n<p style="text-align:center;font-size:12px;color:#6b7280;margin:24px 0 8px">Beware of ICE &middot; ' + STAMP + '</p></body>\n</html>\n';

fs.writeFileSync(path.join(ROOT, 'sources.html'), html);
console.log('wrote sources.html: ' + total + ' sources in ' + CATS.length + ' groups, ' + html.length + ' bytes');
