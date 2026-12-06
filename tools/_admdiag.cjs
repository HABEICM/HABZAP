'use strict';
const t = require('fs').readFileSync('site/admin.html', 'utf8');
console.log('size:', t.length);
// how is page switching done?
const nav = t.match(/data-page="(\w+)"/g);
console.log('data-page attrs:', nav ? [...new Set(nav)].join(' ') : 'none');
// find the click wiring
const ci = t.indexOf("data-page");
const js = t.match(/<script>([\s\S]*?)<\/script>/);
const script = js ? js[1] : '';
console.log('script size:', script.length);
// page switch function
const sw = script.match(/function\s+show\w*\([\s\S]{0,300}/) || script.match(/data-page[\s\S]{0,200}/);
console.log('--- switch mechanism ---');
const pg = script.indexOf("'data-page'");
if (pg >= 0) console.log(script.slice(pg - 200, pg + 500));
else console.log('no data-page wiring in script!');
// session storage
console.log('sessionStorage used:', script.includes('sessionStorage'), '| localStorage:', script.includes('localStorage'));
// pages containers
const containers = t.match(/id="pg-\w+"/g);
console.log('page containers:', containers ? containers.join(' ') : 'none');
const dashboard = t.includes('loadDashboard');
console.log('loadDashboard fn:', dashboard);