# Decisões, fechamento 3.0.3

## Passo 1
Árvore suja só com os dois arquivos de pacote `IRONCLAD_FINAL_*.md` na raiz, que a regra 11 proíbe versionar. Tratados como esperados, não incluídos em nenhum commit. Segui.

## Passo 2
A frase literal `AI supports engineering decisions; humans review AI-generated code to the same standards.` aparece no histórico (commits `2078054`, `66bdda8`). Restaurada exatamente como estava, no início do parágrafo `## AI use`, sem tocar em `Always loaded at every intensity.` nem na nota de fechamento.
`content/floor.md`: 1394 bytes (final).

## Passo 3
`npm test` (installer/) falhou só em `plugin-sync.test.js`, porque `plugins/ironclad/skills/ironclad/floor.md` ainda não tinha a frase restaurada (não é a impressão digital do floor). Rodei `node scripts/build-plugin.js` para resincronizar o bundle; suíte completa passou depois, incluindo o teste de impressão digital do floor (`closing-note: 1 line(s), within the 2-line limit`). `build-plugin.js` alterou `plugins/ironclad/skills/ironclad/floor.md`; incluído no commit.

## Passo 4
Travessão: `git diff origin/main -U0 -- . ':!experimento' | grep '^+' | grep -n $'\xe2\x80\x94'` voltou vazio. OK.
Menção a outra skill: o grep de `nonhuman` voltou ocorrências em `research_notes/`, `docs/evidence/skill-evaluation/` e `reports/`, mas `git diff origin/main...HEAD --name-only` confirma que nenhum desses caminhos foi tocado por esta branch (pré-existentes em `main`, fora do escopo deste fechamento e da regra "sem novo ajuste de texto além do passo 2"). Segui sem alterar.
