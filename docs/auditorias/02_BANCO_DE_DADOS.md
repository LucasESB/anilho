# Anilhô · Auditoria 02 — Banco de dados

28/12/2026 · HEAD `1899302cd3a04258625e60e6d9a24df023bc5491` · árvore inicialmente limpa (git status --short). Diagnóstico local, sem alterações de código, dependências ou dados reais. Referências de linha S = src/storage.ts, W = src/workout.ts, A = App.tsx.

## Resumo executivo

O SQLite chega à **versão 21**. As 21 reaberturas sintéticas preservaram os dados verificados da sessão importada. A fila continuou utilizável depois de falhas e cinco operações voltaram integralmente ao estado anterior nas tabelas verificadas. O maior risco observado é a indisponibilidade persistente causada por um único JSON inválido. Não se observou corrupção física ou perda irreversível nos ensaios.

**2 P0, 2 P1, 3 P2 e 1 P3.** Corrigir os dois bloqueios antes de distribuir uma atualização e testar recuperação local sem conexão. P0 indica impossibilidade demonstrada de acesso por meio da aplicação diante do dado indicado. Não estima a frequência desse dado em produção. A02 e A03 têm manifestações concretas abaixo. A contagem não soma novamente os itens da auditoria 01.

## Método e evidências

- Windows, Node 22.21.0, node:sqlite 3.50.4 experimental. npm run typecheck sem diagnósticos. node --test tests/skip.cjs passou 28/28, sem pulos. Único arquivo de testes versionado identificado. Sem export do Expo ou execução nativa.
- Ensaios adicionais por stdin, adaptador de tests/skip.cjs:1–62 e transpile do código de produção, BEGIN/COMMIT/ROLLBACK, AsyncStorage simulado. Apenas DatabaseSync(':memory:'). Reabertura significa nova instância do módulo sobre a mesma base em memória. Não houve encerramento de processo, arquivo WAL persistente ou ponte nativa. Scripts exploratórios não foram adicionados ao projeto.
- Nas 21 origens, antes e depois da atualização, PRAGMA integrity_check retornou ok, foreign_key_check não retornou linhas e foreign_keys retornou 1. Nessas bases a conexão começou explicitamente com FKs desativadas. S64–68 solicita WAL e FKs a cada abertura, sem ler de volta o modo. Em memória não se comprova WAL. Os mesmos três controles passaram também na massa de desempenho, nos cinco rollbacks operacionais e em casos semanticamente inválidos (B02, B06).
- Fontes de regra e integração: AGENTS.md, especificação §§3–6, auditoria 01, package.json, S, W, App, planEditor, planChanges, PlanReview, progress, componentes de histórico, descanso e cadência. SQLite concentra treino e fichas. AsyncStorage fornece legado e preferências como vibração e incremento (A2318–2395), fora das transações de treino.

## Mapa físico e lógico

S8–318. I = INTEGER, T = TEXT, ? permite NULL. Demais campos obrigatórios, sem padrão explícito salvo indicação. PK I simples é alias de rowid com geração automática, AI indica AUTOINCREMENT. PK composta na ordem indicada. → é FK, † apaga em cascata. Sem ON UPDATE CASCADE, demais ações NO ACTION. As tabelas de domínio são estas 15, além da interna sqlite_sequence para os dois AI.

|Tabela|PK e colunas|Restrições e vínculos|
|---|---|---|
|objective|id I PK, name T, nameKey T, autoSequence I=0|nameKey único, flag 0/1|
|plan|id I PK, name T, division T, objective T, objectiveId I?, objectivePosition I?, archivedAt I?|objectiveId → objective, par objetivo/posição único inclusive arquivadas, NULL pode repetir|
|exercise_library|id I PK, name T, nameKey T, origin T, muscleGroup T?|chave única, catalog/local, grupo em MUSCLE_GROUPS|
|plan_exercise|PK(planId I, position I), id T, name T, detail T, rest I, restPauseSeconds I?, restPauseBlocks I?, tempo T?, libraryId I?, guidance T?|planId → plan, libraryId → exercise_library, descanso ≥0, pausa >0, blocos 1–100|
|plan_set|PK(planId I, exercise I, number I), grams I?, reps I|par inicial → plan_exercise, número e reps >0, gramas ≥0|
|plan_drop|PK(planId I, exercise I, step I), grams I?, reps I|par inicial → plan_exercise †, mesmos limites|
|plan_circuit|PK(planId I, position I), size I, rounds I, rest I|planId → plan †, tamanho ≥2, voltas 1–100, descanso ≥0|
|plan_draft|scope T PK, content T|JSON por escopo, sem FK|
|session|id I PK AI, planId I, name T, division T, objective T, startedAt I, endedAt I?, objectiveId I?|fim ≥ início, uma aberta global, IDs de origem lógicos|
|session_exercise|PK(sessionId I, position I), id T, name T, detail T, rest I, libraryId I?, originalLibraryId I?, originalName T?, skipped I=0, displayOrder I?, note T?, guidance T?|sessionId → session †, ambos IDs de catálogo → exercise_library, descanso ≥0, flag 0/1|
|session_set|id I PK AI, sessionId I, exercise I, number I, targetGrams I?, targetReps I?, grams I?, reps I, completedAt I?, restPauseSeconds I?, tempo T?, stoppedAt I?|par sessão/exercício → session_exercise †, únicos (sessionId,exercise,number) e (sessionId,id), número/reps/pausa >0, gramas ≥0|
|session_drop|PK(setId I, step I), targetGrams I?, targetReps I, grams I?, reps I, completedAt I?|setId → session_set †, passo/reps >0, gramas ≥0|
|session_circuit|PK(sessionId I, position I), size I, rounds I, rest I|sessionId → session †, limites de plan_circuit|
|rest|sessionId I PK, source I, endsAt I?, pausedMs I?|par → session_set(sessionId,id) †, exatamente um prazo ou saldo positivo|
|plan_baseline|sessionId I PK, planId I, snapshot T, stale I=0|sessionId → session †, ficha lógica, stale sem CHECK|

