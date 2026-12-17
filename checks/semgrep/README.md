# Semgrep financial guard pack

Run the local regression fixtures with a pinned Semgrep CLI:

```sh
semgrep --config checks/semgrep/rules.yml --test checks/semgrep/tests/rules.test.js
```

This small JavaScript/TypeScript pack checks two syntactic patterns: numeric
coercion of money-named values (`Number`, `parseFloat`, `parseInt`, or unary
plus) and sensitive keys in structured logger calls. It
does not attempt to infer webhook verification because middleware and provider
signature schemes vary; that control needs provider-specific code review and
behavior tests. The logger rule cannot prove that a secret never reaches logs
through an alias. Review every finding and add application-specific rules and
tests. A clean Semgrep run does not establish financial correctness or compliance.

Add positive and negative fixtures whenever a rule changes. Keep their data
synthetic. CI runs the fixture suite with the Semgrep CLI version pinned in the
workflow.
