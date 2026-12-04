const assert = require('assert');
const Ajv2019 = require('ajv/dist/2019');

const schema = require('../schemas/workflow-definition.schema.json');
const validate = new Ajv2019({ strict: false, allErrors: true }).compile(schema);
const labels = label => [{ language: 'en', label }];
const script = code => ({ type: 'L', encoding: 'NAT', code });
const boundary = () => ({ onError: [{ action: 2, transition: 'recover' }] });

// Complete workflow documents exercise the shared transition's combined allOf rules.
// Validating definitions.availableIn alone would miss the conflicting null-only branch.
const document = (triggerType = 0, scope = 'global') => {
  const transition = {
    key: 'recover', target: 'failed', triggerType, versionStrategy: 'Minor', labels: labels('Recover')
  };
  if (triggerType === 2) transition.timer = script('return TimeSpan.FromMinutes(1);');
  if (triggerType === 3) transition.event = { mapping: script('return new EventMappingResult();') };

  const attributes = {
    type: 'F', labels: labels('Recovery'),
    startTransition: {
      key: 'start', target: 'processing', triggerType: 0, versionStrategy: 'Minor', labels: labels('Start')
    },
    states: [
      { key: 'processing', stateType: 1, versionStrategy: 'Minor', labels: labels('Processing') },
      { key: 'review', stateType: 2, versionStrategy: 'Minor', labels: labels('Review') },
      { key: 'failed', stateType: 3, versionStrategy: 'Minor', labels: labels('Failed') }
    ],
    sharedTransitions: [transition]
  };
  if (scope === 'global') attributes.errorBoundary = boundary();
  if (scope === 'state') attributes.states[0].errorBoundary = boundary();
  if (scope === 'task') attributes.states[0].onEntries = [{
    order: 1,
    task: { key: 'work', domain: 'test', flow: 'sys-tasks', version: '1.0.0' },
    mapping: script('return null;'), errorBoundary: boundary()
  }];
  if (scope === 'timeout') attributes.errorBoundary = { onTimeout: { action: 2, transition: 'failed' } };

  return {
    key: 'recovery', domain: 'test', flow: 'sys-flows', flowVersion: '1.0.0',
    version: '1.0.0', tags: [], attributes
  };
};

const validForms = [
  ['omitted', undefined], ['null', null], ['empty', []], ['strings', ['review']],
  ['objects', [{ state: 'review', roles: [{ role: 'test.reviewer', grant: 'allow' }] }]],
  ['mixed', ['processing', { state: 'review', roles: [{ role: 'test.reviewer', grant: 'deny' }] }]]
];
const invalidForms = [
  42, 'review', {}, [null], [42], [{}], [{ state: 42 }], ['Invalid State'],
  [{ state: 'review', roles: [{ role: 'test.reviewer', grant: 'invalid' }] }],
  [{ state: 'review', unexpected: true }]
];
let checked = 0;
const failures = [];
const check = (name, input, expected, errorPath) => {
  const actual = validate(input);
  checked++;
  if (actual !== expected || (!expected && !validate.errors.some(error => error.instancePath.startsWith(errorPath)))) {
    failures.push(`${name}: expected ${expected}, got ${actual}: ${JSON.stringify(validate.errors)}`);
  }
};

// An error-boundary reference never changes the allowed shape of the referenced transition.
for (const trigger of [0, 2, 3]) {
  for (const scope of ['none', 'global', 'state', 'task', 'timeout']) {
    for (const [name, availableIn] of validForms) {
      const input = document(trigger, scope);
      if (availableIn !== undefined) input.attributes.sharedTransitions[0].availableIn = availableIn;
      check(`shared ${trigger}, ${scope}, ${name}`, input, true);
    }
  }
  for (const availableIn of invalidForms) {
    const input = document(trigger);
    input.attributes.sharedTransitions[0].availableIn = availableIn;
    check(`shared ${trigger}, malformed availableIn ${JSON.stringify(availableIn)}`, input, false,
      '/attributes/sharedTransitions/0/availableIn');
  }
}