Objetivo 1:N fichas, cada ficha 1:N ocorrências e circuitos, ocorrência 1:N metas e etapas. A sessão replica essa árvore com etapas por série, 0/1 descanso e 0/1 referência. Estações pertencem ao intervalo de posições do circuito, sem FK de intervalo. A biblioteca é compartilhada por ocorrências. Não há FK entre sessão e ficha por desenho. Excluir ficha remove rascunho próprio, metas e ocorrências explicitamente, deixando cópia ativa e histórico. nextPlanId considera também IDs históricos (S716–738). Um rascunho solto ou referência a ficha ausente não é detectado por foreign_key_check.

Nome, objetivo textual, orientações, metas, valores e métodos copiados preservam o instante do início. originalName e originalLibraryId preservam a primeira identidade. snapshot guarda a estrutura anterior inclusive IDs de séries para comparação. Não deduplicar essas cópias por JOIN ao cadastro vivo. Em contraste, plan.objective é texto legado que pode divergir do vínculo atual, a leitura moderna usa objectiveId. Rascunhos também podem guardar texto e ID, com preferência pelo nome atual em S624–633. Não usar texto antigo para recompor identidade automaticamente.

## Migrações e reabertura

S64–324 lê user_version uma vez e executa todos os limiares superiores em ordem, cada qual em transação própria com versão no fim. Uma falha mantém os passos já confirmados. Abertura rejeitada fecha o handle e libera a promessa para nova tentativa. Não há reparo de DDL incoerente com a versão. Banco acima de 21 é rejeitado após os pragmas de conexão, antes das migrações. Testado 22 como sentinela de versão futura, sem pretender representar seu esquema.

**Experimento M.** Para cada n de 1 a 21, começar do zero com legado startedAt=100, exercício 0 série 1 concluída, carga '0', 8 reps, id x e pausa de 5.000 ms. No adaptador lançar uma interrupção imediatamente após COMMIT quando user_version=n, sem rollback após commit. Conferir pragmas, reabrir sem interrupção, exigir versão 21, nove séries, primeira com 0 g e 8 reps e saldo 5.000. Cada origem abaixo passou essas verificações. A origem 21 testa só reabertura. A criação vazia 0→21 também ocorreu nas fixtures. Nenhuma versão intermediária foi simulada apenas mudando a etiqueta. São esquemas gerados pela cadeia atual, sem amostras de binários antigos. O resultado M não certifica todos os conteúdos possíveis.

|Destino e origem reaberta em M|Transformação e ponto de atenção|
|---|---|
|1|Esquema inicial e importação condicional do protótipo, B03|
|2|Objetivos por nome normalizado e FK opcional nas fichas|
|3|Posição inicial igual ao ID para vinculadas e índice único|
|4|Etapas de drop da ficha e da sessão|
|5|Pausa e blocos, reutilização de session_drop|
|6|Cadência JSON opcional nas ocorrências da ficha e séries da sessão|
|7|Duas tabelas de circuito, sem inferir circuitos antigos|
|8|Biblioteca, FKs e índice, preenche fichas por nome|
|9|Preenche ocorrências da sessão por nome distinto, homônimos normalizados podem convergir|
|10|Grupo opcional e exclusão apenas de catálogo sem uso nas duas árvores|
|11|Rascunhos por escopo|
|12|stoppedAt opcional|
|13|Remove modelo reconhecido por IDs, nomes, três exercícios, nove metas e filtros de métodos/rascunho. Preserva sessão. B01|
|14|Ativa sequência para objetivos existentes, novos começam desligados. Preenche objetivo da sessão pela ficha atual, B04|
|15|archivedAt nulo mantém fichas ativas|
|16|Identidade original nula até primeira troca|
|17|skipped inicia em 0|
|18|displayOrder nulo usa position|
|19|note opcional sem preenchimento|
|20|guidance opcional em ambas as árvores, sem retroagir|
|21|baseline, índice parcial e 15 gatilhos de INSERT/UPDATE/DELETE em cinco tabelas. Sem reconstrução retroativa|

