const fs = require('fs'), path = require('path');
function walk(d) {
  for (const f of fs.readdirSync(d)) {
    if (['node_modules', '.git', '.expo', '.wrangler'].includes(f)) continue;
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (fs.statSync(p).size < 5) console.log('ПУСТОЙ:', p);
  }
}
walk('.');
console.log('Проверка завершена');