// The shared definition also governs these manual workflow-level transitions.
for (const kind of ['cancel', 'exit', 'updateData']) {
  for (const [name, availableIn] of validForms) {
    const input = document();
    const transition = input.attributes.sharedTransitions.pop();
    if (kind === 'updateData') transition.target = '$self';
    if (availableIn !== undefined) transition.availableIn = availableIn;
    input.attributes[kind] = transition;
    check(`${kind}, ${name}`, input, true);
  }
  for (const availableIn of invalidForms) {
    const input = document();
    const transition = input.attributes.sharedTransitions.pop();
    if (kind === 'updateData') transition.target = '$self';
    transition.availableIn = availableIn;
    input.attributes[kind] = transition;
    check(`${kind}, malformed availableIn ${JSON.stringify(availableIn)}`, input, false,
      `/attributes/${kind}/availableIn`);
  }
}

// Availability changes must not relax the other trigger-specific requirements.
for (const [name, trigger, mutate, errorPath] of [
  ['scheduled requires timer', 2, transition => { delete transition.timer; }, '/attributes/sharedTransitions/0'],
  ['scheduled rejects null timer', 2, transition => { transition.timer = null; }, '/attributes/sharedTransitions/0/timer'],
  ['event requires mapping', 3, transition => { delete transition.event; }, '/attributes/sharedTransitions/0'],
  ['event rejects empty mapping', 3, transition => { transition.event = {}; }, '/attributes/sharedTransitions/0/event'],
  ['manual rejects timer', 0, transition => { transition.timer = script('return null;'); }, '/attributes/sharedTransitions/0/timer'],
  ['event rejects timer', 3, transition => { transition.timer = script('return null;'); }, '/attributes/sharedTransitions/0/timer']
]) {
  const input = document(trigger);
  input.attributes.sharedTransitions[0].availableIn = ['review'];
  mutate(input.attributes.sharedTransitions[0]);
  check(name, input, false, errorPath);
}

const inlineTransition = document();
inlineTransition.attributes.errorBoundary.onError[0].transition = { key: 'recover', availableIn: ['review'] };
check('boundary transition remains a string reference', inlineTransition, false,
  '/attributes/errorBoundary/onError/0/transition');

// executionType (vnext#1003): optional S/A on flow, shared/state transitions and startTransition.
for (const value of ['S', 'A']) {
  const flow = document(); flow.attributes.executionType = value;
  check(`flow executionType ${value}`, flow, true);
  const shared = document(); shared.attributes.sharedTransitions[0].executionType = value;
  check(`shared transition executionType ${value}`, shared, true);
  const start = document(); start.attributes.startTransition.executionType = value;
  check(`start transition executionType ${value}`, start, true);
}
// Absent is fine (non-breaking) — the base document() carries no executionType anywhere.
check('executionType omitted everywhere', document(), true);
// Only the two upper-case codes S and A are accepted (the old SYNC/ASYNC are no longer valid).
for (const [name, bad] of [['lower-case', 's'], ['old-code-sync', 'SYNC'], ['old-code-async', 'ASYNC'], ['unknown', 'BACKGROUND'], ['wrong-type', true], ['null', null]]) {
  const flow = document(); flow.attributes.executionType = bad;
  check(`flow executionType rejects ${name}`, flow, false, '/attributes/executionType');
  const shared = document(); shared.attributes.sharedTransitions[0].executionType = bad;
  check(`shared executionType rejects ${name}`, shared, false, '/attributes/sharedTransitions/0/executionType');
}

// priority: evaluation order among a state's automatic transitions (vnext#1133).
const withStateTransition = (extra = {}) => {
  const input = document();
  input.attributes.states[0].transitions = [{
    key: 'auto-fail', target: 'failed', triggerType: 1, versionStrategy: 'Minor', labels: labels('Auto'),
    rule: script('return true;'), ...extra
  }];
  return input;
};
const transitionPath = '/attributes/states/0/transitions/0';
check('priority 1 on a state auto transition', withStateTransition({ priority: 1 }), true);
check('priority omitted', withStateTransition(), true);
for (const [name, bad] of [['0', 0], ['2.5', 2.5], ['string', '1']]) {
  check(`priority ${name}`, withStateTransition({ priority: bad }), false, `${transitionPath}/priority`);
}
check('priority on a manual transition', withStateTransition({ triggerType: 0, rule: undefined, priority: 1 }), false, transitionPath);
check('priority on a DefaultAutoTransition',
  withStateTransition({ triggerKind: 10, rule: undefined, priority: 1 }), false, transitionPath);