Instalação nova sem legado fica vazia. Atualizada pode manter objetivos com sequência ligada, sessões sem ficha e sem revisão retroativa. A suíte também desmonta estruturas recentes para testar origens anteriores, inclusive 16, 19 e 20 com dados adicionais. Em M, a partir de 13 o modelo já saiu, portanto M sozinho não testa uma ficha completa atravessando 15→16. Só por inspeção para casos específicos como remoção de catálogo sem uso, agrupamento de nomes ambíguos e combinações antigas de métodos.

**Falha interna 20→21.** Criado gatilho sintético homônimo invalidate_plan_set_DELETE na v20. A abertura falhou durante o laço, ficou em 20 e sqlite_master mostrou zero plan_baseline. Retirada apenas a colisão sintética, a mesma API abriu com pragmas íntegros. Em 12→13, duas tentativas com entrada inválida repetiram o erro sem perder a ficha (B01). Isso diferencia rollback de recuperação funcional.

## Fila, transações e matriz de integridade

S327–340 encadeia leituras e escritas na mesma Promise. O primeiro trabalho cria connection, os seguintes aguardam. A rejeição chega ao chamador e a cauda resolve nos dois caminhos. Não há transação por leitura simples nem isolamento de outro processo. withTransactionAsync usa BEGIN, COMMIT e ROLLBACK (node_modules/expo-sqlite/src/SQLiteDatabase.ts:140–151). A exclusão entre operações depende de todos passarem por access. Uma promessa que nunca termina paralisa a fila, inclusive se uma tarefa vier a aguardar outra enfileirada atrás dela. Não identifiquei esse ciclo nos auxiliares atuais. Não há prazo, política explícita para BUSY ou reabertura automática de handle já aberto com erro permanente. Leituras compostas podem divergir sob escritor externo.

A146–175 bloqueia ações concorrentes e guarda a tarefa inteira para repetir inclusive quando accept falha. O bloqueio da interface A02 pode persistir com fila saudável. Exemplo A203–204, startWorkout confirma antes de loadPrevious. Repetir encontra a ativa, mas outros comandos criadores podem duplicar. Edições imediatas e rascunhos têm caminhos próprios. Uma leitura correta no instante da execução pode estar obsoleta quando sua resposta chega.

Na tabela, cada chamada de escrita usa uma transação, incluindo suas releituras internas. Erro propagado antes do commit deve desfazer o conjunto. Duas chamadas distintas não formam unidade. **F** indica rollback injetado nesta auditoria, **E** exercício adicional sem falha, **T** cobertura relacionada da suíte, **L** inferência do código. Os marcadores valem apenas para os cenários descritos.

|Operação e linhas S|Unidade, repetição e risco residual|Base|
|---|---|---|
|Biblioteca 342–388|nameKey único, criar repetido pode rejeitar, classificar sobrescreve grupo, FK impede referência ausente|L|
|Objetivo 579–594,740–753|criar/renomear e reler, colisão pela chave, flag absoluta pode ser repetida|E criação e renomeação|
|Ficha 755–833|valida, resolve objetivo, substitui blocos, apaga rascunho e relê. Criar novamente sem ID gera outra ficha, editar pode invalidar revisão mesmo revertido|T|
|Rascunho 624–646|upsert por escopo, último vence, exclusão repetível, não há revisão contra edição antiga|T|
|Mover/atribuir 648–680|troca usa NULL intermediário, vínculo atualiza rascunho no mesmo commit. Repetir direção pode mover duas posições|E atribuição, L movimento|
|Duplicar 888–910|copia todas as tabelas da ficha, novo ID e nome por chamada, repetição cria outra|E/T|
|Arquivar/restaurar 682–714|predicados de estado, bloqueio da ativa no arquivo, nome livre com sufixo, posição reservada. Segundo comando igual rejeita|E caminho simples|
|Excluir 716–731|remoções explícitas e cascatas, não elimina sessões. Repetição sem alvo não tem efeito enquanto ID não for reutilizado|E|
|Iniciar 390–445,912–918|captura, voltas, etapas, metas, referência e releitura juntas. Duas chamadas concorrentes retornaram mesmo ID. Mesmo com outro plano solicitado retorna a ativa existente|E/T|
|Editar/concluir 1036–1102|aplicação coletiva valida alvos, gravação individual verifica pendência e passo, repetição concluída vira no-op. Carga, etapa e descanso juntos. B05|F no descanso|
|Circuito e métodos 407–436,1049–1137|ordem da volta, pausa curta, conclusão do passo, interrupção e reabertura. Passo anterior não avança de novo. Reabrir sem expected exige cuidado com repetição|T parcial, L interrupção|
|Séries 1138–1185|expectedLastId, renumeração e exclusão, desfazer em nova transação confere sequência e identidade, preserva ID e metas. Duplo adicionar com mesmo último não acrescenta duas|F renumeração, T|
|Extra 942–960,981–1007|max+1, ID extra- aleatório, inserção com séries, exclusão elegível em cascata sem compactar posições. Repetição cria extra legítimo, remover de novo rejeita, descanso absoluto|F inserção, T|
|Ordem/pulo 962–998|permutação por ID e circuito indivisível, flag com elegibilidade, reaplicar mesma ordem não acumula deslocamento|T|
|Nota/troca 1009–1034|nota por sessão, ID e biblioteca, troca exige confirmação do texto, limpa nota e cargas em conjunto. Mesma troca rejeita, retorno ao original não recupera carga|F/T|
|Descanso 528–536,1188–1208|uma origem por sessão, saldo ou prazo, comando relativo repetido pode alterar tempo novamente|E pausa importada, L ações|
|Fim/descarte 1210–1229|confere ativa, parcial e registros, termina e remove descanso com resumo ou exclui sem execução. Nova tentativa após commit não encontra ativa. Pulados sem execução podem ficar no histórico sem avançar|F fim, T parcial, L cascata de descarte|
|Revisão 834–886, src/planChanges.ts:10–135|revalida estrutura, IDs, metas, stale e rascunho próprio, escreve blocos e consome referência juntos. Segunda aplicação não reaplica. Seleção local não constitui commit|T|

