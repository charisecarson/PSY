const fs = require('fs'), vm = require('vm'), path = require('path');
const source = fs.readFileSync(path.join(__dirname, '../../../js/data.js'), 'utf8') + '\n;this.n=PRACTICES.length;this.short=Object.keys(SHORT).length;';
const run = drafts => { const ctx = { SHOW_DRAFTS: drafts }; vm.createContext(ctx); vm.runInContext(source, ctx); return ctx; };
const live = run(false), all = run(true);
module.exports = { published: live.n, withDrafts: all.n, short: live.short };
