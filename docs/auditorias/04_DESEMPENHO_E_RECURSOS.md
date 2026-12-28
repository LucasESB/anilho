# Anilhô — Auditoria 04 · Desempenho e recursos

28/12/2026 · HEAD `80a4bf4` · Esquema SQLite 21

## Resumo executivo

Os 92 testes automatizados e a verificação de tipos passaram. A auditoria confirmou crescimento no custo de abrir o app com histórico, retomar, substituir, concluir série com carga, finalizar e consultar relatórios. Em SQLite e Node de desktop, com 5.000 sessões e 100.000 séries, as medianas foram 273,50 ms para histórico, 272,76 ms para estatísticas de sete dias, 180,89 ms para a carga de retomada com referências e 148,56 ms para finalizar parcialmente. Esses caminhos compartilham a fila de persistência. No mesmo volume, abrir um detalhe ficou em 0,18 ms e iniciar a ficha simples em 1,35 ms no módulo de armazenamento.

A prioridade é reduzir dados e trabalho exigidos no caminho de salvar, retomar e finalizar. A renderização integral do histórico individual e as atualizações do treino a cada 250 ms também merecem atenção. Não foi demonstrado P0 nem degradação móvel suficiente para classificar P1. Latência de toque, fluidez, memória e energia permanecem pendentes em aparelho.

## Metodologia

- Referências lidas antes da inspeção. [AGENTS.md](../../AGENTS.md), [especificação](../../ANILHO_ESPECIFICACAO.md), [auditoria 01](01_ARQUITETURA_E_QUALIDADE.md), [auditoria 02](02_BANCO_DE_DADOS.md), [regressão integrada](02_01_REGRESSAO_ESTABILIZACAO.md) e [auditoria 03](03_REGRAS_DE_NEGOCIO.md).
- A linha de base inclui as correções B01, B02, A02, A03 e C01–C06. O custo dos relatórios A07/B07 foi medido novamente. A retenção B08 e os controles de integridade foram considerados na análise. A auditoria preserva a fila, a validação de cadência, o recibo transacional e as regras de comparação. O roteiro nativo das rodadas anteriores segue pendente.
- Windows, Intel Core i7-13620H, Node 22.21.0, SQLite 3.50.4 via `node:sqlite`. O benchmark chama o módulo de produção transpilado pelo adaptador da suíte. Cria arquivos temporários próprios, roda as migrações reais, popula massa sintética e fecha e remove os bancos no fim. Nenhum dado real foi consultado.
- A massa histórica mantém uma ficha com cinco exercícios tradicionais de quatro séries, os mesmos IDs de exercício em todas as sessões, uma sessão por dia e nota a cada dez sessões para cada exercício. Isso representa um caso de alta repetição dos mesmos exercícios. O ensaio extenso, em banco separado e sem histórico, tem 20 exercícios de 50 séries e dois circuitos de seis estações por 100 voltas, totalizando 32 ocorrências e 2.200 séries.
- Uma amostra da migração limpa e sete amostras aquecidas por operação, após uma execução preliminar. As operações mutáveis restauram o cenário fora da janela medida. A aplicação da revisão percorre as escritas em transação revertida ao final pelo adaptador, logo seu tempo exclui o COMMIT efetivo. Contagens são de chamadas preparadas e linhas retornadas ao JavaScript, sem contar linhas examinadas pelo SQLite. Tempos em arquivo com WAL, conexão e cache aquecidos, sem montagem da UI. `--explain` coleta planos em execução separada. O tamanho é do arquivo principal após checkpoint e antes dos ensaios ativos.

```powershell
npm run typecheck
node --test tests/*.cjs
node docs/auditorias/benchmarks/04.cjs
node docs/auditorias/benchmarks/04.cjs --explain
```

[Script reproduzível](benchmarks/04.cjs). A seleção por prefixo via runner incluiu `skip.cjs` e `regression.cjs`. Resultado de 92 aprovados, zero falhas, omissões ou cancelamentos, em 7,114 s. O typecheck terminou com código zero.

## Resultados das medições

Primeira abertura do armazenamento vazio, 20,38 ms em uma observação com 21 commits. A mesma instalação sem fichas e com conexão aberta ficou em 0,24 ms. O valor zero na tabela abaixo usa uma ficha simples sintética para possibilitar os fluxos ativos.

| Sessões finalizadas | 0 | 100 | 500 | 1.000 | 5.000 |
|---|---:|---:|---:|---:|---:|
| Séries finalizadas | 0 | 2.000 | 10.000 | 20.000 | 100.000 |
| Banco, bytes | 159.744 | 348.160 | 1.064.960 | 1.974.272 | 9.555.968 |
| Abertura com conexão quente | 0,35 | 0,69 | 2,32 | 4,64 | 25,97 |
| Histórico completo | 0,24 | 5,29 | 24,57 | 48,98 | 273,50 |
| Estatísticas de sete dias | 0,36 | 5,35 | 25,29 | 49,53 | 272,76 |
| Histórico de um exercício, todos os períodos | 0,07 | 0,88 | 4,04 | 7,17 | 42,36 |
| Detalhe por ID | — | 0,19 | 0,25 | 0,19 | 0,18 |
| Iniciar no armazenamento | 1,58 | 1,34 | 1,45 | 1,38 | 1,35 |
| Leitura da abertura com sessão ativa + referências | 0,61 | 3,38 | 13,18 | 25,72 | 180,89 |
| Concluir série com carga | 1,03 | 1,52 | 2,65 | 4,60 | 22,53 |
| Adicionar avulsa | 0,78 | 1,01 | 0,76 | 0,87 | 0,76 |
| Remover série intermediária | 0,95 | 0,83 | 0,79 | 0,87 | 0,85 |
| Substituir e buscar referências | 1,01 | 2,93 | 9,55 | 19,39 | 126,46 |
| Reordenar | 0,82 | 0,83 | 0,75 | 0,94 | 0,80 |
| Finalizar parcial | 1,14 | 3,80 | 13,25 | 24,81 | 148,56 |
| Ler revisão | 0,59 | 0,55 | 0,51 | 0,52 | 0,59 |
| Aplicar revisão, sem commit efetivo | 1,70 | 1,66 | 1,81 | 1,65 | 1,58 |