**Protocolo F.** Fixture de testes com A e B, três séries. Gatilho BEFORE com RAISE(ABORT,'bad') sucessivamente em UPDATE OF grams de session_set durante troca, INSERT de session_set após criar extra, UPDATE OF number ao remover primeira série, INSERT de rest após concluir e DELETE de rest ao finalizar parcialmente. Para cada rejeição, igualdade profunda de todas as linhas de session, session_exercise, session_set, rest e plan_baseline antes/depois, pragmas e nova leitura após retirar o gatilho. Cinco de cinco. Depois foi possível finalizar. A suíte cobre também rollback de atualização opcional. Não extrapolar para falha de COMMIT, de ROLLBACK ou do dispositivo.

## Recuperação e preservação

|Interrupção ou falha|O que volta e o que pode faltar|Avaliação|
|---|---|---|
|Início ou atualização do app|última captura confirmada, sem fabricar baseline para sessão anterior à v21|M e início concorrente, morte nativa pendente|
|Digitação de série|último par válido confirmado, texto incompleto, requisição pendente e foco podem sumir (A2436–2467)|frágil A04/B05|
|Conclusão e cronômetro|registro e origem juntos, endsAt absoluto ou pausedMs, pausa curta inferida, contagem recalculada por relógio (W355–357)|F e M, testar mudança de hora e suspensão|
|Circuito|intervalo de estações e séries por volta, fila por bloco, número e posição. Seleção visual pode mudar|T, testar entre estações|
|Drop e rest-pause|base, passos confirmados, stoppedAt e pausa persistem. Não se recupera a fração de movimento em curso|L/T parcial, testar cada etapa|
|Super slow|tempo da série salvo, fase do guia em memória|L, testar retomada e B02|
|Troca, inclusão, remoção, pulo e ordem|último commit ganha, displayOrder nulo ao fim por posição. Desfazer temporário, busca e ordem ainda não salvos se perdem|F/T, testar fechamento imediato|
|Nota e orientação|nota após salvar, orientação após salvar ficha ou rascunho confirmado. Texto aberto no painel pode se perder|T, A1544–1561,2625|
|Fim e atualização opcional|antes do fim volta ativa, depois fica histórico. Revisão é separada, disponível na tela de resumo, seleção e metas em edição não sobrevivem ao processo|F/T, testar intervalo entre commits|
|Erro de leitura ou gravação|rejeição não trava a cauda, tela pode insistir na tarefa e perder contexto|F, A02, sem falha física|
|BUSY, falta de espaço, erro de E/S ou morte no commit|sem classificação específica, resultado pode ser incerto para JS. Reler por identidade antes de reenviar|pendente nativo, não aprovado|
|Migração interrompida ou JSON inválido|passo anterior confirmado permanece, dado permanentemente inválido pode bloquear todas as tentativas|M, B01–B03|

**Histórico.** S492–526,1245–1433. Em uma fixture com objetivo criado, atribuído e série de 0 g concluída, loadHistoryEntry permaneceu profundamente igual após renomear objetivo, arquivar, duplicar e restaurar. Em outro ensaio listHistory ainda retornou uma sessão após excluir a ficha. A suíte cobre cópias, orientação, troca, ordem e revisão. Pela separação das tabelas, renomear ficha ou alterar exercícios, orientação, configuração de método ou metas atua na próxima captura. A orientação da cópia fica oculta durante substituição e volta pelo ID original. Classificação muscular atual pode reclassificar agregados históricos (JOIN em S1344). O texto histórico do objetivo não acompanha renomeações (A10).

- readPrevious separa a última tradicional da nota da última ocorrência com série completa, inclusive método e circuito, sem recuar até texto preenchido. Ordena por fim, ID, conclusão da base e ID da série. Em métodos com etapas, completedAt da base não é necessariamente o horário da última etapa. Lista individual de notas aceita texto de ocorrência sem série completa, diferente da referência.
- Histórico soma base e etapas executadas, separa registered e done. Gráficos, marcas e última tradicional excluem circuito, etapas, rest-pause e tempo. Recordes usam ID efetivo, carga preenchida, desempate por reps, primeira marca como referência. Avulsas concluídas entram. Regras paralelas merecem regressão conjunta (A09).
- S568–618 e W60–70 consultam esforço, objetivo da captura e ficha ativa. Arquivadas saem da rotação, sem apagar histórico. A associação retroativa na v14 é menos confiável (B04). Datas vêm do relógio local, fim protegido por max com início. Não há limite de época, ordem de conclusão garantida contra ajuste do relógio ou CHECK de coerência entre passos e interrupção.
- W115–191,270–302,318–348 valida faixas, exclusão mútua de métodos, reps positivas e inteiros seguros, kg com ponto ou vírgula até três casas. Conversão separa parte inteira e fração, branco vira NULL, zero vira 0. SQLite sozinho não garante esse contrato. FKs não asseguram cobertura de estações, continuidade de séries, pares de pausa, enumerações em JSON, texto ≤500, posições não negativas ou unicidade de displayOrder.

