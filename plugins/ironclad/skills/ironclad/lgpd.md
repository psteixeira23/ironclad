# Data Protection (LGPD and equivalent regulations)

If this project processes personal data, apply data protection
principles appropriate to the relevant jurisdiction: LGPD (Lei Geral de
Proteção de Dados) in Brazil, GDPR in the EU, CCPA/CPRA in California,
or the equivalent wherever the project's users are. For users in other
US states, determine the applicable federal and state requirements. Do
not assume which rules apply; check the project's actual user base and
jurisdiction. This is engineering guidance, not legal advice or a
compliance determination. Validate legal bases, notices, retention, and
rights handling with qualified counsel or the data protection officer
(DPO) for the actual processing context.

- **Purpose and legal basis.** Define the purpose, applicable legal basis,
  necessity, and transparency for each processing activity. Assess whether
  a new use is compatible with the stated purpose and supported by the
  applicable legal basis; do not assume a new consent is always required
  or that an existing consent covers an incompatible use. For processing
  based on consent, follow the jurisdiction's rules when the purpose changes.
- **Audit trail.** Where justified by the threat model and applicable
  obligations, record access or changes with an appropriate actor, action,
  resource, result, and time, without copying sensitive data into the log.
  Access-controlled, purpose-limited audit records can support accountability;
  they do not by themselves satisfy a law or prove that controls are effective.
- **Data minimization applies to logs and error messages too**, see
  `observability.md`. A stack trace or debug log that includes a full
  personal record to make troubleshooting easier is itself a data
  protection problem.
- **An API response is an exposure surface, like a log.** Return a DTO
  with the fields the caller actually needs, never the persistence
  entity: an entity serialized straight to JSON leaks every column
  someone adds to it later. A sensitive identifier (a national ID, a
  full document number) is masked unless the screen has a stated reason
  to show it in full.
- **Every entity that stores personal data carries its purpose and its
  retention period, written next to the declaration.** State a period
  tied to the purpose. If an applicable legal basis or exception
  requires keeping identifiable data beyond that period, document it
  and why the data remains necessary. "Indefinite, pending a business
  decision" is not a valid answer; an absent line is not either.
- **Erasure is a design decision, not a DELETE.** Separate what a legal
  or accounting obligation still requires from what should go, and
  anonymize what has to survive, so the record stops being personal data
  instead of disappearing. A silent hard delete of a row other records
  point at trades a privacy problem for a referential integrity problem.
- **Never paste real personal data into an AI chat session for
  debugging.** Use synthetic or anonymized data instead; see
  `ai-usage-policy.md` for the same rule stated from the AI-usage side.

## Sources and review

**Legal validation required before applying to a specific processing
activity.** Owner: Ironclad maintainers. Primary sources checked 19 December
2026: [Lei 13.709/2018 (LGPD),
consolidated text at Planalto](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm), especially Articles 6, 7, 9, 10, 14, and 18; and [ANPD's
Enunciado on processing children's and adolescents' data](https://www.gov.br/anpd/pt-br/assuntos/noticias/anpd-divulga-enunciado-sobre-o-tratamento-de-dados-pessoais-de-criancas-e-adolescentes), published 24 May 2023. The ANPD states that the applicable legal bases may include those in Articles 7 or 11, provided the child's or adolescent's best interest prevails. These sources do not settle how a particular operation applies the law. Confirm current amendments, regulations, and guidance before relying on this section; legal review remains required.

Review these sources at least every six months and when legislation, ANPD
regulation, or official guidance changes. Record checked date and source
status when updating this guide.

## If this project's users include minors

Most data protection laws give children's and adolescents' data
stricter treatment than adult data. If minors are among this project's
users, apply that stricter treatment explicitly, do not assume adult-
level protection is enough:

- Apply the legal basis and safeguards required for the relevant age
  group and jurisdiction. For children in Brazil, determine whether the
  specific-consent rule in LGPD Article 14, paragraph 1 applies; for
  children and adolescents, assess the best interest as required by the
  law and ANPD interpretation. Do not assume parental consent is the only
  possible legal basis for every processing activity.
- Stricter data minimization than for an adult user, and no profiling
  or secondary use of a minor's data beyond what was consented to.
- The audit trail and logging rules above apply with extra weight here,
  a leak of a minor's data is a more serious event than a leak of an
  adult's.

## Related

`security.md`, `observability.md`, `ai-usage-policy.md`.