const sharedWithPriority = document(); sharedWithPriority.attributes.sharedTransitions[0].priority = 1;
check('priority on a shared transition', sharedWithPriority, false, '/attributes/sharedTransitions/0');
const startWithPriority = document(); startWithPriority.attributes.startTransition.priority = 1;
check('priority on the start transition', startWithPriority, false, '/attributes/startTransition');

// schemas: rule-based transition schema selection, next to the single schema.
const schemaRef = key => ({ key, domain: 'test', flow: 'sys-schemas', version: '1.0.0' });
const ruleEntries = [
  { rule: script('return true;'), schema: schemaRef('corporate') },
  { schema: schemaRef('retail') }
];
const withManualSchemas = schemas => {
  const input = withStateTransition({ triggerType: 0, rule: undefined, schemas });
  return input;
};
check('schemas array on a manual state transition', withManualSchemas(ruleEntries), true);
check('schemas wrapped form', withManualSchemas({ schemas: ruleEntries }), true);
check('schemas next to schema', withStateTransition({ triggerType: 0, rule: undefined, schema: schemaRef('one'), schemas: ruleEntries }), true);
check('schemas empty array', withManualSchemas([]), false, `${transitionPath}/schemas`);
check('schemas entry without schema', withManualSchemas([{ rule: script('return true;') }]), false, `${transitionPath}/schemas`);
check('schemas entry with an unknown property', withManualSchemas([{ schema: schemaRef('x'), loadData: true }]), false, `${transitionPath}/schemas`);
check('schemas on an automatic transition', withStateTransition({ schemas: ruleEntries }), false, transitionPath);
check('schemas on a DefaultAutoTransition', withStateTransition({ triggerKind: 10, rule: undefined, schemas: ruleEntries }), false, transitionPath);
const scheduledWithSchemas = document(2); scheduledWithSchemas.attributes.sharedTransitions[0].schemas = ruleEntries;
check('schemas on a scheduled shared transition', scheduledWithSchemas, false, '/attributes/sharedTransitions/0');
const manualSharedWithSchemas = document(); manualSharedWithSchemas.attributes.sharedTransitions[0].schemas = ruleEntries;
check('schemas on a manual shared transition', manualSharedWithSchemas, true);
const startWithSchemas = document(); startWithSchemas.attributes.startTransition.schemas = ruleEntries;
check('schemas on the start transition', startWithSchemas, true);
for (const kind of ['cancel', 'exit', 'updateData']) {
  const input = document();
  input.attributes[kind] = { key: kind.toLowerCase(), target: kind === 'updateData' ? '$self' : 'failed', triggerType: 0, versionStrategy: 'Minor', labels: labels(kind), schemas: ruleEntries };
  check(`schemas on ${kind}`, input, true);
}

// Initial state is optional (the runtime supplies an implicit '$start' source state):
// zero Initial states are valid, two are not, and startTransition.target stays mandatory.
const noInitial = () => {
  const input = document();
  input.attributes.startTransition.target = 'step-1';
  input.attributes.states = [
    { key: 'step-1', stateType: 5, subType: 0, versionStrategy: 'Minor', labels: labels('Step 1'),
      transitions: [{ key: 'finish', target: 'done', triggerType: 0, versionStrategy: 'Minor', labels: labels('Finish') }] },
    { key: 'done', stateType: 3, subType: 1, versionStrategy: 'Minor', labels: labels('Done'), transitions: [] }
  ];
  delete input.attributes.sharedTransitions;
  return input;
};
check('no Initial state is valid', noInitial(), true);
const twoInitial = noInitial();
twoInitial.attributes.states.forEach(state => { state.stateType = 1; });
check('two Initial states rejected', twoInitial, false, '/attributes/states');
const noTarget = noInitial(); delete noTarget.attributes.startTransition.target;
check('startTransition without target rejected', noTarget, false, '/attributes/startTransition');
for (const bad of ['', '$start', '$self']) {
  const input = noInitial(); input.attributes.startTransition.target = bad;
  check(`startTransition target ${JSON.stringify(bad)} rejected`, input, false, '/attributes/startTransition/target');
}