## Consultas e escala

Medições locais em ms, uma chamada de aquecimento seguida de uma cronometrada com performance.now por API e volume. Mesma conexão em memória, sem ANALYZE explícito. Primeira sessão da fixture finalizada parcialmente com três séries e uma concluída. Demais sessões inseridas em lote com uma ocorrência A, uma série concluída de 1.000 g × 10, startedAt=1 e endedAt igual ao ID, sem etapas, notas ou baselines adicionais. loadStatistics recebe [N−9,N+1), dez sessões sintéticas. Sem renderização, disco ou custo da ponte. São observações pontuais de escala, não orçamento de latência móvel nem medida de abertura fria.

|Treinos|loadWorkout quente|listHistory|loadStatistics curto|listExerciseHistory(1)|
|---:|---:|---:|---:|---:|
|100|0,31|1,14|1,27|0,32|
|1.000|0,94|10,13|9,30|2,18|
|5.000|3,95|51,45|42,85|12,00|

EXPLAIN QUERY PLAN nas consultas getAllAsync reais com os mesmos parâmetros a 5.000. Atividade faz SCAN s e workouts com B-trees temporárias para agrupamento e ordem. Relatórios fazem SCAN ss e d, temporários para GROUP BY, count(DISTINCT) e ordenações da janela. Grupos usam history_by_date por faixa. Histórico individual usa session_exercise_by_library e temporário para ordenar. Estatísticas também repetem os planos globais (B07). Não houve medição de inicialização fria. Abertura nova percorre até 21 commits, v8 itera por ocorrência e v9 por nome.

one_active_session parcial protege a invariante, session_sequence atende busca por objetivo/data, baseline_plan restringe invalidação a referências vivas. Os índices únicos compostos cobrem prefixos das FKs principais. Manter (sessionId,id) apesar da PK global para a FK de rest. session_exercise_by_id não mostrou uso nos planos amostrados, verificar consultas por sessão e ID antes de retirar. Não há evidência suficiente para adicionar índices gerais. Comparar (planId,endedAt DESC,id DESC) parcial para histórico finalizado por ficha em S1247 com distribuição real antes de pagar escrita extra.

S538–566 lê fichas em cinco lotes, inclusive arquivadas, com filtros repetidos em JS. S806–829 consulta biblioteca por ocorrência e grava por série/etapa, N+1 na escrita. S1411 usa duas subconsultas por ID distinto em uma ida. S920–933 relê sessão antes/depois de alterações, S1066 carrega marcas históricas na conclusão e S1153 renumera linha a linha. Medir em aparelho antes de agrupar escritas que hoje protegem a recuperação imediata.

## Achados e plano de correção

Estimativas qualitativas para implementação e regressão. Os vínculos Axx delimitam o que já foi discutido na primeira auditoria.

### B01 · P0 · Confirmado — Rascunho alheio bloqueia 12→13

S214–247,327–340. Origem M12 com modelo original e plan_draft('new:2','{'). json_extract no DELETE do objetivo lança malformed JSON. Duas aberturas seguidas ficaram na v12 com uma ficha. Toda a base fica inacessível pelo aplicativo, apesar do rollback. Novas versões que atravessarem essa etapa repetirão a falha.

Preservar objetivo e modelo em caso de dúvida, proteger a extração com CASE e json_valid, considerar também JSON válido de estrutura desconhecida. Não descartar o rascunho. Esforço médio, risco alto por alterar caminho legado. Independente de B02, coordenar com A02/A03. Testar origem 11 e 12, modelo editado, rascunho próprio, alheio, truncado, válido e sessão com descanso. Confirmar nova tentativa e bytes originais.

### B02 · P0 · Confirmado — Cadência de uma linha impede a abertura

S484–511,538–566,605–618,1314–1321, A166–175. Na fixture, arquivar via SQL e definir plan_exercise.tempo como '{' derrubou loadWorkout com SyntaxError. Mesmo resultado com session_set.tempo inválido na ativa. Pragmas íntegros. Uma ficha invisível pode impedir acesso inclusive a outro treino. Em sessão encerrada a leitura detalhada passa pelo mesmo parser, enquanto agregações SQL não precisam decodificar o JSON. A03 passa a ter impacto de abertura demonstrado.

Validar fases e tipos antes de usar, identificar a linha, isolar a leitura afetada e manter o original intacto. Bloquear regravação destrutiva de uma ficha parcialmente lida. Não converter silenciosamente método inválido em tradicional. Esforço médio, risco alto, integrar saída segura de A02. Testar arquivo, ativa, detalhe, JSON nulo textual, array, fase ausente, valores negativos e acesso às demais fichas após reinício.