Tempos em ms, medianas. A 5.000 sessões, mínimo–máximo de 266,89–290,65 ms para histórico, 268,11–286,21 ms para estatísticas, 176,75–185,90 ms para retomada, 124,45–135,48 ms para troca e 143,87–155,53 ms para finalizar. O ensaio de retomada combina `loadWorkout` e `loadPrevious`. O botão Retomar com o app já hidratado tem outro caminho. Iniciar via interface também espera a referência posterior à criação da sessão.

| Ficha extensa e circuitos | Mediana em ms | Chamadas SQL preparadas | Linhas retornadas |
|---|---:|---:|---:|
| Iniciar | 20,07 | 24 | 5.482 |
| Retomar leitura + referências | 10,70 | 15 | 3.293 |
| Adicionar | 15,78 | 14 | 4.471 |
| Remover intermediária | 17,60 | 63 | 4.471 |
| Substituir | 16,56 | 17 | 4.481 |
| Reordenar | 16,35 | 14 | 4.470 |
| Concluir série com carga | 16,62 | 16 | 4.472 |
| Finalizar parcial | 9,77 | 13 | 2.239 |
| Ler revisão | 16,32 | 12 | 3.283 |
| Aplicar revisão, sem commit efetivo | 45,28 | 1.102 | 4.364 |

### Planos de consulta

| Caminho | Evidência do EXPLAIN QUERY PLAN |
|---|---|
| Atividade na abertura | `SCAN s`, séries procuradas pelo índice de `sessionId`, busca de etapas por `setId`, B-trees temporárias para agrupamento e ordem |
| Histórico e estatísticas | `SCAN ss` e `SCAN d` nos esforços, B-trees para agrupamento, ordenação e janela de marcas. A consulta de grupos do período usa `history_by_date` |
| Referências | Dois subplanos correlacionados por exercício efetivo, ambos usando `session_exercise_by_library` e ordenação temporária. A nota também procura a última etapa pelo índice de etapas |
| Concluir tradicional e relatório individual | Índice por exercício de biblioteca e busca de séries por `(sessionId, exercise)`. Histórico individual ordena em B-tree temporária. A verificação de recorde ainda materializa todos os candidatos do exercício |
| Finalizar | Seleção de até duas sessões pelo índice de data mais filtro de ficha. A janela de marcas usa o índice da biblioteca, mantendo candidatos de todas as sessões dos exercícios presentes |
| Sessão ativa, detalhe e ficha | Índice parcial garante uma ativa. PK/índices compostos suportam lookup por sessão e ficha e séries ordenadas por ocorrência. A ordenação por `displayOrder IS NULL, displayOrder, position` tem custo localizado na sessão |

O esquema também possui `session_sequence` para sequência por objetivo e `baseline_plan` para invalidar referências válidas. O problema observado mais frequente é o escopo dos resultados e das agregações, inclusive com buscas indexadas. Um índice de sessões por ficha e data só merece avaliação se o custo de selecionar a sessão anterior persistir com várias fichas e um histórico intercalado. A fixture tem uma única ficha.

## Problemas encontrados

Prioridades P0 para indisponibilidade crítica ou ameaça a dados, P1 para degradação grave de fluxo principal, P2 para degradação relevante ou escala, P3 para otimização de baixo impacto. Evidência de medição refere-se ao ambiente acima.

