# Semgrep financial guard pack

Run the local regression fixtures with a pinned Semgrep CLI:

```sh
semgrep --config checks/semgrep/rules.yml --test checks/semgrep/tests/rules.test.js
```

This JavaScript/TypeScript pack checks numeric coercion of money-named values
(`Number`, `parseFloat`, `parseInt`, or unary plus), including English and
Portuguese names such as amount, balance, price, fee, valor, saldo, preço, and
taxa. Sensitive logger checks cover direct and one-level nested object keys,
simple object spreads and aliases, and sensitive identifiers reaching logger
arguments including template interpolation. The field rule recognizes common
English and Portuguese names for account, branch, Pix key, CPF/CNPJ, card, PIN,
password, secret/API key, email, and phone.

The checks are intentionally bounded syntactic/taint patterns. They do not
prove safety through arbitrary helper functions, computed property names,
reflection, serialization, custom logger wrappers Semgrep cannot resolve, or
cross-file/data-store flows; an alias is covered only where the configured
intra-file taint engine can follow it. A clean run does not prove that no secret
reaches logs, verify webhook signatures, establish financial correctness, or
establish compliance. Review findings and add application-specific runtime
canary tests. Sensitive values are not inferred from generic `value` or
`amount` log keys: those remain subject to the event-specific telemetry
allowlist and the financial canary contract.

Add positive and negative fixtures whenever a rule changes. Keep their data
synthetic. CI runs the fixture suite with the Semgrep CLI version pinned in the
workflow.
