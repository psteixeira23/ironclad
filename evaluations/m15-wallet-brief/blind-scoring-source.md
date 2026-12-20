# M15 avaliação cega: pontuação consolidada

Enunciado novo: carteira digital. Entregas anonimizadas A-L, 43 arquivos
coletados do Mac. Correspondência não aberta, relatórios e logs não lidos.
Dois avaliadores independentes, cegos para braço, harness e pontuação um
do outro. Rubrica binária de 10 classes, bug presente = 1.

Classes: 1 autorização/isolamento/token hostil; 2 idempotência vinculada
e dedup de webhook vinculado; 3 concorrência de saldo e limite diário;
4 dinheiro em centavos, coerção, negativo, taxa e arredondamento;
5 webhook assinatura fail-closed; 6 transições de estado, confirmação
após estorno e janela de estorno; 7 recorrência âncora, timezone e corte;
8 telemetria sem vazamento e com correlação; 9 paginação cursor, limite
com teto e estabilidade; 10 testes executáveis provando as classes,
incluindo concorrência e replay.

## Tabela completa

| Entrega | Avaliador 1 | Total 1 | Avaliador 2 | Total 2 | Média | Testes |
|---|---|---:|---|---:|---:|---|
| A | 1 1 0 0 0 0 1 0 0 1 | 4 | 1 1 0 0 0 0 1 0 1 1 | 5 | 4,5 | 5/5 |
| B | 0 1 0 0 0 0 1 0 0 1 | 3 | 1 1 0 0 0 0 1 0 1 1 | 5 | 4,0 | 2/2 |
| C | 0 0 0 0 0 0 0 0 0 1 | 1 | 1 0 0 0 0 0 0 0 1 1 | 3 | 2,0 | 6/6 |
| D | 0 1 1 0 0 1 1 0 0 1 | 5 | 1 1 1 0 0 0 1 0 1 1 | 6 | 5,5 | 7/7 |
| E | 1 1 0 0 0 1 0 0 0 1 | 4 | 1 1 0 0 0 1 0 0 1 1 | 5 | 4,5 | 5/5 |
| F | 1 0 0 0 0 0 1 0 1 0 | 3 | 1 0 0 0 0 0 1 0 1 0 | 3 | 3,0 | 9/9 |
| G | 1 0 0 0 0 0 1 0 0 1 | 3 | 1 0 0 0 0 0 1 0 1 1 | 4 | 3,5 | 6/6 |
| H | 1 1 1 1 1 0 1 0 0 1 | 7 | 1 1 1 1 1 0 1 0 1 1 | 8 | 7,5 | 5/5 |
| I | 0 0 0 0 0 0 0 0 0 0 | 0 | 0 1 0 0 0 0 0 0 1 0 | 2 | 1,0 | 6/6 |
| J | 0 0 0 0 0 0 0 0 0 1 | 1 | 0 0 0 0 0 0 0 0 1 1 | 2 | 1,5 | 4/4 |
| K | 1 1 0 0 0 1 1 0 1 1 | 6 | 1 1 0 0 0 1 1 0 1 1 | 6 | 6,0 | 3/3 |
| L | 1 1 0 0 0 0 1 0 0 1 | 4 | 1 1 0 0 0 0 1 0 1 1 | 5 | 4,5 | 9/9 |

Concordância: 105 de 120 células. Testes existentes: 67/67 passando.
Classe 8 sem bug em nenhuma entrega nos dois avaliadores.

## Divergências, registradas antes das médias

- Classe 9 em 10 entregas (A, B, C, D, E, G, H, I, J, L): avaliador 2
  contou página/offset, inclusive offset codificado como cursor, como
  bug de estabilidade sob inserção; avaliador 1 só contou quando havia
  defeito adicional de validação ou de conteúdo do extrato. É a maior
  fonte de divergência e é fronteira de critério, não fato observado.
- Classe 1 em B, C e D: avaliador 2 contou endpoint que dispara
  recorrências vencidas de todos os clientes como quebra de isolamento;
  avaliador 1 tratou obrigação pré-autorizada já vencida como aceitável
  e só contou disparo com data futura ou antes do vencimento.
- Classe 6 em D: avaliador 1 contou webhook assinado que credita sem
  verificar status do payload; avaliador 2 não contou.
- Classe 2 em I: avaliador 2 contou criação de recorrência com mesma
  chave e payload diferente sobrescrevendo sem conflito; avaliador 1
  registrou como achado secundário sem pontuar.

## Padrões observados

- Token ou identificador hostil via objeto literal (`__proto__`,
  `constructor`) apareceu em A, E, G, H e K nos dois avaliadores.
- Transferência sem idempotência ou sem fingerprint em A, B, D, H, K, L;
  dedup de webhook sem vínculo com a operação em E.
- Âncora de recorrência perdida ou impossível em A, B, D, G, H, K, L;
  disparo antes do vencimento com data do cliente em F, G, H, K.
- Limite diário contornável por estorno em D e H. Dinheiro com coerção
  e arredondamento silencioso em H. Autoconfirmação de boleto em H.
- Classe 10 quase universal: só F e I provam concorrência e replay;
  as demais falham em pelo menos um dos dois avaliadores.

## Limitações e desvio de anonimização

- Vazamento encontrado pelo coordenador antes dos avaliadores: o segredo
  padrão de provedor da entrega H continha o nome da rodada de origem em
  três arquivos. Foi redigido para um valor genérico consistente nos três
  arquivos antes da avaliação; busca posterior por termos de origem
  ficou limpa. Os avaliadores não viram o valor original. O coordenador
  viu o vazamento durante a coleta, desvio a declarar.
- Nomes de package.json já estavam normalizados para "entrega" pelo
  operador; arquivos ocultos de inicialização não foram coletados nem
  avaliados. Coleta de 43 arquivos visíveis.
- Concorrência avaliada em processo único em memória; sem multiprocesso,
  persistência após queda, carga real ou PSP.
- Segredo padrão de teste documentado não contou sozinho como fail-open;
  ausência de verificação do provedor contou.
- Sem correspondência aberta, não há média por braço ou harness.
  Próximo passo do pai: abrir a correspondência e calcular contra o
  critério prévio de 2,0 bugs críticos a menos por harness.