### B03 · P1 · Confirmado — Importação pode ser ignorada definitivamente pelo fluxo automático

S68–76,447–482. Com AsyncStorage retornando '{', abertura terminou em 21 com sessão nula. A chave não é removida pelo módulo, mas só é consultada na versão zero. Cabeçalho inválido também retorna cedo. Campos inválidos podem virar branco ou reps da meta, linhas sem correspondência ficam de fora e duplicatas usam a primeira. Risco de usuário interpretar ausência como perda e criar dados sobre uma importação incompleta.

Distinguir ausência, entrada incompatível e importação concluída. Preservar bruto, sinalizar pendência local e permitir reconciliação idempotente sem substituir ativa existente. Esforço médio, risco alto, coordenar A03 e B02. Testar legado truncado, duplicado, parcial, vazio, com pausa e retomada após falha antes/depois do commit.

### B04 · P1 · Confirmado — Sequência retroativa atribuída ao objetivo errado

S249–259,570–576, W60–70. Em M12 criar objetivo 2 B e mover a ficha 1 para ele antes de migrar. Finalizar a sessão importada. Texto da sessão Hipertrofia, objectiveId=2, lastPlanId de B=1 e de Hipertrofia nulo. A v14 copia o vínculo atual, embora a execução tenha começado antes da mudança. A rotação de B passa a considerar treino de outro objetivo. A10 trata a identidade textual, aqui o efeito é na sequência persistida.

Na migração, representar vínculo incerto sem atribuição arbitrária. Para bases já migradas avaliar proveniência antes de qualquer ajuste, sem reescrever história por comparação de nomes. Esforço médio, risco alto, depende de regra de produto para casos ambíguos. Testar mudança, renomeação, exclusão, ficha desvinculada e duas fichas no destino com sequência ligada.

#### Acompanhamento da correção B04

A migração 13 → 14 cria `session.objectiveId` como coluna anulável e deixa as sessões existentes com `NULL`. Até a v13, inclusive na importação do protótipo, a sessão guardava o texto do objetivo e a ficha de origem. As migrações anteriores criavam IDs para os objetivos das fichas, sem registrar a identidade do objetivo na abertura da sessão. Coincidência de nomes, vínculo atual e datas são insuficientes para comprovar essa identidade.

A correção vale para upgrades da v13 e anteriores, incluindo sessões em andamento com descanso. A transação preserva o texto histórico, os dados de execução e a ativação da sequência para os objetivos existentes. Em instalações novas e ao iniciar um treino na v14 ou posterior, o ID gravado na abertura comprova o vínculo da sessão naquele momento. A consulta de sequência já exige esse ID e uma ficha ativa no mesmo objetivo, além de conclusão com esforço.

