import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const s=readFileSync('plugin.js','utf8');
assert.ok(s.includes('doneWhen: { urlMatches: "https://music.youtube.com/*" }'), 'must close the window at the END of the Google chain, on YouTube Music');
assert.ok(s.includes('config: { cookieA: null'), 'the screen logout must empty the cookie settings (Kino drops clearSettings from a screen)');
for (const re of [/function cookieHealth\(/,/function resetAccountState\(/,/function loginIssue\(/,/onPressed: "check_session"/,/Verificando cuenta…/,/manual validation deferred/,/account_linked[\s\S]{0,900}resetAccountState/]) assert.match(s,re);
console.log('login reliability static regression checks: OK');
