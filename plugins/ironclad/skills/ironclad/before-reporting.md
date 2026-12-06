# Before reporting a task as done

All of these must be true before the work is reported as complete:

- The tests and checks claimed to pass were actually run, in this
  session, and their real output was read. "This should pass" is not a
  result.
- Nothing is left stubbed, mocked out, commented out, or marked TODO in
  the path the task was about.
- Every symbol introduced or referenced was confirmed to exist.
- The change does only what the task asked, per the scope discipline
  rule in `ai-usage-policy.md`.

If any of them is not true, say which one, in the first line of the
report, instead of declaring completion with the caveat buried at the
end.
