# Workflow Definition - Constraint Matrix
> Source: `schemas/workflow-definition.schema.json`
> Generated: 2026-05-14

---

## Envelope

| Field | Type | Required | Constraint |
|-------|------|----------|------------|
| key | string | Yes | `^[a-z0-9-]+$` |
| flow | string | Yes | `^[a-z0-9-]+$` |
| flowVersion | string | Yes | `^\d+\.\d+\.\d+(-[a-zA-Z]+\.\d+)?$` |
| domain | string | Yes | `^[a-z0-9-]+$` |
| version | string | Yes | `^\d+\.\d+\.\d+(-[a-zA-Z]+\.\d+)?$` |
| tags | string[] | Yes | - |
| _comment | string | No | - |
| $schema | string | No | JSON Schema reference |

---

## Attributes

| Field | Type | Required | Nullable | Description |
|-------|------|----------|----------|-------------|
| type | enum | Yes | No | `C` (Core), `F` (Flow), `S` (SubFlow), `P` (Sub Process) |
| labels | languageLabel[] | Yes | No | minItems: 1 |
| states | state[] | Yes | No | At most one initial state (stateType: 1) may be declared; when none is declared the runtime's implicit `$start` state is the start transition's source |
| startTransition | startTransition | Yes | No | triggerType must be 0 (Manual) |
| timeout | workflowTimeout | No | Yes | Workflow-level timeout configuration |
| functions | reference[] | No | No | Functions used in the workflow |
| features | reference[] | No | No | Features (extensions) used in the workflow |
| sharedTransitions | sharedTransition[] | No | No | Shared transitions across multiple states |
| extensions | reference[] | No | No | Extensions used in the workflow |
| errorBoundary | errorBoundary | No | Yes | Global error boundary (since 0.0.39) |
| cancel | cancelTransition | No | Yes | Cancel transition, manual only (since 0.0.44) |
| exit | exitTransition | No | Yes | Exit transition, manual only (since 0.0.44) |
| updateData | updateDataTransition | No | Yes | Update data transition, manual only (since 0.0.44) |
| schema | object | No | No | Master schema definition (`schema.schema`: reference) |
| queryRoles | roleGrant[] | No | No | Root-level query roles. Used when state has no queryRoles. DENY overrides ALLOW |
| history | enum | No | No | `none` \| `full` (default `full`). `none` marks a one-shot flow (vnext#1006) — see [history: none constraints](#history-none-constraints) |

---

## history: none constraints

`attributes.history: "none"` marks a one-shot flow: the runtime writes no `InstanceTransitions` / `InstanceTasks`
rows and a single buffered `InstancesData` row (vnext#1006). The flow must start, run only automatic transitions and
always finish. When `history` is `none`:

| Rule | Enforced by |
|------|-------------|
| At least one Finish state (`stateType: 3`) | Schema + runtime |
| Every state transition has `triggerType: 1` (Automatic) | Schema + runtime |
| Every non-Finish state (SubFlow states included) has at least one transition | Schema + runtime |
| No `sharedTransitions`, `cancel`, `exit`, `updateData` | Schema + runtime |
| No workflow `timeout`, no `subFlow.overrides.timeout` | Schema + runtime |
| No `interaction.longPoll`, no Wizard state (`stateType: 5`), no `subType` 4 / 5 / 6 | Schema + runtime |
| `startTransition` stays manual; a workflow-level `event` start, SubFlow states and SubProcess tasks are allowed | — |
| Every state can reach a Finish state (no cycles or dead ends) | Runtime only (publish) |
| A SubFlow child started by a `none` parent is itself `none` | Runtime only (child start) |

## Definitions Reference

### triggerType (State Transition)
| Value | Name | Since |
|-------|------|-------|
| 0 | Manual | 0.0.1 |
| 1 | Automatic | 0.0.1 |
| 2 | Scheduled | 0.0.40 |
| 3 | Event | 0.0.42 |

### triggerType (Shared Transition)
| Value | Name | Since |
|-------|------|-------|
| 0 | Manual | 0.0.1 |
| 2 | Scheduled | 0.0.1 |
| 3 | Event | 0.0.1 |

> Auto (1) is **not supported** in shared transitions.

### triggerKind
| Value | Name | Since |
|-------|------|-------|
| 0 | Not applicable | 0.0.1 |
| 10 | Default auto transition | 0.0.1 |

### versionStrategy
| Value | Description | Since |
|-------|-------------|-------|
| None | No version update | 0.0.1 |
| Patch | Patch version update | 0.0.1 |
| Minor | Minor version update | 0.0.1 |
| Major | Major version update | 0.0.1 |

### stateType
| Value | Name | Since |
|-------|------|-------|
| 1 | Initial | 0.0.1 |
| 2 | Intermediate | 0.0.1 |
| 3 | Final | 0.0.1 |
| 4 | SubFlow | 0.0.1 |
| 5 | Wizard | 0.0.40 |

### stateSubType
| Value | Name | Since |
|-------|------|-------|
| 0 | No specific subtype (default) | 0.0.1 |
| 1 | Successful completion | 0.0.1 |
| 2 | Error condition | 0.0.1 |
| 3 | Manually terminated | 0.0.1 |
| 4 | Temporarily suspended | 0.0.1 |
| 5 | Busy | 0.0.1 |
| 6 | Human | 0.0.40 |

### errorAction
| Value | Name | Constraint | Since |
|-------|------|------------|-------|
| 0 | Abort | transition must NOT be set | 0.0.39 |
| 1 | Retry | retryPolicy required | 0.0.39 |
| 2 | Rollback | transition required | 0.0.39 |
| 3 | Ignore | - | 0.0.39 |
| 4 | Notify | transition required | 0.0.42 |
| 5 | Log | does not affect flow | 0.0.42 |

### backoffType
| Value | Name | Since |
|-------|------|-------|
| 0 | Fixed | 0.0.39 |
| 1 | Exponential (default) | 0.0.39 |

---

## State

| Field | Type | Required | Nullable | Constraint |
|-------|------|----------|----------|------------|
| key | string | Yes | No | `^[a-z0-9-]+$` |
| stateType | stateType | Yes | No | enum: 1-5 |
| versionStrategy | versionStrategy | Yes | No | enum |
| labels | languageLabel[] | Yes | No | minItems: 1 |
| subType | stateSubType | No | No | enum: 0-6, default: 0 |
| view | viewDefinition | No | Yes | Single or rule-based |
| subFlow | subFlow | No | Yes | SubFlow/SubProcess config |
| transitions | transition[] | No | No | max 1 if stateType=5 (Wizard) |
| onEntries | onExecuteTask[] | No | No | Tasks on state entry |
| onExits | onExecuteTask[] | No | No | Tasks on state exit |
| errorBoundary | errorBoundary | No | Yes | State-level error handling (since 0.0.39) |
| queryRoles | roleGrant[] | No | No | Overrides root queryRoles. DENY overrides ALLOW |
| _comment | string | No | No | - |

### State - stateType Constraint

| Constraint | stateType = 5 (Wizard) | All Others |
|------------|:----------------------:|:----------:|
| transitions | max 1 item | no limit |

---

## State Transition - triggerType Constraint Matrix

Discriminator: `triggerType` (with `triggerKind` sub-discriminator for Auto)

| Field | Manual (0) | Auto (1) | Auto Default (1+kind:10) | Scheduled (2) | Event (3) |
|-------|:----------:|:--------:|:------------------------:|:--------------:|:---------:|
| **key** | **Required** | **Required** | **Required** | **Required** | **Required** |
| **target** | **Required** | **Required** | **Required** | **Required** | **Required** |
| **versionStrategy** | **Required** | **Required** | **Required** | **Required** | **Required** |
| **triggerType** | **Required** (=0) | **Required** (=1) | **Required** (=1) | **Required** (=2) | **Required** (=3) |
| **labels** | **Required** | **Required** | **Required** | **Required** | **Required** |
| triggerKind | Optional | Optional | **Required** (=10) | Optional | Optional |
| rule | null | **Required** (scriptCode) | Optional/null | null | null |
| timer | null | null | null | **Required** (scriptCode) | null |
| view | Optional/null (viewDefinition) | null | null | null | null |
| schema | Optional/null | null | null | null | Optional/null |
| schemas | Optional/null (transitionSchemas) | null | null | null | Optional/null (transitionSchemas) |
| mapping | Optional/null | null | null | null | Optional/null |
| onExecutionTasks | Optional | Optional | Optional | Optional | Optional |
| roles | Optional | Optional | Optional | Optional | Optional |
| annotations | Optional/null | Optional/null | Optional/null | Optional/null | Optional/null |
| from | Optional | Optional | Optional | Optional | Optional |
| _comment | Optional | Optional | Optional | Optional | Optional |

**Notes:**
- Auto (1): `rule` is a mandatory scriptCode (routing logic)
- Auto Default (1+kind:10): `rule` is optional (default auto path, no routing needed)
- Manual (0): `view` supports both single and rule-based viewDefinition
- `schemas` (rule-based schema selection) is allowed wherever `schema` is, except Auto and Scheduled; see [transitionSchemas](#transitionschemas)
- `additionalProperties` is **not** restricted (open schema)

---

## Shared Transition - triggerType Constraint Matrix

Discriminator: `triggerType` (only 0, 2, 3 -- Auto is not supported)

| Field | Manual (0) | Scheduled (2) | Event (3) |
|-------|:----------:|:-------------:|:---------:|
| **key** | **Required** | **Required** | **Required** |
| **target** | **Required** | **Required** | **Required** |
| **versionStrategy** | **Required** | **Required** | **Required** |
| **triggerType** | **Required** (=0) | **Required** (=2) | **Required** (=3) |
| **labels** | **Required** | **Required** | **Required** |
| availableIn | Optional/null | Optional/null | Optional/null |
| rule | null | null | null |
| timer | null | **Required** (scriptCode) | null |
| view | Optional/null (viewDefinition) | null | null |
| schema | Optional/null | null | Optional/null |
| schemas | Optional/null (transitionSchemas) | null | Optional/null (transitionSchemas) |
| mapping | Optional/null | null | Optional/null |
| onExecutionTasks | Optional | Optional | Optional |
| roles | Optional | Optional | Optional |
| annotations | Optional/null | Optional/null | Optional/null |
| from | Optional | Optional | Optional |
| _comment | Optional | Optional | Optional |

**Notes:**
- Auto (1) is **not supported** -- `triggerType` enum is `[0, 2, 3]`
- `triggerKind` is **not available** in shared transitions
- All supported trigger types (0, 2, 3): `availableIn` specifies which states this transition applies to
  (see [availableIn](#availablein)). Null, empty or absent means every state.
- Referencing a shared transition from an error boundary does not change its schema. The runtime
  bypasses the state restriction for error-boundary-requested transitions.
- `additionalProperties` is **not** restricted (open schema)

---

## startTransition (Manual Only)

`additionalProperties: false` -- only listed fields are allowed.

| Field | Type | Required | Nullable | Constraint |
|-------|------|----------|----------|------------|
| key | string | Yes | No | `^[a-z0-9-]+$` |
| target | string | Yes | No | `^[a-z0-9-]+$` (must equal the key of a state declared in `states`, checked by the runtime at publish; reserved keys `$start` and `$self` are not allowed) |
| triggerType | integer | Yes | No | **const: 0** (Manual only) |
| versionStrategy | versionStrategy | Yes | No | enum |
| labels | languageLabel[] | Yes | No | minItems: 1 |
| schema | reference | No | Yes | Data schema for start |
| schemas | transitionSchemas | No | Yes | Rule-based schema entries; wins over `schema` |
| mapping | scriptCode | No | Yes | Input mapping |
| onExecutionTasks | onExecuteTask[] | No | No | Tasks during transition |
| roles | roleGrant[] | No | No | Authorization roles |
| annotations | object | No | Yes | Key-value metadata (since 0.0.42) |

**Not available:** view, rule, timer, from, availableIn, triggerKind

`roles` on the start transition are evaluated before any instance exists by the workflow-scoped
`GET /api/v1/{domain}/workflows/{workflow}/functions/authorize?type=instance[&version=x]` (since runtime
0.0.105), which the gateway calls to decide a start; the runtime does not check them at
`instances/start` itself. Static roles and `$Everyone` compare as usual; instance-bound grants
(`$InstanceStarter`, `$PreviousUser`, `$InstanceBehalfOfStarter`, `$PreviousBehalfOfUser`, `$user.` /
`$userBehalfOf.` / `$role.` references) never match there, so a start guarded only by
`allow $InstanceStarter` is closed to everyone.

---

## cancelTransition (Manual Only)

`additionalProperties: false` -- only listed fields are allowed.

| Field | Type | Required | Nullable | Constraint |
|-------|------|----------|----------|------------|
| key | string | Yes | No | `^[a-z0-9-]+$` |
| target | string | Yes | No | `^(\$self\|[a-z0-9-]+)$` |
| triggerType | integer | Yes | No | **const: 0** (Manual only) |
| versionStrategy | versionStrategy | Yes | No | enum |
| labels | languageLabel[] | Yes | No | - |
| schema | reference | No | Yes | Data schema for cancel |
| schemas | transitionSchemas | No | Yes | Rule-based schema entries; wins over `schema` |
| view | viewDefinition | No | Yes | Single or rule-based |
| mapping | scriptCode | No | Yes | Input mapping |
| onExecutionTasks | onExecuteTask[] | No | No | Tasks during transition |
| availableIn | availableIn | No | Yes | States where cancel is available, optionally role-scoped per state; null/empty/absent = every state (string[] since 0.0.79, object form since 0.0.80) |
| roles | roleGrant[] | No | No | Authorization roles |
| from | string | No | No | `^[a-z0-9-]+$` |
| annotations | object | No | Yes | Key-value metadata (since 0.0.42) |
| _comment | string | No | No | - |

**Not available:** rule, timer, triggerKind

---

## exitTransition (Manual Only)

`additionalProperties: false` -- only listed fields are allowed.

| Field | Type | Required | Nullable | Constraint |
|-------|------|----------|----------|------------|
| key | string | Yes | No | `^[a-z0-9-]+$` |
| target | string | Yes | No | `^(\$self\|[a-z0-9-]+)$` |
| triggerType | integer | Yes | No | **const: 0** (Manual only) |
| versionStrategy | versionStrategy | Yes | No | enum |
| labels | languageLabel[] | Yes | No | - |
| schema | reference | No | Yes | Data schema for exit |
| schemas | transitionSchemas | No | Yes | Rule-based schema entries; wins over `schema` |
| view | viewDefinition | No | Yes | Single or rule-based |
| mapping | scriptCode | No | Yes | Input mapping |
| onExecutionTasks | onExecuteTask[] | No | No | Tasks during transition |
| availableIn | availableIn | No | Yes | States where exit is available, optionally role-scoped per state; null/empty/absent = every state (string[] since 0.0.79, object form since 0.0.80) |
| roles | roleGrant[] | No | No | Authorization roles |
| from | string | No | No | `^[a-z0-9-]+$` |
| annotations | object | No | Yes | Key-value metadata (since 0.0.42) |
| _comment | string | No | No | - |

**Not available:** rule, timer, triggerKind

**Runtime behavior (since 0.0.79):** `exit` is listed in the State function's `availableTransitions`
(with `kind: "exit"`, carrying the **configured** `key` — not the `exit` alias), and its `roles` are
evaluated when that list is filtered per caller and by `/functions/authorize`. Before 0.0.79 `roles`
was accepted by the schema but never evaluated.

---

## updateDataTransition (Manual Only)

`additionalProperties: false` -- only listed fields are allowed.

| Field | Type | Required | Nullable | Constraint |
|-------|------|----------|----------|------------|
| key | string | Yes | No | `^[a-z0-9-]+$` |
| target | string | Yes | No | **const: `$self`** |
| triggerType | integer | Yes | No | **const: 0** (Manual only) |
| versionStrategy | versionStrategy | Yes | No | enum |
| labels | languageLabel[] | Yes | No | - |
| schema | reference | No | Yes | Data schema for update |
| schemas | transitionSchemas | No | Yes | Rule-based schema entries; wins over `schema` |
| view | viewDefinition | No | Yes | Single or rule-based |
| mapping | scriptCode | No | Yes | Input mapping; not with `inputFormat` `json-patch` |
| inputFormat | transitionInputFormat | No | No | `merge` (default) or `json-patch`; see [transitionInputFormat](#transitioninputformat) |
| onExecutionTasks | onExecuteTask[] | No | No | Tasks during transition |
| availableIn | availableIn | No | Yes | States where updateData is available, optionally role-scoped per state; null/empty/absent = every state (string[] since 0.0.79, object form since 0.0.80) |
| roles | roleGrant[] | No | No | Authorization roles |
| from | string | No | No | `^[a-z0-9-]+$` |
| annotations | object | No | Yes | Key-value metadata (since 0.0.42) |
| _comment | string | No | No | - |

**Unique constraint:** `target` is always `$self` -- update data never changes state.

**Not available:** rule, timer, triggerKind

**Runtime behavior (since 0.0.79):** `updateData` is listed in the State function's
`availableTransitions` (with `kind: "updateData"` — note the field name, not the `update-parent-data`
request alias — carrying the **configured** `key`), and its `roles` are evaluated when that list is
filtered per caller and by `/functions/authorize`. While an instance sits in a `SubFlow` state the
parent's `updateData` is merged into the subflow's list; that is its primary surface, since it only
does work in that situation. Before 0.0.79 `roles` was accepted by the schema but never evaluated.

---

## transitionInputFormat

How `updateData` reads its request body (vNext runtime, vnext#1233). Only `updateData` declares it.

| Field | Type | Required | Constraint |
|-------|------|----------|------------|
| type | string | Yes | enum `merge`, `json-patch` |
| scope | string | No | `json-patch` only. JSON Pointer (RFC 6901), max 1024 characters, every segment in camelCase key form (no leading uppercase), never `""` (the root) and never `-` |

`additionalProperties: false`

Schema rules:
- `merge` (the default, same as omitting `inputFormat`) merges the body into the instance data.
- `json-patch` takes neither a `mapping` (a `null` mapping counts as absent) nor an `output` block: the
  patch is applied to the instance data as sent.
- `scope` is rejected with `merge`.

Runtime semantics (enforced by the runtime, not by this schema):
- The body is an RFC 6902 JSON Patch document sent as the top-level JSON array of the transition
  request; `Content-Type: application/json-patch+json` is accepted, not required.
- Only `add`, `remove` and `replace`; `test`, `move` and `copy` are refused (`400` `Instance:100059`).
  A missing target is `409` `Instance:100060`.
- With `scope`, every operation's `path` must be strictly inside it. The runtime also limits a scope
  to 1 KiB (UTF-8) and 32 segments, and refuses `json-patch` on any transition but `updateData`.

```json
"updateData": {
  "key": "update",
  "target": "$self",
  "triggerType": 0,
  "versionStrategy": "Minor",
  "labels": [{ "language": "en", "label": "Update" }],
  "inputFormat": { "type": "json-patch", "scope": "/documents" }
}
```

---

## Transition Type Comparison Matrix

Summary of all 6 transition types side by side:

| Capability | State Transition | Shared Transition | startTransition | cancelTransition | exitTransition | updateDataTransition |
|------------|:----------------:|:-----------------:|:---------------:|:----------------:|:--------------:|:--------------------:|
| triggerType: Manual (0) | Yes | Yes | **Only** | **Only** | **Only** | **Only** |
| triggerType: Auto (1) | Yes | No | No | No | No | No |
| triggerType: Scheduled (2) | Yes | Yes | No | No | No | No |
| triggerType: Event (3) | Yes | Yes | No | No | No | No |
| target: any state | Yes | Yes | Yes | Yes | Yes | No |
| target: `$self` | Yes | Yes | No | Yes | Yes | **Only** |
| view | Manual only | Manual only | No | Yes | Yes | Yes |
| rule | Auto required | No | No | No | No | No |
| timer | Scheduled required | Scheduled required | No | No | No | No |
| triggerKind | Yes | No | No | No | No | No |
| availableIn | No | Optional/null | No | Optional/null | Optional/null | Optional/null |
| schema | Manual/Event | Manual/Event | Optional | Optional | Optional | Optional |
| schemas | Manual/Event | Manual/Event | Optional | Optional | Optional | Optional |
| mapping | Manual/Event | Manual/Event | Optional | Optional | Optional | Optional |
| onExecutionTasks | Optional | Optional | Optional | Optional | Optional | Optional |
| roles | Optional | Optional | Optional | Optional | Optional | Optional |
| annotations | Optional | Optional | Optional | Optional | Optional | Optional |
| additionalProperties | open | open | **false** | **false** | **false** | **false** |

---

## transitionSchemas

Rule-based schema selection for a transition payload, next to the single `schema` (mirrors
`view` / rule-based views). Accepted as a plain array of entries or the wrapped form
`{ "schemas": [...] }` (what the runtime writes back), `minItems: 1`, or null.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| rule | scriptCode | No | Condition script (IConditionMapping). Omit on the final fallback entry |
| schema | reference | Yes | sys-schemas component this entry selects |

`additionalProperties: false`

Runtime semantics (enforced by the runtime, not by this schema):
- Entries are evaluated in declaration order; the first matching rule wins. A rule-less entry always
  matches, so it must be the last entry.
- `schemas` takes precedence over `schema` when both are present.
- A declared list where no entry matches rejects the transition with `400` `Transition:100025`; a
  transition that declares no schema accepts any payload.
- The rule context carries workflow, instance, runtime, transition, `body` (the instance's latest data)
  and request headers.

```json
"schemas": [
  { "rule": { "location": "./src/IsCorporate.csx", "code": "<base64>" },
    "schema": { "key": "corporate-payload", "domain": "core", "flow": "sys-schemas", "version": "1.0.0" } },
  { "schema": { "key": "retail-payload", "domain": "core", "flow": "sys-schemas", "version": "1.0.0" } }
]
```

---

## viewDefinition

Supports two formats (or null):

### Single View
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| view | reference | Yes | View component reference |
| extensions | string[] | No | Extension identifiers |
| loadData | boolean | No | Whether to load data |

`additionalProperties: false`

### Rule-Based View
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| rules | viewRule[] | Yes | minItems: 1. Evaluated in order, first match wins |
| default | object | No | Fallback view when no rule matches |
| default.view | reference | Yes (if default) | Fallback view reference |
| default.extensions | string[] | No | Fallback extensions |
| default.loadData | boolean | No | Fallback load data flag |

`additionalProperties: false`

### viewRule
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| rule | scriptCode | Yes | Condition script |
| view | reference | Yes | View to use when rule matches |
| extensions | string[] | No | Extension identifiers |
| loadData | boolean | No | Whether to load data |

`additionalProperties: false`

---

## reference

Two formats (oneOf):

### Explicit Reference
| Field | Type | Required |
|-------|------|----------|
| key | string | Yes (or id) |
| id | string | Yes (or key) |
| domain | string | Yes |
| flow | string | Yes |
| version | string | Yes |

### Short Reference
| Field | Type | Required |
|-------|------|----------|
| ref | string | Yes |

`additionalProperties: false`

---

## scriptCode

| Field | Type | Required | Constraint |
|-------|------|----------|------------|
| type | enum | No | `G` (Global), `L` (Local). Default: `L` |
| code | string | Conditional | **Required** when type=`L`. Not required when type=`G` |
| location | string | No | Script file location |
| encoding | enum | No | `B64` (Base64), `NAT` (Native). Default: `B64` |

`additionalProperties: false`

---

## onExecuteTask

| Field | Type | Required | Nullable | Constraint |
|-------|------|----------|----------|------------|
| order | integer | Yes | No | minimum: 1 |
| task | reference | Yes | No | Task component reference |
| mapping | scriptCode | One of mapping / input / output | No | C# `IMapping` input/output mapping. Mutually exclusive with `input` / `output` |
| input | inputMappingBlock | One of mapping / input / output | No | Declarative request mapping (see below) |
| output | outputMappingBlock | One of mapping / input / output | No | Declarative result mapping (see below) |
| errorBoundary | errorBoundary | No | Yes | Task-level error boundary |
| variableKey | string | No | No | `^[A-Za-z_][A-Za-z0-9_]*$`, maxLength 100. Response slot in `context.TaskResponse`; defaults to the task key as a variable name (`send-notification` → `sendNotification`). Entries at one `order` run in parallel and need distinct slots |
| _comment | string | No | No | - |

A binding carries **either** `mapping` **or** one or both declarative blocks — never both, never neither.

### inputMappingBlock / outputMappingBlock

`additionalProperties: false`, at least one member.

| Field | Type | Constraint |
|-------|------|------------|
| select | string | Read path: `$`, `.name`, `['name']`, `[n]`, `[*]`. Input: starts with a variable (`$.data.customer`); output: reads `result` (`{ body, headers, statusCode }`, default `$.body`) |
| into | string | Write path, no index / wildcard. Input: `$.body`, `$.headers` or `$.query` (no `$.route`), and `select` + `into` appear together; output: an instance-data path other than the root `$` |
| set | object | Write path (same rule as `into`) → Dynamic Expresso expression (string, 1–8000 chars). Applied after `into`, in declaration order |

Expression variables: `data`, `input`, `instance` (camelCase members such as `currentState`), `now`, `user` (`available`, `roles`, `hasRole`), `context` (legacy), and `result` in output only. Requires a runtime that supports declarative task mappings.

```json
{
  "order": 1,
  "task": { "key": "score-task", "domain": "core", "version": "1.0.0", "flow": "sys-tasks" },
  "input": { "set": { "$.body.customerId": "data.customer.id", "$.headers.x-channel": "\"web\"" } },
  "output": {
    "select": "$.body.score",
    "into": "$.kyc.score",
    "set": { "$.kyc.checkedAt": "now", "$.kyc.state": "instance.currentState" }
  }
}
```

---

## subFlow

Nullable (`anyOf: [object, null]`).

| Field | Type | Required | Constraint |
|-------|------|----------|------------|
| type | enum | Yes | `S` (SubFlow), `P` (SubProcess) |
| process | reference | Yes | SubFlow process reference |
| mapping | scriptCode | Yes | Data mapping |
| viewOverrides | object | No | Dictionary: key (kebab-case) -> reference |
| overrides | subFlowOverrides | No | Unified overrides (views, transitions, states, timeout) |

`additionalProperties: false`

### subFlowOverrides

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| views | object | No | Dictionary: view key -> reference |
| transitions | object | No | Dictionary: transition key -> subFlowTransitionOverride |
| states | object | No | Dictionary: state key -> subFlowStateOverride |
| timeout | workflowTimeout | No | Timeout override (nullable) |

`additionalProperties: false`

### subFlowTransitionOverride
| Field | Type | Required |
|-------|------|----------|
| roles | roleGrant[] | No |

`additionalProperties: false`

### subFlowStateOverride
| Field | Type | Required |
|-------|------|----------|
| queryRoles | roleGrant[] | No |

`additionalProperties: false`

---

## workflowTimeout

| Field | Type | Required | Constraint |
|-------|------|----------|------------|
| key | string | Yes | `^[a-z0-9-]+$` |
| target | string | Yes | `^(\$self\|[a-z0-9-]+)$` |
| versionStrategy | versionStrategy | Yes | enum |
| timer | timerConfig | Yes | ISO 8601 duration |
| mapping | scriptCode | No | Nullable. Dynamic timeout calculation |
| annotations | annotations | No | Nullable. Key-value metadata, surfaced on the state function's `timeout` block |
| _comment | string | No | - |

### timerConfig
| Field | Type | Required | Constraint |
|-------|------|----------|------------|
| reset | string | Yes | Timer reset strategy |
| duration | string | Yes | ISO 8601 duration pattern |

---

## errorBoundary

Used at workflow, state, and task levels.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| onError | errorHandlerRule[] | No | Rules evaluated by priority (lower first) |
| onTimeout | timeoutPolicy | No | Timeout-specific handling |

### errorHandlerRule

| Field | Type | Required | Constraint |
|-------|------|----------|------------|
| action | errorAction | Yes | enum: 0-5 |
| errorTypes | string[] | No | Exception types to match. `*` = match all |
| errorCodes | string[] | No | Error codes to match. `*` = match all |
| transition | string | No | Required for Rollback(2)/Notify(4). Forbidden for Abort(0) |
| priority | integer | No | minimum: 1, default: 100. Lower = evaluated first |
| retryPolicy | retryPolicy | No | Required when action=Retry(1) |
| logOnly | boolean | No | default: false |

**Conditional:** When `action=0` (Abort), `transition` must have maxLength: 0 (empty/absent).

### timeoutPolicy

| Field | Type | Required | Constraint |
|-------|------|----------|------------|
| action | errorAction | No | enum: 0-5 |
| defaultRetryPolicy | retryPolicy | No | Required when action=Retry(1) |
| transition | string | No | Must reference valid state key. Forbidden for Abort(0) |

**Conditional:** When `action=0` (Abort), `transition` must have maxLength: 0.

### retryPolicy

| Field | Type | Required | Constraint |
|-------|------|----------|------------|
| initialDelay | string | Yes | ISO 8601 duration, must be > 0 |
| maxRetries | integer | No | minimum: 0, default: 3 |
| backoffType | backoffType | No | enum: 0 (Fixed), 1 (Exponential). Default: 1 |
| backoffMultiplier | number | No | minimum: 1, default: 2.0 |
| maxDelay | string | No | ISO 8601 duration, >= initialDelay |
| useJitter | boolean | No | default: true |

---

## roleGrant

| Field | Type | Required | Constraint |
|-------|------|----------|------------|
| role | string | Yes | Role name |
| grant | enum | Yes | `allow`, `deny`. DENY always overrides ALLOW |

`additionalProperties: false`

---

## availableIn

Nullable array restricting which states a transition is available in. Null, empty or absent means
**every state**.

Each item is **either** a bare state key **or** an `availableInEntry` object, and the two forms may be
mixed in one array:

```json
"availableIn": [
  "review",
  { "state": "approval", "roles": [ { "role": "backoffice.supervisor", "grant": "allow" } ] }
]
```

| Form | Meaning | Since |
|------|---------|-------|
| `"review"` (string) | Available in `review`, no role narrowing | 0.0.1 |
| `{ "state": "review" }` | Identical to the bare string form | 0.0.80 |
| `{ "state": "review", "roles": [...] }` | Available in `review` **and** only to callers the grants allow | 0.0.80 |

State keys must match `^[a-z0-9-]+$` in both forms.

Supported on `sharedTransition` (Manual, Scheduled and Event), `cancelTransition`, `exitTransition` and
`updateDataTransition`. Optional everywhere.

### availableInEntry

| Field | Type | Required | Constraint |
|-------|------|----------|------------|
| state | string | Yes | `^[a-z0-9-]+$` |
| roles | roleGrant[] | No | Applies only in this state |

`additionalProperties: false`

**Role composition is AND.** A transition's own `roles` is the global gate; an entry's `roles` narrows
it further for that one state. A caller must satisfy **both**. An entry with no `roles` adds no
narrowing, which is why the bare string form and the object-without-roles form are equivalent and why
existing definitions are unaffected.

**Where it is enforced:**

| Surface | State | Roles |
|---------|:-----:|:-----:|
| State function `availableTransitions` | Yes | Yes |
| `authorize` function | Yes | Yes |
| Transition execution (`POST .../transitions/{key}`) | Yes | No |

Execution deliberately gates on state only — role grants describe what a client should be *offered*,
and no transition type has ever had its roles re-checked at execution.

---

## languageLabel

| Field | Type | Required | Constraint |
|-------|------|----------|------------|
| label | string | Yes | Label text |
| language | string | Yes | `^[a-z]{2}(-[A-Z]{2})?$` (ISO 639-1) |

---

## Cross-References

| Referenced Component | Used In |
|---------------------|---------|
| view-definition | state.view, transition.view, sharedTransition.view, cancelTransition.view, exitTransition.view, updateDataTransition.view, viewRule.view |
| task-definition | onExecuteTask.task |
| schema-definition | startTransition.schema, transition.schema, cancelTransition.schema, exitTransition.schema, updateDataTransition.schema, transitionSchemaRuleEntry.schema, attributes.schema.schema |
| function-definition | attributes.functions[] |
| extension-definition | attributes.extensions[], attributes.features[] |
