const fs = require('fs');
const src = fs.readFileSync('02_functions.sql', 'utf8');
// statements end with "end $$;" on their own line
const parts = src.split(/(?=end \$\$;)/).filter(p => p.trim().length > 5);
console.log('chunks:', parts.length, parts.map(p => p.length));
fs.rmSync('chunks', { recursive: true, force: true });
fs.mkdirSync('chunks');
parts.forEach((p, i) => fs.writeFileSync(`chunks/c${String(i).padStart(2, '0')}.sql`, p.endsWith('$$;') ? p : p + '\n'));
const pol = fs.readFileSync('03_policies.sql', 'utf8');
fs.writeFileSync('chunks/c99_policy.sql', pol);
console.log('policy len:', pol.length);