Bancos v14 ou posteriores podem misturar IDs atribuídos pela migração publicada com IDs capturados na abertura do treino. O esquema não registra a origem por linha. Uma divergência pode decorrer de renomeação legítima e uma coincidência pode ocultar reutilização de nome. Sem evidência determinística, os IDs existentes são preservados. Uma atribuição antiga incorreta ainda pode afetar a sugestão nesses bancos. O esquema permanece na v21. [Resultados e validação nativa pendente](06_COBERTURA_E_QUALIDADE_DOS_TESTES.md#correção-b04)

### B05 · P2 · Risco potencial — Edição antiga pode atingir o substituto

S1019–1034,1049–1082, A2436–2467. Capturar ID 1 de A, substituir por B e submeter saveSet com o ID antigo, 90 kg e 4 reps, complete=false. A leitura retornou 90000 g em B. Os IDs são preservados de propósito. A fila ordena submissões, mas a API não conhece o exercício esperado. Demonstração direta na API, sem reprodução do callback tardio na interface. Pode contaminar cargas e, se concluída, a evolução. Diferente da mera releitura de A04.

Validar ocorrência e biblioteca esperadas ou revisão da edição no commit e sinalizar obsolescência. Esforço médio, risco médio, alinhar A04. Testar digitação rápida, troca dupla inclusive retorno, callback atrasado, conclusão e reabertura sem conexão.

### B06 · P2 · Risco potencial — Identidade lógica e domínio numérico insuficientemente protegidos

S8–50,806–822,962–978,1009–1016, src/planChanges.ts:10–48. Em sessão sintética definir ambos IDs textuais como a e grams=1.5 em uma série. Os pragmas passaram e a API devolveu 1,5 grama. A PK usa posição, mas mapas e reordenação usam ID. Um rascunho reaproveitando o mesmo ID existente pode induzir ambiguidade. Não foi demonstrada geração espontânea no editor. Futuras importações podem invalidar revisão, ordem e métricas.

Validar IDs não vazios e únicos por pai, prefixo reservado, inteiros e relações entre campos antes de escrever e ao recuperar dados antigos. Inventariar conflitos antes de considerar UNIQUE por pai. Não regenerar IDs referenciados às cegas. Esforço grande, risco alto, depende do tratamento de leitura A03/B02. Testar duas ocorrências legítimas da mesma biblioteca, IDs repetidos, FK ausente, circuito sobreposto, ordens repetidas, timestamps incompatíveis e gramas fracionárias.

### B07 · P2 · Confirmado — Estatísticas curtas processam relatórios globais

S1245–1308,1337–1356. Confirma A07 com planos e medições acima. O filtro de relatórios ocorre em JS depois da agregação e ranqueamento de todo o histórico. A fila compartilhada pode atrasar gravações enquanto cresce o acervo. Não se mediu travamento móvel.

Separar totais do período de comparações que precisam do passado. Preservar recorde anterior e sessão de referência fora da janela. Esforço médio, risco médio, depende de testes de equivalência de A09. Comparar limites de dia, empates, sessões parciais, métodos, marcas anteriores e latência com 100/1.000/5.000 no aparelho.

### B08 · P3 · Oportunidade de melhoria — Referências antigas acumulam conteúdo integral

S437–442,293–318,841–885,1210–1229, src/PlanReview.tsx:24–43. Cada captura moderna guarda estrutura e IDs. Finalizar sem aplicar não consome snapshot, inclusive após stale=1. A invalidação preserva o texto. A tabela cresce com as sessões, sem quantificação de bytes nesta massa simplificada. Uma política precipitada pode retirar revisão ainda acessível.

Medir SUM(length(snapshot)) por estado e definir duração da revisão antes de considerar compactação. Manter sessões e referências úteis. Esforço pequeno para medir, risco baixo para diagnóstico e alto para eventual mudança de retenção. Depende de decisão sobre retorno ao resumo. Testar abandono, detalhes, conflito, reabertura e aplicação única.

## Limites, ordem e checklist de validação em aparelho

Não foram usados bancos pessoais, builds instalados, simuladores, dispositivos físicos, armazenamento cheio real ou duas conexões disputando arquivo. A suíte exercita SQL pelo adaptador e não cobre a ponte Expo, toques reais ou ciclo de vida (A08/A12). JSON inválido em loadPlanDraft ou assignPlan pode rejeitar o escopo ou a transação. Um objeto válido sem draft pode parecer ausente. readReview captura erro sintático e verifica arrays, mas elementos internos inválidos ainda podem falhar ao montar mapas. PlanReview trata rejeição local. Essas extensões de A03 são leitura estática. Não se aprovam casos apenas inferidos.

Executar em instalação descartável com dados sintéticos, sem conexão desde a primeira abertura. Em cada interrupção, forçar encerramento, reabrir ainda em modo avião, comparar IDs, valores, contagens, descanso e histórico com o último commit conhecido. Em falha preservar base e entrada original, sem reinicialização destrutiva.

1. [ ] **B01/B02 e A02** antes da próxima distribuição. Repetir os dois bloqueios, verificar acesso ao conteúdo íntegro e saída segura de erro permanente. Injetar falha de leitura após commit, repetir ação e exigir uma única gravação.
2. [ ] **B03/B04** em upgrades reais. Cobrir protótipo, 7→10, 12→14, 15→16 e 19→21 com e sem objetivo, ativa com descanso, arquivo, histórico, catálogo e rascunhos. Interromper durante DDL e conferir pragmas em cópia sintética. Validar recusa de versão futura.
3. [ ] **B05/B06** e CA-07 a CA-21. Trocas sucessivas, cargas em branco e zero, toques repetidos, remoção intermediária, desfazer, extras iguais, conclusão fora de ordem e reinício. Testar circuito entre voltas, drop entre etapas, pausa curta, guia de cadência, interrupção e reabertura.
4. [ ] **CA-22 a CA-36.** Pular sem execução, reordenar circuito, registrar e remover nota, trocar com confirmação, retornar ao original, conferir orientação por estação, histórico, última série e última nota.
5. [ ] **CA-37 a CA-42.** Encerrar antes e depois de finalizar e aplicar revisão. Voltar de detalhes, conferir metas, conflito por rascunho próprio, edição revertida e aplicação única. Renomear objetivo vazio e com fichas, testar homônimas em objetivos diferentes, restauração com sufixo e sequência após arquivo.
6. [ ] Simular BUSY com segunda conexão de teste, pouco espaço, erro de escrita e suspensão no commit. Verificar recuperação da fila, ausência de duplicação, prazos após alteração de relógio e nova tentativa após liberar recursos.
7. [ ] **B07/B08** medir abertura fria e quente, latência de salvar série, uso de disco e janela curta com fichas realistas em Android e iOS. Reavaliar índices só com planos e custos de escrita comparáveis.

Nenhuma correção foi aplicada. A prioridade imediata é recuperar o acesso aos dados locais preservando integralmente os registros afetados.

## Acompanhamento da correção B02 · P0

**Estado.** Correção implementada e verificada em SQLite em memória. Aceite em aparelho pendente. O diagnóstico acima descreve a versão auditada antes da mudança. Esquema mantido na versão 21.

### Causa e caminhos de dados

A abertura reunia todas as fichas, inclusive arquivadas, e a sessão ativa. readPlans e readSets usavam JSON.parse com asserção de tipo. Um erro de sintaxe rejeitava a operação inteira. JSON válido com estrutura incorreta chegava ao editor, à prévia, às regras de elegibilidade, à formatação do histórico e ao guia. O valor textual null podia perder a distinção em relação ao NULL do banco. O tratamento global de falhas deixava apenas a mesma tentativa disponível.

- A migração v6 cria as colunas. A v13 só verifica ausência no modelo antigo. A importação v1 lê séries antes dessas colunas. Nenhuma dessas etapas precisa decodificar cadência.
- writePlanBlocks grava as quatro fases numéricas do editor ou da revisão em plan_exercise.tempo. duplicatePlan copia o texto por SQL. capture transfere a cadência à última série e guarda a referência inicial. A leitura estrita da origem precede essas cópias. A sessão é relida antes do commit.
- readSession interpreta session_set.tempo na retomada, nos comandos, na revisão e no detalhe finalizado. Listas e totais do histórico usam SQL independente. Referências tradicionais, gráficos e recordes continuam exigindo ausência de método especial. O filtro IS NULL não promove JSON inválido a série tradicional.

### Validação e isolamento

- src/workout.ts compartilha o domínio do editor com isTempo. Objeto com descent e ascent inteiros de 1 a 999.999.999 segundos, bottomPause e topPause de 0 a 999.999.999. Rejeita arrays, tipos incorretos, fases ausentes, frações e não finitos. isTempoDraft aceita as quatro strings de edição, inclusive vazias. A confirmação exige valores válidos.
- src/storage.ts usa readTempo para distinguir NULL, objeto válido e CadenceError. Rejeita combinações com circuito, etapas, rest-pause e posição incompatível. Valida também cadência em rascunhos e na referência antes da comparação. A listagem separa avisos e fichas completas. A ordenação ignora as indisponíveis sem trocar sua posição. Ações específicas validam na fila transacional, inclusive edição, exclusão, restauração, duplicação e início. Revisão exige sessão íntegra, referência compatível e ficha sem conflito.
- App.tsx mostra em Minhas fichas o primeiro problema de cada ficha afetada, inclusive arquivada, com nome, ID e exercício. Uma ativa inválida tem aviso próprio com treino, exercício e série. Ela continua no SQLite, com descanso e exclusividade, sem retomada, descarte ou novo início. O detalhe inválido abre um alerta com Fechar, sem registrar nova tentativa global. src/PlanReview.tsx informa indisponibilidade na comparação. Alertas de cadência não interceptam falhas de SQLite.
- AGENTS.md registra as regras. Nenhuma leitura corrige ou substitui o texto original.

### Evidências e regressão

tests/skip.cjs usa apenas dados sintéticos em DatabaseSync(':memory:'). Antes da implementação, os cinco primeiros testes B02 falharam com SyntaxError. O texto de abertura de objeto isolado derrubou a carga de ficha ativa, arquivada e sessão ativa, além do detalhe finalizado. A string vazia interrompeu o lote de formatos. Os mesmos cinco passaram após a mudança. Três casos adicionais cobrem conflitos de métodos, rascunhos e revisão. A fixture antiga de super slow passou a usar o objeto do editor. O array de quatro números permanece como caso inválido.

Os testes comparam as linhas antes e depois das leituras e operações recusadas, inclusive o texto original, metas, execução, nota, orientação, descanso e referência conforme o cenário. Incluem várias fichas inválidas, acesso independente, nova instância do módulo na mesma conexão e bloqueio de um segundo treino.

| Comando | Resultado |
|---|---|
| npm run typecheck | Sem erros |
| node --test --test-name-pattern=B01 tests/skip.cjs | 9/9 |
| node --test --test-name-pattern=B02 tests/skip.cjs | 8/8 |
| node --test tests/skip.cjs | 45/45, incluindo os dois grupos, zero pulos |
| npx expo export --platform all --output-dir .expo-export | Saída 0, bundles Android e iOS |

### Riscos residuais e aceite pendente

A sessão comprometida impede novos treinos até a correção dos dados. Não há reparo automático ou ferramenta de recuperação nesta etapa. A02 continua aberto para outras falhas persistentes e repetição após commit. A03 continua aberto para validação geral de rascunhos, referências e legado fora da cadência. Os testes não montam a interface nem comprovam WAL, ponte nativa ou encerramento real.

Em instalações descartáveis Android e iOS, usar exclusivamente uma base sintética e conferir em modo avião os seguintes cenários.

1. Preparar fichas válidas e inválidas, ativas e arquivadas. Reiniciar, localizar os avisos, abrir prévias válidas e iniciar uma ficha íntegra. Conferir registro em um toque, guia e demais métodos.
2. Fechar durante descanso e retomar a sessão íntegra com outra ficha inválida. Repetir com descanso pausado. Conferir cargas, repetições, nota e orientação.
3. Em outra cópia, invalidar a cadência da ativa. Reabrir duas vezes, navegar entre fichas, biblioteca disponível, histórico e estatísticas. Confirmar que a ativa permanece única e que não há descarte ou início concorrente.
4. Abrir detalhe finalizado inválido, fechar o alerta e abrir outro válido. Conferir Voltar no Android, VoiceOver e TalkBack. Verificar edição, duplicação e revisão de fichas íntegras e bloqueio das afetadas. Comparar IDs, texto bruto e linhas preservadas com a cópia anterior.
