const fs = require('fs');
const src = fs.readFileSync('02_functions.sql', 'utf8');
// statements end with "end $$;" — split AFTER the closer (lookbehind) so each chunk is complete
const parts = src.split(/(?<=\$\$;)/).filter(p => p.trim().length > 5);
console.log('chunks:', parts.length, parts.map(p => p.length));
fs.rmSync('chunks', { recursive: true, force: true });
fs.mkdirSync('chunks');
parts.forEach((p, i) => fs.writeFileSync(`chunks/s${String(i).padStart(2, '0')}.sql`, p));
console.log('every chunk ends with $$;:', parts.every(p => p.includes('$$;')));