// variableKey: optional slot name for the entry's response in ScriptContext.TaskResponse.
const withVariableKey = value => {
  const doc = document(0, 'task');
  doc.attributes.states[0].onEntries[0].variableKey = value;
  return doc;
};
check('variableKey omitted', document(0, 'task'), true);
check('variableKey identifier', withVariableKey('primaryChild'), true);
check('variableKey underscore start', withVariableKey('_child2'), true);
check('variableKey with hyphen', withVariableKey('primary-child'), false, '/attributes/states/0/onEntries/0/variableKey');
check('variableKey leading digit', withVariableKey('1child'), false, '/attributes/states/0/onEntries/0/variableKey');
check('variableKey empty', withVariableKey(''), false, '/attributes/states/0/onEntries/0/variableKey');
check('variableKey not string', withVariableKey(42), false, '/attributes/states/0/onEntries/0/variableKey');

// history (vnext#1006): 'none' | 'full'; 'none' constrains the flow to the one-shot shape.
const historyNone = () => {
  const input = document();
  delete input.attributes.sharedTransitions;
  delete input.attributes.errorBoundary;
  input.attributes.history = 'none';
  input.attributes.startTransition.target = 'work';
  input.attributes.states = [
    { key: 'work', stateType: 2, subType: 0, versionStrategy: 'Minor', labels: labels('Work'),
      transitions: [{ key: 'go', target: 'done', triggerType: 1, versionStrategy: 'Minor', labels: labels('Go') }] },
    { key: 'done', stateType: 3, subType: 1, versionStrategy: 'Minor', labels: labels('Done'), transitions: [] }
  ];
  return input;
};
check('history omitted', document(), true);
const historyFull = document(); historyFull.attributes.history = 'full';
check('history full keeps manual and shared transitions', historyFull, true);
check('history none minimal one-shot flow', historyNone(), true);
for (const bad of ['None', 'partial', null, true]) {
  const input = historyNone(); input.attributes.history = bad;
  check(`history rejects ${JSON.stringify(bad)}`, input, false, '/attributes/history');
}
const withSubFlowState = historyNone();
withSubFlowState.attributes.states.unshift({
  key: 'child', stateType: 4, subType: 0, versionStrategy: 'Minor', labels: labels('Child'),
  subFlow: { type: 'S', process: { key: 'child-flow', domain: 'test', flow: 'sys-flows', version: '1.0.0' }, mapping: script('return null;') },
  transitions: [{ key: 'after-child', target: 'work', triggerType: 1, versionStrategy: 'Minor', labels: labels('After') }]
});
check('history none accepts a SubFlow state with an automatic exit', withSubFlowState, true);
const multipleAutos = historyNone();
multipleAutos.attributes.states[0].transitions.push(
  { key: 'other', target: 'done', triggerType: 1, versionStrategy: 'Minor', labels: labels('Other'), rule: script('return true;') });
check('history none accepts several automatic transitions', multipleAutos, true);
const withSubProcessTask = historyNone();
withSubProcessTask.attributes.states[0].onEntries = [{
  order: 1, task: { key: 'start-sub', domain: 'test', flow: 'sys-tasks', version: '1.0.0' }, mapping: script('return null;')
}];
check('history none accepts tasks (SubProcess included)', withSubProcessTask, true);
for (const [name, mutate, errorPath] of [
  ['manual state transition', d => { d.attributes.states[0].transitions[0].triggerType = 0; }, '/attributes/states/0/transitions/0/triggerType'],
  ['scheduled state transition', d => { d.attributes.states[0].transitions[0].triggerType = 2; d.attributes.states[0].transitions[0].timer = script('return TimeSpan.FromMinutes(1);'); }, '/attributes/states/0/transitions/0/triggerType'],
  ['event state transition', d => { d.attributes.states[0].transitions[0].triggerType = 3; d.attributes.states[0].transitions[0].event = { mapping: script('return null;') }; }, '/attributes/states/0/transitions/0/triggerType'],
  ['shared transitions', d => { d.attributes.sharedTransitions = document().attributes.sharedTransitions; }, '/attributes/sharedTransitions'],
  ['timeout', d => { d.attributes.timeout = { key: 'expire', target: 'done', versionStrategy: 'Minor', timer: { reset: 'N', duration: 'PT1M' } }; }, '/attributes/timeout'],
  ['no Finish state', d => { d.attributes.states.pop(); d.attributes.states[0].transitions[0].target = '$self'; }, '/attributes/states'],
  ['non-Finish state without transitions', d => { d.attributes.states[0].transitions = []; }, '/attributes/states/0'],
  ['non-Finish state missing transitions', d => { delete d.attributes.states[0].transitions; }, '/attributes/states/0'],
  ['Wizard state', d => { d.attributes.states[0].stateType = 5; }, '/attributes/states/0/stateType'],
  ['Suspended subtype', d => { d.attributes.states[0].subType = 4; }, '/attributes/states/0/subType'],
  ['Busy subtype', d => { d.attributes.states[0].subType = 5; }, '/attributes/states/0/subType'],
  ['Human subtype', d => { d.attributes.states[0].subType = 6; }, '/attributes/states/0/subType'],
  ['long poll', d => { d.attributes.states[0].interaction = { longPoll: { terminate: true } }; }, '/attributes/states/0/interaction/longPoll']
]) {
  const input = historyNone();
  mutate(input);
  check(`history none rejects ${name}`, input, false, errorPath);
}
for (const kind of ['cancel', 'exit', 'updateData']) {
  const input = historyNone();
  input.attributes[kind] = { key: kind, target: kind === 'updateData' ? '$self' : 'done', triggerType: 0, versionStrategy: 'Minor', labels: labels(kind) };
  check(`history none rejects ${kind}`, input, false, `/attributes/${kind}`);
}
// Cycles and Finish reachability are runtime-only (WorkflowValidator); the schema accepts them.
const cycle = historyNone();
cycle.attributes.states[0].transitions[0].target = '$self';
check('history none cycle is left to the runtime', cycle, true);

