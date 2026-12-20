# Financial telemetry

For every new financial service or money flow, copy the ready-to-run artifact
before functional code: `content/templates/node/` in the repository, installed
at `~/.ironclad/templates/node/` (and beside the Claude skill as
`templates/node/`). Wire its one
emitter through every success and failure path, adapt only project names and
closed enums, then run its canary and delivery gate. Report completion with the
gate's command and output attached. Prose or a health endpoint alone is not
proof. The artifact is standard-library Node.js; other stacks need an equivalent
project-native implementation. Detailed event and privacy rules remain in
`telemetry-reference.md`.