### D01 · Relatórios globais em histórico e estatísticas · P2
**Confirmado por medição.** `readReports` materializa totais e marcas por sessão e exercício. O período de estatísticas filtra depois em JS. A 5.000 sessões, o histórico devolveu 30.000 linhas SQL e a janela de sete dias, 30.006. Ambos cresceram para cerca de 273 ms e ocupam a fila compartilhada. Filtros e agrupamento do histórico também percorrem as entradas a cada render da tela, embora os cards usem SectionList. [storage.ts](../../src/storage.ts#L1388) · [storage.ts](../../src/storage.ts#L1480) · [App.tsx](../../App.tsx#L624)

**Reprodução e impacto.** Popular 100.000 séries, abrir Histórico e alternar para sete dias na Evolução. A espera cresce com dados fora do recorte e consultas longas podem atrasar gravações enfileiradas. **Solução.** Projetar leituras de lista e agregados por período, com paginação por data e ID onde houver navegação longa. Buscar contexto anterior só para métricas que o exigem. Complexidade alta, risco alto por recordes e comparação retroativa. **Aceite.** Sete dias mantém resultados e diminui substancialmente linhas e latência na massa de 100 mil séries. Páginas têm ordem estável e conservam arquivadas, pulados e empates.

### D02 · Referências históricas no caminho de iniciar, retomar e substituir · P2
**Confirmado por medição.** A troca relê referências de todos os exercícios dentro da escrita. Início e certas retomadas esperam a leitura antes de abrir o treino. Os subplanos ordenam candidatos por exercício, com regras diferentes para série e nota. Isso é correlação SQL, sem uma chamada nativa por exercício. A 5.000 sessões, troca e retomada medida atingiram 126,46 e 180,89 ms. [storage.ts](../../src/storage.ts#L1159) · [storage.ts](../../src/storage.ts#L1554) · [App.tsx](../../App.tsx#L172) · [App.tsx](../../App.tsx#L286)

**Reprodução e impacto.** Repetir cinco exercícios por milhares de sessões e trocar um durante um treino. A confirmação espera dados de ocorrências que não mudaram. **Solução.** Buscar referência apenas do ID efetivo novo na troca, preservar a atualização coerente e avaliar uma consulta orientada por sessão recente para ambas as referências. Só tirar leitura do caminho crítico se o preenchimento tardio não sobrescrever entrada digitada. Complexidade média, risco alto pela seleção corrigida em C01. **Aceite.** Uma troca consulta apenas o substituto. Validar ordem por encerramento, desempates, última etapa de método, nota nula, pulados e confirmação perdida.

### D03 · Recorde carrega marcas em toda conclusão tradicional com carga · P2
**Confirmado por medição.** Uma conclusão carrega os candidatos com carga por exercício e usa `some` e `every` em JS. Na massa grande o comando passou de 54 para 20.054 linhas SQL e de 1,03 para 22,53 ms. [storage.ts](../../src/storage.ts#L1189) · [storage.ts](../../src/storage.ts#L1465)

**Reprodução e impacto.** Concluir em um toque uma série tradicional com carga em exercício frequente. Mais trabalho no comando mais repetido do treino. **Solução.** Avaliar duas respostas escalares no SQLite, existência de marca finalizada e ausência de marca igual ou superior no universo elegível. Complexidade média, risco médio por zero, empate, sessão atual e exclusões. **Aceite.** Resultado idêntico e retorno constante em linhas na mesma massa, com ganho registrado em série válida, empate e regressão de relógio.

### D04 · Finalização agrega marcas antigas dentro da escrita · P2
**Confirmado por medição.** O resumo limita os agregados a duas sessões, mas calcula a janela de marcas de todo o histórico dos exercícios envolvidos e monta mapas antes do commit. A massa grande devolveu 20.031 linhas e levou 148,56 ms. [storage.ts](../../src/storage.ts#L1353) · [storage.ts](../../src/storage.ts#L1388)

**Reprodução e impacto.** Finalizar uma sessão parcial com exercícios recorrentes. O resumo e a confirmação da escrita esperam o histórico relevante. **Solução.** Calcular marcas da sessão atual, da anterior comparável e o melhor anterior por ID efetivo, preservando a ordenação de recordes por ID. Avaliar a menor transação compatível com o resultado de confirmação A02. Complexidade média a alta, risco alto em ordem retroativa e comparação entre fichas. **Aceite.** Paridade de resumo, recorde, aumentos e próximo treino. Reduzir linhas retornadas e duração da transação com 5.000 sessões, inclusive após perda de confirmação.

### D05 · Abertura faz agregação global e hidrata fichas completas · P2
**Confirmado por medição para atividade e por código para fichas.** A montagem do armazenamento começa após sete fontes locais. `loadWorkout` calcula atividade antes da sessão ativa. `readLibrary` inclui fichas arquivadas com metas e métodos e cruza os arrays por filtros repetidos para hidratação e validação. A abertura medida passou de 0,35 a 25,97 ms com uma ficha, e a primeira abertura percorreu 21 transações de migração. Não foram cronometrados fontes, dezenas de fichas ou atualização de binário. [App.tsx](../../App.tsx#L91) · [App.tsx](../../App.tsx#L228) · [storage.ts](../../src/storage.ts#L67) · [storage.ts](../../src/storage.ts#L612) · [storage.ts](../../src/storage.ts#L694)

**Reprodução e impacto.** Abrir com histórico grande ou com muitas fichas ativas e arquivadas. A sessão e os primeiros controles aguardam dados que atendem outras telas. **Solução.** Medir fases e priorizar sessão, objetivo e cabeçalhos de uso imediato. Buscar atividade e blocos conforme a tela, preservando avisos de cadência e validação transacional. Agrupar linhas relacionadas em uma passagem se o profiler mostrar custo. Complexidade média a alta, risco médio. **Aceite.** A primeira interação offline depende apenas das leituras essenciais. Medir abertura limpa, quente e após atualização com as mesmas fichas, atividade e sessão recuperáveis.

### D06 · Treino extenso é relido e reconstruído a cada alteração · P2
**Confirmado por medição e código.** A sessão é lida integralmente antes e depois de comandos como adicionar, concluir, reordenar e remover. O código cruza cada série com etapas e, no caso de cadência, verifica compatibilidade com outras séries. A remoção intermediária renumera linha por linha. No ensaio longo, concluir devolveu 4.472 linhas, remover fez 63 chamadas e aplicar revisão fez 1.102, incluindo escrita individual dos blocos. [storage.ts](../../src/storage.ts#L458) · [storage.ts](../../src/storage.ts#L557) · [storage.ts](../../src/storage.ts#L922) · [storage.ts](../../src/storage.ts#L1060) · [storage.ts](../../src/storage.ts#L1296) · [planChanges.ts](../../src/planChanges.ts#L68)

**Reprodução e impacto.** Executar uma ficha como a extensa e usar remoção intermediária ou atualização da ficha após o treino. O custo cresce com a sessão, mesmo sem histórico. **Solução.** Começar agrupando etapas e ocorrências por ID na hidratação. Avaliar redução de chamadas em remoção e gravação de ficha dentro da mesma transação se o perfil nativo justificar. Complexidade média a alta, risco alto em cadência, ordem e recuperação. **Aceite.** Reduzir CPU e chamadas no cenário extenso com paridade de IDs, ordem, bloqueios, pausa, undo, rollback e resultado de recuperação.

### D07 · Histórico individual monta a série temporal e as linhas de uma vez · P2
**Confirmado por código, com volume medido na leitura.** O exercício frequente retorna 20.500 linhas SQL incluindo notas. A tela usa ScrollView para todas as sessões, séries e notas. O gráfico memoriza pontos por métrica, mas desenha a série em ScrollView horizontal sem janela proporcional ao viewport. A SectionList do histórico geral já virtualiza os cards. A montagem e o consumo de memória do histórico individual dependem de perfil nativo. [App.tsx](../../App.tsx#L1550) · [ExerciseHistoryChart.tsx](../../src/ExerciseHistoryChart.tsx#L39) · [storage.ts](../../src/storage.ts#L1513)

**Reprodução e impacto.** Abrir o exercício mais recorrente em Todos os períodos, trocar a métrica e rolar até notas. Risco de demora no primeiro desenho, travamento e pico de objetos e views. **Solução.** Virtualizar as linhas do detalhe e limitar o desenho à janela visível ou agregar pontos por escala temporal, conservando acesso ao registro bruto. Complexidade média, risco médio por acessibilidade e leitura de pontos. **Aceite.** O total de views montadas é limitado pela janela. Registrar primeiro desenho, rolagem e memória com 5.000 sessões. Conferir recorde, nota, pontos e acesso por leitor de tela.

### D08 · Cronômetro atualiza toda a tela ativa quatro vezes por segundo · P2
**Confirmado por código.** O estado do relógio fica no componente da tela de treino. A cada tick durante descanso, a tela recalcula seleção, contadores, séries e circuitos. O mostrador arredonda para segundos. O efeito de AppState chama o tick mas não suspende explicitamente o intervalo em segundo plano. Há limpeza e o prazo absoluto é persistido. Não há escrita por tick. Guia super slow atualiza a si mesmo a 100 ms e se interrompe ao sair do estado ativo. [RestTimer.tsx](../../src/RestTimer.tsx#L12) · [App.tsx](../../App.tsx#L2395) · [App.tsx](../../App.tsx#L2460) · [CadenceGuide.tsx](../../src/CadenceGuide.tsx#L23)

**Reprodução e impacto.** Cronometrar descanso normal e curto com a lista de exercícios aberta e uma ficha extensa. Contar commits React e callbacks em foreground, após bloquear e depois de voltar. O custo de bateria e a execução em segundo plano dependem do sistema. **Solução.** Isolar a atualização visual do relógio e notificar a tela na transição relevante para pausa curta. Alinhar atualização ao segundo exibido e suspender ticks em background, recalculando pelo prazo no retorno. Complexidade média, risco médio em anúncio, bloqueio do próximo bloco e expiração. **Aceite.** A lista e o editor da série ficam estáveis durante a contagem. Não há ticks iniciados pelo app depois de suspender o relógio. Ao voltar, prazo e zero corretos, pausa preservada e anúncio/vibração de acordo com a regra atual.

### D09 · Rascunho de ficha inteira a cada mudança de edição · P3
**Confirmado por código.** Efeito dispara com o rascunho a cada mudança. A operação lê, desserializa e valida o anterior, valida o novo, serializa e grava tudo na fila. O comportamento protege A03 e salva texto em edição. Em ficha longa, digitação pode empilhar versões e aumentar as gravações. Backlog e impacto no teclado ainda são riscos. [App.tsx](../../App.tsx#L1654) · [storage.ts](../../src/storage.ts#L756)

**Reprodução e impacto.** Digitar rapidamente orientação longa no editor extenso e sair durante a gravação. Medir commits, atraso e recuperação. **Solução.** Só com custo observado, avaliar manter em espera a versão mais recente enquanto uma escrita executa, com confirmação ao navegar e persistência de acordo com o contrato offline. Complexidade média, risco alto de perder texto recente. **Aceite.** Reduzir versões redundantes com recuperação testada ao voltar, bloquear, encerrar e falhar, preservando rascunho inválido e escopo.

### D10 · Dados de telas e consultas antigas podem prolongar uso de recursos · P3
**Risco potencial sustentado pelo código.** O pai retém histórico, estatísticas, resumo e detalhe em estados após mudar de rota. Consultas de exercício protegem o resultado com flag, e Operations invalida por geração, porém a consulta que entrou na fila segue até terminar. Não foi identificado vazamento de listener. [App.tsx](../../App.tsx#L133) · [App.tsx](../../App.tsx#L247) · [App.tsx](../../App.tsx#L1535) · [operations.ts](../../src/operations.ts#L18) · [storage.ts](../../src/storage.ts#L357)

**Reprodução e impacto.** Alternar períodos e telas com massa grande, sair e iniciar treino. Medir retenção após GC e tempo em fila. **Solução.** Se confirmada pressão, liberar estados de resultados ao sair do fluxo correspondente e descartar leituras obsoletas antes de iniciarem, mantendo a navegação de retorno. Complexidade média, risco médio em filtros e preservação da revisão. **Aceite.** Objetos antigos liberados após saída e coleta. Navegação preservada e nenhuma escrita cancelada ou repetida.

### D11 · Referências da revisão crescem com o histórico · P3
**Oportunidade opcional B08.** `capture` guarda ficha e IDs de séries completos por sessão. Referências invalidadas seguem persistidas e a aplicação consome a referência usada. A massa histórica foi sem essas cópias, portanto a tabela de bytes subestima instalações em que elas se acumulam. [storage.ts](../../src/storage.ts#L321) · [storage.ts](../../src/storage.ts#L508) · [storage.ts](../../src/storage.ts#L1014)

**Reprodução e impacto.** Repetir treinos reais da fixture extensa, alternando alterações da ficha, e comparar bytes dos snapshots e WAL. **Solução.** Medir a contribuição antes de propor retenção. Considerar limpeza de referências definitivamente inutilizáveis após definir o tratamento de avisos e revisões retomáveis. Complexidade baixa a média, risco médio para revisão e diagnóstico. **Aceite.** Medir economia em fixture com snapshots reais e verificar que histórico, referência válida, conflitos e conteúdo incompatível continuam acessíveis conforme contrato.

### D12 · Listas de edição e catálogo processam e montam todos os itens · P3
**Risco potencial.** O picker normaliza nomes, filtra, ordena por grupo e monta a lista em ScrollView. O editor e o painel de reordenação também montam seus blocos integralmente. O arrasto usa intervalo durante a movimentação, com limpeza. A estrutura extensa de `App.tsx` concentra estados, mas tamanho do arquivo sozinho não demonstra custo de execução. [App.tsx](../../App.tsx#L1254) · [App.tsx](../../App.tsx#L1445) · [App.tsx](../../App.tsx#L1833) · [ReorderList.tsx](../../src/ReorderList.tsx#L56)

**Reprodução e impacto.** Pesquisar em catálogo com centenas de exercícios locais, editar ficha extensa e arrastar no início e no fim. Procurar atraso no teclado, montagem e responsividade. **Solução.** Otimizar apenas a tela cujo perfil demonstrar custo, começando pela lista do picker e pela derivação dos nomes. Complexidade média, risco médio em foco, gesto e acessibilidade. **Aceite.** Menos trabalho ao digitar e rolar na massa escolhida, com seleção por ID, prioridades de grupos, recentes e arrasto preservados.

## Matriz de prioridades e ordem recomendada

| Prioridade | Achados | Encaminhamento |
|---|---|---|
| P0 | Nenhum demonstrado | Sem bloqueio crítico identificado |
| P1 | Nenhum demonstrado | Reclassificar se perfil nativo confirmar degradação grave |
| P2 | D03, D02, D04 | Primeiro, reduzir trabalho no caminho de registrar, retomar, trocar e finalizar |
| P2 | D01, D07 | Depois, tratar consulta, transferência e montagem de relatórios e histórico individual |
| P2 | D05, D08, D06 | Perfilar em aparelho e priorizar a abertura, os ticks e as fichas extensas conforme impacto |
| P3 | D09, D10, D11, D12 | Medir backlog, retenção, disco e listas antes de optar por mudanças |

A fila única é parte da consistência e da recuperação A02. Reduzir o tempo de ocupação e de transação é o alvo. WAL ajuda na persistência, mas também deve ser medido em disco durante picos. A conexão reutilizada e o recibo temporário de uma linha não demonstraram crescimento proporcional ao histórico.

## Roteiro em dispositivos físicos

Usar build de release e, para instrumentação, build de perfil separado e equivalente. Incluir pelo menos um Android de entrada, um Android intermediário e um iPhone mais antigo suportado. Isolar instalação e banco sintético. Registrar modelo, versão do SO, build, espaço livre, estado térmico e configuração de acessibilidade. Repetir cada cenário com as massas da tabela e uma massa mista com métodos, pausas, notas, arquivadas e referências. Guardar amostras, mediana e percentis apenas com repetições suficientes.

| Cenário | Procedimento e evidência |
|---|---|
| Abertura e migração | Instalar e abrir em modo avião, medir do lançamento até interação disponível. Separar processo frio, retorno quente e upgrade com banco anterior sintético v12/v15/v20. Marcar fontes, abertura, migrações, consultas e primeiro desenho. Verificar versão, rascunho, histórico e descanso preservados |
| Fichas e treino | Abrir ficha ativa e arquivada, iniciar e retomar, editar kg/reps e concluir em um toque. Adicionar, remover, desfazer, trocar e reordenar com circuito. Medir toque até confirmação, duração de fila e transação. Confirmar IDs, ordem, descanso e seleção |
| Resumo e revisão | Finalizar integral e parcial, abrir resumo e voltar do detalhe. Aplicar com seleção e conflito, repetir após perda de confirmação. Medir até resumo e até ficha atualizada, separando leitura e escrita efetiva |
| Histórico e gráficos | Abrir histórico e exercícios frequentes, rolar, trocar métrica e alternar períodos rapidamente. Perfilar JS e UI, views montadas, alocação e memória após várias idas e voltas. Comparar séries, notas, recordes e agregados |
| Ciclo de vida | Descanso normal e curto, pausa, +/-15, pular, expiração e tela bloqueada. Voltar antes e depois do prazo, matar processo e retomar offline, inclusive com timer pausado. Interromper guia super slow e voltar entre reduções e voltas. Registrar callbacks, commits React e anúncio/vibração, com leitor de tela ligado e desligado |
| Bateria e disco | Comparar sessões equivalentes com tela e brilho fixos, descanso correndo e pausado, foreground e bloqueio. Usar Perfetto/Power Profiler ou Instruments conforme suporte. Registrar energia em repetições controladas, tamanho de banco e WAL antes/depois de uso e checkpoint, com snapshots reais sintéticos |

## Limitações

Não houve aparelho físico, Hermes, ponte Expo nativa, medição de bateria, memória ou FPS, nem tempos ponta a ponta de UI. O SQLite de desktop e seu planejador podem divergir da biblioteca embarcada. A primeira migração tem uma amostra e nenhuma medição de upgrade de versão nesta etapa. A suíte verifica migrações e recuperação funcional com adaptador. O tempo da abertura quente representa uma consulta em conexão já aberta, sem tempo de lançamento. Abertura de ficha na interface usa dados já hidratados e não foi cronometrada isoladamente. O benchmark extenso cobre o custo estrutural de circuitos, sem medir separadamente carga de drop set e rest-pause. A fixture histórica favorece reaproveitamento dos mesmos exercícios, contém poucos objetivos e fichas e não modela competições por conexão, pressão real de armazenamento, perda de energia ou concorrência com o sistema. A revisão simulou rollback em vez de flush durável.

## Parecer final

A base funcional automatizada está aprovada. A avaliação de desempenho para publicação segue condicionada à validação nativa dos fluxos principais e do uso de recursos em aparelho de entrada. Os maiores ganhos mensuráveis nesta rodada estão em limitar consultas históricas acopladas à execução e a relatórios curtos. A auditoria não alterou produção, esquema, dependências ou histórico Git.

## Acompanhamento das correções D03, D02 e D04

Correções aplicadas nessa ordem. D03 consulta a existência de marca finalizada e de marca igual ou superior sem carregar a lista histórica. D02 tenta primeiro um conjunto pequeno de sessões recentes e mantém a busca indexada por exercício para referências antigas. A troca consulta somente o substituto e a tela preserva as referências dos demais IDs. D04 calcula as marcas da sessão atual e da sessão anterior comparável e consulta o histórico de recordes em SQL com a ordem original por ID. As gravações e seus resultados permanecem dentro das transações existentes, inclusive a recuperação por recibo.

Nova linha de base coletada imediatamente antes das correções com o mesmo script. Cada célula mostra a mediana em ms antes → depois, com sete amostras aquecidas por operação.

| Sessões / séries | D03 Concluir com carga | D02 Retomar com referências | D02 Substituir | D04 Finalizar parcial |
|---|---:|---:|---:|---:|
| 0 / 0 | 0,93 → 0,96 | 0,65 → 0,93 | 1,18 → 1,14 | 1,84 → 1,30 |
| 100 / 2.000 | 1,31 → 1,03 | 3,66 → 2,28 | 2,72 → 1,32 | 3,65 → 1,58 |
| 500 / 10.000 | 2,70 → 1,66 | 18,11 → 3,95 | 9,57 → 1,26 | 13,00 → 1,91 |
| 1.000 / 20.000 | 4,46 → 2,20 | 26,65 → 6,28 | 18,69 → 1,42 | 25,25 → 2,91 |
| 5.000 / 100.000 | 21,93 → 11,29 | 192,48 → 28,32 | 126,12 → 1,29 | 155,69 → 11,27 |
| Ficha extensa sem histórico | 50,36 → 16,20 | 11,25 → 11,09 | 48,07 → 16,67 | 26,54 → 9,46 |

A 100.000 séries, a conclusão passou de 20.054 para 55 linhas retornadas pelas consultas e a finalização de 20.031 para 36. A retomada retornou 60 nas duas rodadas. Seu ganho vem da forma de localizar as referências. Ela ainda inclui a agregação de atividade da abertura, tratada em D05. O ensaio extenso teve variação entre rodadas, inclusive na linha de base da auditoria, e a hidratação integral da sessão segue sendo parte dos comandos. Não é possível atribuir toda a diferença de tempo desse cenário às correções.

A verificação de tipos e os 95 testes passaram. A regressão cobre empate e relógio regressivo, série forte na sessão atual, referência fora das 32 sessões recentes, perda de confirmação da troca e comparação entre fichas sem confundir aumento de carga com recorde. A medição continua em Node e SQLite de desktop com dados sintéticos. Permanece pendente o roteiro físico de latência e retomada offline.

## Acompanhamento das correções D01 e D07

**D01.** A abertura do Histórico lê um índice leve para manter filtros e calendário disponíveis e busca cartões em páginas de 30 IDs na ordem de encerramento e ID. O detalhe carrega o resumo completo ao abrir. Estatísticas de período limitado agregam somente as sessões do recorte. A classificação de recordes usa a melhor marca anterior e considera sessões intercaladas por ID, inclusive quando o relógio do aparelho recua. O calendário mantém dias com registros sem execução. As leituras continuam locais, sem migração.

**D07.** A lista individual usa SectionList para montar notas e sessões conforme a rolagem. O gráfico horizontal usa FlatList e desenha por célula, com escala compartilhada e conexão entre pontos vizinhos. Cada ponto continua selecionável e conserva data, valores e rótulo acessível. A consulta individual permanece integral para o período selecionado e alimenta recorde, notas e pontos do gráfico.

Nova linha de base coletada antes das correções. Medianas em ms, sete amostras aquecidas por operação. A primeira coluna de latência de Histórico compara a abertura anterior, que buscava todos os cartões, com o índice e a primeira página atuais. A busca ao abrir um detalhe foi medida separadamente.

| Sessões | Histórico antes → depois | Estatísticas de sete dias antes → depois | Consulta do exercício antes → depois |
|---|---:|---:|---:|
| 0 | 0,24 → 0,03 | 0,36 → 0,89 | 0,09 → 0,08 |
| 100 | 6,34 → 4,03 | 6,06 → 2,42 | 0,87 → 0,86 |
| 500 | 30,33 → 7,52 | 28,67 → 6,26 | 4,34 → 3,77 |
| 1.000 | 58,19 → 13,44 | 58,76 → 11,10 | 25,41 → 7,61 |
| 5.000 | 819,75 → 70,71 | 296,07 → 69,33 | 46,91 → 49,66 |

A 5.000 sessões, o Histórico passou de 30.000 para 5.030 linhas retornadas ao JavaScript. As 5.000 linhas do índice guardam somente identificação, filtros, data e indicador de execução. Estatísticas de sete dias passaram de 30.006 para 13 linhas. A consulta de um exercício continuou em 20.500 linhas. O detalhe com resumo sob demanda ficou em 0,80 ms no desktop. A rodada anterior de D03/D02/D04 havia observado 275,70 ms para abertura do Histórico completo. A nova linha de base de 819,75 ms teve intervalo de 786,57 a 906,86 ms e indica variação relevante entre rodadas. A redução de linhas confirma a diferença de trabalho.

O typecheck e os 96 testes passaram. A regressão cobre páginas fora da sequência de IDs, sessão pulada sem execução, recorde previamente estabelecido fora do intervalo e paridade do detalhe. Os testes anteriores continuam verificando os pontos das três métricas. A virtualização foi verificada na estrutura do código. Permanecem pendentes medidas de views efetivamente montadas, primeira pintura, rolagem e acessibilidade em dispositivo físico.

## Acompanhamento das correções D05, D08 e D06

**D05.** A abertura inicia a leitura do SQLite enquanto as fontes locais carregam. A primeira leitura recupera a sessão ativa, objetivos, fichas ativas e recência necessária às sugestões. A consulta de duração média é adiada até a biblioteca estar visível e o app estar ocioso. Fichas arquivadas e seus avisos de cadência são carregados ao entrar em Arquivadas. A hidratação das fichas agrupa as linhas relacionadas em uma passagem. A recuperação explícita continua usando a leitura completa, com os bloqueios vigentes.

**D08.** Os mostradores atualizam no próximo segundo exibido, com o prazo absoluto como referência. A tela de treino observa apenas a transição que altera a disponibilidade do treino ao vencer a pausa. Os agendamentos são cancelados no segundo plano e o prazo é recalculado na volta. A pausa mantém o tempo salvo, e zero, anúncio e vibração seguem a lógica de conclusão. Em teste com relógio controlado de 2,5 s, houve três mudanças do mostrador após a leitura inicial e uma transição do estado do treino ao expirar. A configuração anterior agendava dez ticks de 250 ms nesse intervalo. Outro teste verificou a suspensão dos ticks e o retorno antes e depois do prazo. Esses dados não medem renderizações ou energia no aparelho.

**D06.** A sessão consulta o descanso junto do cabeçalho, indexa as etapas por série e mantém a validação da ocorrência inteira nas transações. A captura agrupa IDs por ocorrência. A renumeração move o sufixo para uma faixa livre e depois para a posição final, preservando a chave única e os IDs. A revisão insere metas e etapas em lotes limitados. A regressão injeta falha após a primeira atualização da renumeração e confirma rollback, desfazer e recuperação por recibo.

Nova linha de base coletada antes das alterações com os mesmos bancos sintéticos. Medianas em ms de sete amostras aquecidas, antes → depois. Retomada inclui a leitura inicial com sessão ativa e a consulta de referências.

| Sessões finalizadas | Abertura com conexão quente | Retomada com referências |
|---:|---:|---:|
| 0 | 0,36 → 0,29 | 1,00 → 0,80 |
| 100 | 0,82 → 0,32 | 2,67 → 1,75 |
| 500 | 2,35 → 0,57 | 3,83 → 2,02 |
| 1.000 | 4,56 → 0,81 | 6,02 → 2,52 |
| 5.000 | 25,46 → 6,25 | 26,42 → 8,17 |

A primeira abertura de um banco vazio foi de 21,51 → 20,64 ms em observação única, com as mesmas migrações. A atividade detalhada adiada ficou em 24,43 ms com 100.000 séries. O custo permanece quando a consulta é necessária. A medição de abertura não inclui carregamento de fontes, desenho ou interação em aparelho.

| Ficha extensa de 2.200 séries | Mediana em ms | Chamadas SQL preparadas |
|---|---:|---:|
| Iniciar | 19,63 → 15,19 | 24 → 23 |
| Adicionar série | 15,55 → 16,45 | 14 → 12 |
| Remover série intermediária | 16,12 → 16,91 | 63 → 14 |
| Concluir série com carga | 16,54 → 17,07 | 16 → 14 |
| Reordenar | 15,64 → 16,95 | 14 → 12 |
| Ler revisão | 17,51 → 15,63 | 12 → 11 |
| Aplicar revisão, sem COMMIT efetivo | 46,59 → 27,28 | 1.102 → 68 |

A redução de chamadas de remoção e conclusão não produziu queda consistente de latência no adaptador de desktop. Ele ainda entrega mais de 4.400 linhas nesses comandos da ficha extensa. O app continua relendo a sessão para manter as validações e projetar o estado confirmado. O ganho pela redução de travessias da ponte nativa precisa de medição em aparelho, assim como o carregamento em modo avião, o cronômetro com a tela bloqueada e a latência de aplicar a revisão com COMMIT efetivo.

Typecheck e 99 testes aprovados. A cobertura adicional verifica abertura com treino em descanso, arquivada incompatível, duração adiada e transições do cronômetro. Nenhum dado real foi consultado. O esquema permanece na versão 21.

## Acompanhamento das correções D09 a D12

**D09.** O editor inicia uma escrita e mantém somente a versão mais recente em espera. Ao voltar, salvar ou descartar, aguarda o fim dessas gravações para evitar a saída com um rascunho pendente ou a recriação depois do descarte. Em confirmação incerta, a próxima tentativa verifica o recibo anterior. A validação do rascunho persistido e o escopo da ficha continuam protegidos pela fila do SQLite.

**D10.** Ao sair do fluxo, o app libera os resultados de histórico, evolução, detalhe e resumo. Conserva os filtros e dados necessários durante a visita ao detalhe e a seleção da revisão enquanto o resumo continua acessível. Leituras obsoletas são descartadas antes de começar na fila, com verificações entre as etapas dos relatórios. Uma instrução SQL já enviada pode terminar. O teste confirma que uma leitura cancelada em espera não chega a abrir o banco, e que a próxima operação prossegue.

**D11.** A finalização elimina em sua própria transação somente a referência válida que foi comparada com a sessão e não tem mudanças de ficha. Referências incompatíveis, propostas ainda consultáveis, conflitos e referências históricas já persistidas são preservados. O comando de aplicar revisão valida a sessão mesmo quando a referência foi eliminada. O histórico continua independente. A suíte cobre confirmação perdida na finalização, incompatibilidade de referência e proposta conflitante.

**D12.** A biblioteca usa lista virtualizada e reutiliza os nomes normalizados durante a busca. Recentes, ordem de seleção, filtragem e prioridade do grupo do substituto são preservados. A reordenação monta uma janela de linhas e mantém a alça ativa montada durante a rolagem automática. O editor mantém seus controles em edição montados para preservar o foco e memoriza os cabeçalhos dos demais blocos.

### Comparação específica

```powershell
node docs/auditorias/benchmarks/09-12.cjs
```

Os ensaios abaixo usam arquivos SQLite descartáveis. As medianas usam sete amostras aquecidas. A comparação de busca inclui montar o índice uma vez e executar seis pesquisas sobre o mesmo catálogo. A janela de reordenação é uma contagem calculada do código, sem montagem em React Native.

| Ensaio | Antes | Depois |
|---|---:|---:|
| D09 · 40 versões do mesmo rascunho concorrentes | 40 gravações e 46,48 ms | 2 gravações e 1,97 ms |
| D11 · Referências após 100 treinos sem mudanças na ficha | 100 referências e 1.584.194 bytes de JSON | 0 referências |
| D11 · Arquivo SQLite após checkpoint | 3.112.960 bytes | 1.486.848 bytes |
| D12 · Seis buscas sobre 5.000 exercícios | 359,78 ms | 68,76 ms |
| D12 · Linhas candidatas a montagem em janela de 640 px com itens de 96 px | 5.000 | 11 na janela medida, 12 com a linha arrastada fora da janela |

A versão final do rascunho foi conferida em ambas as estratégias, os 100 treinos continuaram no histórico e as seis pesquisas retornaram as mesmas contagens. O cenário de rascunhos simula rajadas simultâneas. A economia durante digitação depende da sobreposição real com a escrita.

### Comparação com o benchmark geral

O benchmark 04 foi executado antes e duas vezes depois. A carga histórica de 5.000 sessões foi sem referências porque as sessões são semeadas diretamente. Nos casos ativos o roteiro introduz mudanças de ficha, por isso a finalização mantém a referência. Medianas em ms.

| Operação | Antes | Depois | Repetição |
|---|---:|---:|---:|
| Histórico com 5.000 sessões, índice e primeira página | 74,77 | 270,47 | 222,55 |
| Finalização parcial com 5.000 sessões anteriores | 29,38 | 15,89 | 18,40 |
| Reordenar ficha extensa, somente persistência | 48,22 | 56,97 | 64,48 |
| Finalização parcial da ficha extensa | 32,00 | 12,71 | 41,06 |
| Aplicação da revisão extensa, sem COMMIT efetivo | 88,40 | 27,92 | 89,55 |

As rodadas variaram de forma relevante. Histórico foi mais lento nas duas execuções posteriores, com as mesmas três chamadas SQL e 5.030 linhas retornadas. O ensaio não usa sinal de cancelamento e as consultas dessa abertura continuam iguais. Os resultados não isolam a causa da diferença de tempo. Reordenar continuou com 12 chamadas e 4.470 linhas na ficha extensa. O benchmark mede a persistência desse comando, enquanto D12 reduz a montagem das linhas da interface. A inspeção de referência acrescentou uma consulta na finalização com revisão disponível. A decisão de retenção foi medida separadamente no ensaio sem mudanças.

### Verificação

O typecheck e os 103 testes passaram. A suíte inclui regressões de coalescência, cancelamento de leitura antes da fila executar, descarte seletivo de referência, cadência inválida após finalizar, prioridade da busca e limites da janela de reordenação. As regras de histórico, ficha arquivada, funcionamento offline e recuperação por recibo continuam cobertas. O esquema permanece na versão 21. Foco com teclado, arrasto fora da janela, acessibilidade, objetos liberados após coleta e encerramento em modo avião ainda precisam de verificação em aparelho.
