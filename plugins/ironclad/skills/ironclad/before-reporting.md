# Before reporting a task as done

Answer each question with a concrete fact: which command you ran, what it
printed, and after which edit. A generic answer like "nothing skipped" or
"nothing stubbed" with no command behind it does not count.

- Which test or check command did you run in this session, and what was
  its real output? "This should pass" is not an answer.
- What, if anything, is still stubbed, mocked out, commented out, or
  marked TODO in the path the task was about?
- For every symbol you introduced or referenced, how did you confirm it
  exists?
- What did this touch that could not run here (service, credential,
  dependency, network, OS, permission), and what is the risk?
- Does the change do only what the task asked, per the scope discipline
  rule in `ai-usage-policy.md`?

If any answer shows something was not done or not run, say which, in the
first line of the report, instead of declaring completion with the
caveat buried at the end.

For financial changes, when review evidence was produced, verify the local
`.ironclad/reviews/<review-id>.json` records the rules hash, trigger,
participants when known, human-approval status, exceptions, and finding
dispositions. Do not claim human approval, an external evaluation, or
regulatory validation unless that evidence exists. Keep source code, prompts,
transaction data, and personal identities out of evidence metadata.
