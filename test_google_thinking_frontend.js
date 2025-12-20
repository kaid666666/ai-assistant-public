const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('static/app.js', 'utf8');
const helpers = source.slice(source.indexOf('        function isGoogleAgentOption('),
    source.indexOf('        function renderGoogleThinkingPanel()'));
const values = new Map();
const context = vm.createContext({
    URL, defaultOpenAIBaseUrl: '',
    apiTypeSelect: {value: 'openai'}, openaiModelSelect: {value: 'flash'},
    currentOpenAIProfileId: 'managed:google', selectedReasoningEffort: 'max',
    currentOpenAIProfile: () => ({chat_models: [
        {model: 'flash', reasoning_efforts: ['low', 'medium', 'high']},
        {model: 'pro', reasoning_efforts: ['low', 'high']},
        {model: 'image', reasoning_efforts: []}
    ]}),
    reasoningOptions: ['', 'low', 'medium', 'high', 'xhigh', 'max'].map(id => ({id})),
    localStorage: {getItem: key => values.get(key)}
});
vm.runInContext(helpers, context);
const run = code => vm.runInContext(code, context);
assert.equal(run('effectiveReasoningEffort()'), ''); // Never inherit max from another provider.
values.set('googleReasoning:managed:google:flash', 'high');
assert.equal(run('effectiveReasoningEffort()'), 'high');
context.openaiModelSelect.value = 'pro';
values.set('googleReasoning:managed:google:pro', 'medium');
assert.equal(run('effectiveReasoningEffort()'), '');
assert.equal(run('availableReasoningOptions().map(x=>x.id).join(",")'), ',low,high');
context.openaiModelSelect.value = 'image';
assert.equal(run('availableReasoningOptions().length'), 1);
context.openaiModelSelect.value = 'flash';
context.currentOpenAIProfileId = 'managed:another-google';
assert.equal(run('effectiveReasoningEffort()'), '');
context.currentOpenAIProfileId = 'managed:google';
assert.equal(run('effectiveReasoningEffort()'), 'high');
context.currentOpenAIProfile = () => ({});
assert.equal(run('effectiveReasoningEffort()'), 'max');
assert.equal(run('availableReasoningOptions().length'), 6);
context.currentOpenAIProfile = () => ({managed:true,chat_models:[{model:'gemini-3.8-live-extended-thinking',live_api:true}]});
context.openaiModelSelect.value = 'gemini-3.8-live-extended-thinking';
assert.equal(run('currentGoogleLiveModel()'),'gemini-3.8-live-extended-thinking');
assert.equal(run('availableReasoningOptions().map(x=>x.id).join(",")'),'low,medium,high');
assert.equal(run('effectiveReasoningEffort()'),'low');
values.set('googleReasoning:managed:google:gemini-3.8-live-extended-thinking', 'high');
assert.equal(run('effectiveReasoningEffort()'),'high');
values.set('googleReasoning:managed:google:gemini-3.8-live-extended-thinking', 'max');
assert.equal(run('effectiveReasoningEffort()'),'low');
context.currentOpenAIProfile = () => ({base_url:'https://generativelanguage.googleapis.com/v1beta/openai/v1'});
context.openaiModelSelect.value = 'gemini-3.8-live';
assert.equal(run('currentGoogleLiveModel()'),'gemini-3.8-live');
assert.equal(run('availableReasoningOptions().length'),1);
context.currentOpenAIProfile = () => ({base_url:'https://example.com/v1'});
assert.equal(run('currentGoogleLiveModel()'),'');
assert.equal(run('effectiveReasoningEffort()'),'max');
context.openaiModelSelect.value='models/antigravity-preview-09-2026';
context.currentOpenAIProfile=()=>({managed:true,chat_models:[{model:context.openaiModelSelect.value,agent_api:true}]});
assert.equal(run('currentGoogleAgentModel()'),true);
assert.equal(run('effectiveReasoningEffort()'),'');
context.currentOpenAIProfile=()=>({base_url:'https://generativelanguage.googleapis.com/v1beta/openai'});
assert.equal(run('currentGoogleAgentModel()'),true);
context.currentOpenAIProfile=()=>({base_url:'https://other.example/v1'});
assert.equal(run('currentGoogleAgentModel()'),false);
assert.match(source, /reasoning_effort: effectiveReasoningEffort\(\)/);
assert.match(source, /reasoningModeButton\.hidden = currentGoogleAgentModel\(\)/);
console.log('Google reasoning: per-channel/model state, supported levels, other providers and send path passed');

(async () => {
    const session = new Map();
    context.currentUser = {id:'agent-user'};
    context.currentOpenAIProfile = () => ({managed:true,chat_models:[{model:context.openaiModelSelect.value,agent_api:true}]});
    context.sessionStorage = {getItem:key=>session.get(key),setItem:(key,value)=>session.set(key,value)};
    context.document = {getElementById:()=>({open:false})};
    context.confirmAction = async()=>false;
    assert.equal(await run('ensureAgentConsent()'),false);
    context.confirmAction = async()=>true;
    assert.equal(await run('ensureAgentConsent()'),true);
    context.confirmAction = async()=>{throw Error('must not ask twice in one user/profile session');};
    assert.equal(await run('ensureAgentConsent()'),true);
    context.currentUser = {id:'another-user'};
    context.confirmAction = async()=>false;
    assert.equal(await run('ensureAgentConsent()'),false);
    console.log('Agent first-use confirmation, cancel, session memory and account isolation passed');
})().catch(error=>{console.error(error);process.exitCode=1;});
