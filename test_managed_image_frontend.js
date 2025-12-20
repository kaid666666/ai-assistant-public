// Execute the actual sendMessage guards, not a rewritten approximation.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, 'static/app.js'), 'utf8');
const start = source.indexOf("            if (apiType === imageGenerationApiType && requestFiles.length)");
const end = source.indexOf('            const requestModeTags = ', start);
assert(start >= 0 && end > start);
const run = new Function('apiType', 'requestImages', 'requestFiles', 'baseMessage', 'qrModeActive',
    'imageGenerationApiType', 'showToast', source.slice(start, end) + '\nreturn true;');
for (const test of [
    ['managed-image', ['data:image/png;base64,aQ=='], [], '修改背景', true],
    ['managed-image', [], [], '画一只猫', true],
    ['managed-image', ['image'], [], '', false],
    ['managed-image', ['image'], [{name: 'a.py'}], '修改背景', false],
    ['openai', ['image'], [{name: 'a.py'}], '分析', true],
    ['ollama', ['image'], [], '分析', true],
    ['pollinations-text', ['image'], [], '分析', false],
]) {
    const [api, images, files, prompt, expected] = test;
    const toasts = [];
    const result = run(api, images, files, prompt, false, 'managed-image', msg => toasts.push(msg));
    assert.equal(result === true, expected, `${api}: ${prompt}`);
    assert.equal(toasts.length, expected ? 0 : 1);
}
const emitStart = source.indexOf("socket.emit('managed_image', {");
const emitEnd = source.indexOf('});', emitStart);
assert.match(source.slice(emitStart, emitEnd), /images:\s*requestImages/);
console.log('Managed image frontend guards and image forwarding: 7 cases passed');