// updateData.inputFormat (vnext#1233): merge or json-patch; a json-patch scope is a camelCase JSON Pointer, never the root
// or '-'; json-patch takes neither a mapping nor an output block. The runtime refuses json-patch on any other transition.
const withUpdateData = updateData => {
  const input = document(0, 'none');
  input.attributes.updateData = {
    key: 'update', target: '$self', triggerType: 0, versionStrategy: 'Minor', labels: labels('Update'), ...updateData
  };
  return input;
};
for (const [name, inputFormat] of [
  ['merge', { type: 'merge' }],
  ['json-patch', { type: 'json-patch' }],
  ['json-patch with scope', { type: 'json-patch', scope: '/documents' }],
  ['json-patch with a nested scope', { type: 'json-patch', scope: '/profile/address' }],
  ['json-patch with an index in scope', { type: 'json-patch', scope: '/documents/0' }],
  ['json-patch with an escaped segment', { type: 'json-patch', scope: '/a~1b/c~0d' }]
]) {
  check(`updateData inputFormat ${name}`, withUpdateData({ inputFormat }), true);
}
check('updateData json-patch with a null mapping', withUpdateData({ inputFormat: { type: 'json-patch' }, mapping: null }), true);
check('updateData merge with a mapping', withUpdateData({ inputFormat: { type: 'merge' }, mapping: script('return null;') }), true);
for (const [name, inputFormat] of [
  ['unknown type', { type: 'merge-patch' }],
  ['missing type', { scope: '/documents' }],
  ['unknown member', { type: 'json-patch', strict: true }],
  ['scope on merge', { type: 'merge', scope: '/documents' }],
  ['root scope', { type: 'json-patch', scope: '' }],
  ['scope without a leading slash', { type: 'json-patch', scope: 'documents' }],
  ['scope with "-"', { type: 'json-patch', scope: '/documents/-' }],
  ['PascalCase scope segment', { type: 'json-patch', scope: '/Documents' }],
  ['bad escape in scope', { type: 'json-patch', scope: '/a~2b' }],
  ['not an object', 'json-patch']
]) {
  check(`updateData rejects inputFormat ${name}`, withUpdateData({ inputFormat }), false, '/attributes/updateData');
}
check('updateData json-patch rejects a mapping',
  withUpdateData({ inputFormat: { type: 'json-patch' }, mapping: script('return null;') }), false, '/attributes/updateData');
const outputBlock = { set: { '$.a': '1' } };
check('updateData merge with an output block', withUpdateData({ inputFormat: { type: 'merge' }, output: outputBlock }), true);
check('updateData json-patch rejects an output block',
  withUpdateData({ inputFormat: { type: 'json-patch' }, output: outputBlock }), false, '/attributes/updateData');

assert.strictEqual(failures.length, 0, failures.join('\n'));
console.log(`${checked} workflow availableIn document cases passed.`);
