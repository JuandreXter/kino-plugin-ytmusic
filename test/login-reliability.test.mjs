import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const s=readFileSync('plugin.js','utf8');
assert.ok(!s.includes('doneWhen: { urlMatches: "*music.youtube.com*" }'), 'must not close browser on first Music URL');
for (const re of [/function cookieHealth\(/,/function resetAccountState\(/,/function loginIssue\(/,/onPressed: "check_session"/,/Verificando cuenta…/,/manual validation deferred/,/account_linked[\s\S]{0,900}resetAccountState/]) assert.match(s,re);
console.log('login reliability static regression checks: OK');
