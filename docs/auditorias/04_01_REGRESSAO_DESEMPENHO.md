# Anilhô — 04.01 · Regressão integrada de desempenho

28/12/2026 · candidato `41b1c4f` · referência anterior `80a4bf4` · esquema SQLite 21

## Resumo executivo

**Aprovado com ressalvas.** O parecer cobre a regressão automatizada da camada local e o empacotamento. O aceite offline em build instalado e o perfil de recursos em Android e iOS permanecem pendentes.

A revisão confrontou os contratos do [AGENTS.md](../../AGENTS.md) e da [especificação](../../ANILHO_ESPECIFICACAO.md) com a [arquitetura](01_ARQUITETURA_E_QUALIDADE.md), o [banco](02_BANCO_DE_DADOS.md), a [regressão de estabilização](02_01_REGRESSAO_ESTABILIZACAO.md), as [regras de negócio](03_REGRAS_DE_NEGOCIO.md) e os quatro acompanhamentos da [auditoria 04](04_DESEMPENHO_E_RECURSOS.md). As propostas antigas de divisões e rotação foram interpretadas à luz do comportamento atual descrito em AGENTS.md.

## Ambiente e verificações automatizadas

- Windows NT 10.0.26300, Intel Core i7-13620H, Node.js 22.21.0, SQLite 3.50.4 via `node:sqlite`, Expo SDK 58. Dependências já presentes no workspace.
- O adaptador usa o SQL e o TypeScript do app com bancos de teste isolados. Os casos em arquivo reabrem a conexão e conferem `user_version`, `integrity_check` e `foreign_key_check`. As falhas de commit, de confirmação e de migração são injetadas no adaptador.
- O relógio controlado testa prazos e suspensão de ticks. A inspeção de `SectionList`, `FlatList` e da janela de reordenação verifica a estrutura. O runner deixa pendentes o driver Expo, o ciclo de vida nativo, a renderização, o toque e o leitor de tela.

| Comando | Resultado |
| --- | --- |
| `npm run typecheck` | Código 0 |
| `node --test tests/skip.cjs tests/regression.cjs` | 102 aprovados na rodada original. Após incluir dois casos, 104 aprovados em 21,10 s, com zero falhas, omissões ou cancelamentos |
| `npx expo export --platform all --output-dir .expo-export` | Código 0 com `EXPO_OFFLINE=1`. Gerou bundles Hermes iOS e Android de 2,4 MB cada, metadados, logo e sete fontes locais |

Os novos casos em [regression.cjs](../../tests/regression.cjs) atravessam a fronteira real de 30 cartões, com duas páginas cheias e uma final curta. Incluem empates, arquivamento, filtro sobreposto e cancelamento seguido de nova consulta. O caso de rascunho combina coalescência, perda de confirmação, rollback e reabertura em arquivo, com comparação do texto multilinha e espaços originais.

## Matriz de regressão

**Executado** indica evidência de teste ou benchmark no adaptador. A última coluna identifica a parte que depende de integração nativa.

| Otimização e interação | Evidência executada ou inspecionada | Pendente em aparelho |
| --- | --- | --- |
| D01 · Histórico, filtros e períodos · A07/B07, C02/C04 | D01 e D01/D10 com páginas, empates por ID, filtro sobreposto, fim exclusivo do período, arquivadas, detalhe e paridade com o relatório completo. C02 cobre filtros, dia vazio versus pulado e série interrompida. | Alternar ficha, objetivo, mês/dia e período rapidamente antes de rolar e voltar do detalhe |
| D02 · Referências no início, retomada e substituição · A02, C01 | D02 cobre substituto fora das 32 sessões recentes e perda de confirmação. C01 cobre última ocorrência, nota ausente, empate, interrupção, drop set e rest-pause. X, F e testes de orientação conferem isolamento de ocorrência e ID efetivo. | Conferir preenchimento, nota recolhida, cancelamento da escolha e digitação durante o retorno |
| D03 · Recordes na conclusão · C04 | D03, C04, F e S conferem marca finalizada, empate, melhor marca já realizada na sessão, regressão de relógio e conclusão fora de ordem. F e V cobrem avulsas, vazio versus zero e métricas do exercício efetivo. | Comparar aviso imediato, gráfico e detalhe após reabrir |
| D04 · Resumo e finalização · A02, C02–C05 | D04, F, C03–C05 e A02 cobrem comparação da ficha, recorde entre fichas, finalização parcial e completa, descarte vazio, pulados sem esforço, sequência e confirmação perdida. F confere a ficha sugerida pelo modelo. | Conferir confirmação, retomada removida e sugestão automática após arquivar/restaurar |
| D05 · Abertura e biblioteca adiada · B01/B02, A03 | D05 recupera sessão em descanso, atividade adiada e arquivada com cadência inválida. M12/M15, B01/B02 e A03 cobrem migração, isolamento de rascunhos, bloqueio de sessão incompatível e importação. Testes de orientação e A02 exercitam criar, editar, duplicar, arquivar e restaurar. | Primeira abertura offline, Voltar Android, objetivos vazios e homônimos entre objetivos, restauração com conflito |
| D06 · Hidratação, renumeração e revisão em lote · A02/B02, CA-21/42 | N injeta falha na renumeração e testa desfazer e recibo. X, S, T e `skip.cjs` cobrem incluir e remover exercícios/séries, pular, ordenar, manter IDs e executar os métodos, circuitos e cadência. Benchmark extenso usa 2.200 séries. | Rolagem, duplo toque rápido, seleção e prazo após reabrir |
| D07 · Listas e gráfico · D01/D02, C01/C04 | F testa pontos de carga, volume e repetições e os dados históricos. Inspeção confirma lista individual em SectionList e gráfico em FlatList. A consulta ainda traz todos os registros do período. | Fluidez, janela montada, memória, seleção de ponto, notas e acessibilidade |
| D08 · Descanso e segundo plano · D05, C06 | D08/C06 medem alterações visuais, suspensão, retorno antes/depois do prazo, zero, pausa e transição do treino. D05 e M12/M15 cobrem recuperação do descanso salvo. | Bloquear tela, suspender e matar processo com descanso normal, pausa curta e guia de cadência |
| D09 · Rascunhos · A02/A03, B01 | D09 e D09/A02 verificam versão final, espera antes de sair, confirmação perdida e rollback. A03 protege conteúdo incompatível, campos em edição e escopo. | Teclado, perda da versão ainda em memória em encerramento forçado e confirmação de saída |
| D10 · Cancelamento e descarte de estado · A02, D01/D09 | D10 verifica cancelamento antes de abrir o SQLite. D01/D10 testa consulta substituta na fila. A02 verifica resposta obsoleta, escrita sem repetição, recuperação do recibo e comando de início preservado ao cancelar a leitura posterior. | Navegar rapidamente entre telas e detalhes, validar filtros/seleção no retorno e medir objetos retidos |
| D11 · Retenção de referência · A03, B08, CA-37–43 | D11 comprova remoção da referência sem mudanças e retenção da inválida e da conflitante. F, R e A03 cobrem revisão explícita, conflito, rascunho vinculado, falha de aplicação e independência do histórico. | Sair da revisão, voltar do detalhe, selecionar mudanças, aplicar offline e confirmar uma única atualização |
| D12 · Busca e janela da reordenação · D06/D09 | D12 verifica busca sem acentos, prioridade de grupo e limites da janela. T e os testes de ordem verificam circuito indivisível, ocorrência estável e fila persistida. Benchmark calcula candidatos a montar. | Arrastar para fora da janela, setas, rolagem automática, foco de edição, TalkBack e VoiceOver |

## Benchmarks

O mesmo [script 04](benchmarks/04.cjs) executou contra o código e adaptador de `80a4bf4` e de `41b1c4f`. A referência foi extraída do Git para uma pasta temporária, com resolução do TypeScript a partir das dependências existentes. Cinco pares em processos novos, alternando a ordem antes/depois e depois/antes. Cada invocação fez um aquecimento e sete amostras por operação, salvo primeira abertura, com uma amostra por processo. Os fixtures recriam 0, 100, 500, 1.000 e 5.000 sessões, com 20 séries por sessão, e uma ficha separada de 2.200 séries sem histórico. Cada rodada usa seus próprios arquivos sintéticos com WAL e consultas em conexão aquecida.

Antes, o Histórico abria calculando todos os cartões. Depois, o mesmo ponto do fluxo entrega o índice e os 30 primeiros cartões. O detalhe com resumo e as páginas seguintes são custos adiados. A aplicação de revisão usa rollback para restaurar o fixture e exclui o COMMIT efetivo da amostra. Chamadas e linhas são contagens no adaptador. Uma consulta que retorna poucas linhas pode examinar muitas no SQLite.

Os tempos de Node abrangem SQL, adaptação e projeção JS. A rodada inicial coincidiu com outras validações, por isso aparece separadamente na análise do Histórico. As rodadas seguintes do benchmark geral foram seriais, com carga do sistema operacional sem controle experimental.

### Comparativo geral

Mediana das medianas das rodadas 2–5 em ms. Cada célula compara antes → depois.

| Sessões / séries | Histórico | Estatísticas de sete dias |
| --- | ---: | ---: |
| 0 / 0 | 0,90 → 0,10 | 1,11 → 3,04 |
| 100 / 2.000 | 16,70 → 10,90 | 16,74 → 6,13 |
| 500 / 10.000 | 72,81 → 20,92 | 75,84 → 16,56 |
| 1.000 / 20.000 | 147,73 → 34,03 | 156,29 → 29,00 |
| 5.000 / 100.000 | 872,90 → 217,24 | 890,62 → 200,80 |

| Operação | Mediana em ms | Chamadas | Linhas |
| --- | ---: | ---: | ---: |
| Primeira abertura de banco vazio | 62,94 → 66,22 | 14 → 14 | 1 → 1 |
| Abertura quente, 5.000 sessões | 74,79 → 13,08 | 9 → 9 | 29 → 29 |
| Histórico, 5.000 sessões | 872,90 → 217,24 | 2 → 3 | 30.000 → 5.030 |
| Estatísticas de sete dias, 5.000 sessões | 890,62 → 200,80 | 4 → 4 | 30.006 → 13 |
| Consulta individual, 5.000 sessões | 144,38 → 138,49 | 2 → 2 | 20.500 → 20.500 |
| Detalhe, 5.000 sessões | 0,72 → 0,64 | 7 → 6 | 27 → 27 |
| Detalhe com resumo sob demanda, 5.000 sessões | — → 2,26 | — → 8 | — → 39 |
| Retomada com referências, 5.000 sessões | 570,10 → 23,82 | 15 → 14 | 60 → 60 |
| Troca e referências, 5.000 sessões | 405,98 → 2,18 | 17 → 15 | 57 → 54 |
| Concluir série com carga, 5.000 sessões | 74,96 → 27,06 | 16 → 14 | 20.054 → 53 |
| Finalizar parcialmente, 5.000 sessões | 475,94 → 31,55 | 13 → 13 | 20.031 → 37 |
| Iniciar ficha extensa | 63,59 → 49,42 | 24 → 23 | 5.482 → 5.482 |
| Remover série intermediária da ficha extensa | 52,38 → 44,18 | 63 → 14 | 4.471 → 4.471 |
| Concluir série da ficha extensa | 51,65 → 57,27 | 16 → 14 | 4.472 → 4.471 |
| Reordenar ficha extensa no armazenamento | 42,44 → 54,79 | 14 → 12 | 4.470 → 4.470 |
| Finalizar parcialmente a ficha extensa | 28,06 → 29,12 | 13 → 13 | 2.239 → 2.240 |
| Aplicar revisão extensa, sem COMMIT efetivo | 174,92 → 101,43 | 1.102 → 68 | 4.364 → 4.332 |

Na ficha extensa, as medianas por processo de reordenação das rodadas 2–5 variaram de 40,15 a 54,11 ms antes e de 36,00 a 63,46 ms depois. A comparação de latência é inconclusiva nesse cenário. O ganho medido em chamadas SQL trata D06. A janela visual de D12 atua em outra camada. Na base vazia, a diferença das estatísticas curtas foi de cerca de 2 ms, como já observado no acompanhamento de D01. A continuidade da leitura integral do histórico individual explica as 20.500 linhas em ambas as versões.

### Investigação da abertura do Histórico

Cada célula mostra mediana e mínimo–máximo das sete amostras em ms. A ordem da tabela é a dos pares.

| Rodada | Antes, histórico completo | Depois, índice e página inicial |
| --- | ---: | ---: |
| 1 | 4.060,61 [3.515,23–4.503,99] | 301,84 [268,68–422,68] |
| 2 | 845,00 [819,59–964,88] | 69,06 [68,45–72,24] |
| 3 | 900,88 [855,91–985,60] | 230,50 [213,75–257,23] |
| 4 | 900,80 [873,84–932,68] | 203,98 [117,69–214,27] |
| 5 | 276,00 [259,02–278,90] | 242,42 [221,72–265,02] |

A rodada 2 do candidato recuperou a faixa de 70,71–74,77 ms vista no acompanhamento anterior. As rodadas 3–5 alcançaram a faixa das medições posteriores a D09–D12, de 222,55 e 270,47 ms, ou ficaram próximas dela. A mesma árvore candidata oscilou de 69,06 a 242,42 ms entre rodadas seriais, sempre com três consultas e 5.030 linhas. A versão de referência também variou, inclusive nas rodadas sem sobreposição planejada. O benefício relativo da abertura paginada aparece nos cinco pares. A variação do próprio candidato impede atribuir a alta à última rodada de correções. O Git contém os extremos `80a4bf4` e `41b1c4f`, sem um commit reproduzível entre D01/D07 e D09–D12 para comparação causal direta.

### Ensaios específicos de D09 a D12

Cinco repetições do [script 09-12](benchmarks/09-12.cjs), com um aquecimento e sete amostras nos ensaios de latência. D09 e D12 comparam duas estratégias na mesma execução. D11 compara os dados de 100 finalizações sem mudanças na ficha após checkpoint. Para medir a referência de D11 na mesma máquina, uma cópia do script carregou `tests/sqlite.cjs` de `80a4bf4` e os auxiliares do candidato, com o restante da massa e do procedimento iguais.

| Cenário | Antes | Depois |
| --- | ---: | ---: |
| D09 · Rajada de 40 versões | 40 gravações, 49,97 ms [44,31–51,59] | 2 gravações, 2,35 ms [1,79–2,76] |
| D11 · Referências e tamanho ocupado pelo JSON | 100 referências, 1.584.194 bytes | 0 referências, 0 bytes |
| D11 · Arquivo SQLite | 3.112.960 bytes | 1.482.752–1.490.944 bytes |
| D12 · Seis buscas sobre 5.000 itens | 359,40 ms [345,20–367,64] | 60,84 ms [57,94–67,77] |
| D12 · Candidatos à montagem na janela de 640 px | 5.000 | 11, ou 12 com a linha arrastada fora da janela |

Os intervalos de D09 e da busca são extremos das medianas por processo. As versões finais do rascunho e as contagens das seis buscas coincidiram nas duas estratégias. Nos cinco bancos do candidato, os 100 treinos continuaram no histórico. O comparativo de janela calcula linhas a partir do código, sem medir views montadas. O ensaio geral manteve propostas de revisão no cenário ativo. O descarte seletivo foi avaliado nesta massa separada, além dos testes de retenção e recuperação.

## Problemas identificados e riscos residuais

### RD01 · P2 · O custo da página cresce quando IDs ficam dispersos na ordem cronológica

Reproduzido no SQLite de desktop com 5.000 sessões. Em uma variação temporária do benchmark 04, a massa inicial foi a mesma, com uma única escala de 5.000. Foram medidos separadamente `listHistoryIndex` e `loadHistoryPage` com os 30 primeiros IDs. Para intercalar, trocar `startedAt` e `endedAt` entre as sessões 10001 e 14975 e alinhar `completedAt` das respectivas séries aos novos horários de fim. Fazer checkpoint fora da janela medida. A página passa de IDs entre 14971 e 15000 para IDs entre 10001 e 15000. Repetir a troca restaura a distribuição original. Cada fase tem sete amostras após aquecimento, na mesma conexão, com três processos independentes.

O plano do `--explain` mostra uso de `history_by_date` no índice, consultas pela chave da sessão nos agregados e, para os recordes, `session_exercise_by_library` e ordenações temporárias. Em `readScopedRecords`, os extremos dos IDs por exercício expandem o intervalo considerado pela janela. O histórico anterior ao intervalo também é consultado para semear a melhor marca. A dispersão amplia o trabalho para preservar C04 quando o relógio recua. Em todas as fases, o índice fez uma consulta com 5.000 linhas e a página fez duas com 30 linhas. [storage.ts](../../src/storage.ts#L1595)

Medianas em ms. As três fases estão na sequência em que foram executadas em cada processo.

| Processo | Índice inicial → intercalado → restaurado | Página inicial → intercalada → restaurada |
| --- | ---: | ---: |
| 1 | 45,31 → 46,49 → 40,01 | 228,93 → 621,65 → 206,33 |
| 2 | 37,77 → 39,82 → 47,76 | 235,03 → 655,48 → 192,37 |
| 3 | 37,49 → 40,37 → 40,00 | 217,52 → 610,33 → 207,45 |

As 21 amostras de página intercalada ficaram entre 563,34 e 832,75 ms. As 42 amostras das fases contíguas ficaram entre 166,78 e 253,95 ms. O índice oscilou entre 30,37 e 60,39 ms nas três fases.

Esse cenário demonstra um custo residual de escala com dados fora de ordem, aplicável também a recortes de estatísticas que cruzam IDs muito distantes. Ele é distinto da oscilação entre rodadas com IDs contíguos. A suíte verificou a ordem dos cartões e a paridade dos recordes com IDs intercalados. O impacto em latência percebida e em outras operações que aguardam a fila SQLite segue pendente em aparelho.

#### Acompanhamento RD01

`listHistoryIndex` percorre `history_by_date` e consulta as séries por sessão para distinguir execução de sessão pulada. `loadHistoryPage` entrega os IDs a `readListReports`, que lê as métricas desse conjunto e, após verificar o cancelamento, consulta os recordes. Os cartões usam `endedAt DESC, id DESC`. Para recordes, C04 usa a ordem de execução por ID. Um ID anterior pode pertencer a outra página, a uma data posterior ou a um período excluído. A primeira marca estabelece a referência. A partir dela, ganhar exige mais carga ou, com carga igual, mais repetições.

A consulta original agrupava os alvos por exercício efetivo e buscava a melhor marca antes do menor ID. Entre os extremos, ordenava as séries de todas as sessões para obter a melhor por sessão e exercício. Duas janelas mantinham os máximos anteriores por exercício e por exercício e carga. Só então um join descartava os resultados fora da página. O plano do SQLite usa a chave da sessão para os alvos, `session_exercise_by_library` e a chave de série por sessão e posição para os antecedentes, além de árvores temporárias para ordenar as janelas. Um único ID antigo deslocava a fronteira entre a busca do antecedente e o ranqueamento, levando dezenas de milhares de séries às ordenações.

| Alternativa | Avaliação |
| --- | --- |
| Restringir tudo aos IDs solicitados | Reduz a leitura e preserva a transferência, mas produz recordes falsos quando uma sessão omitida tem marca igual ou superior. |
| Testar existência e dominância para cada alvo, como no detalhe | Reutiliza a semântica D03/D04 e mantém uma chamada SQL, com possibilidade de encerrar a busca cedo. Para candidatos que melhoram continuamente, repete a busca no mesmo prefixo sem índice por marca. |
| Agregar um intervalo por exercício ou por faixa contígua de IDs | Uma única melhor marca para a faixa perde a precedência de cada alvo. Faixas contíguas ajudam na massa com um único ID fora de ordem, mas muitos IDs dispersos recriam a necessidade de tratar lacunas. |
| CTEs com lacunas disjuntas por exercício | Ranqueiam somente os alvos. Cada lacuna contribui com até uma marca em SQL, sem repetir a leitura de um prefixo. Mantêm duas chamadas por página e memória de ordenação das janelas proporcional ao recorte. |

Uma rodada exploratória com as duas condições correlacionadas, `EXISTS` e `NOT EXISTS`, passou nas comparações de cartões do benchmark. Com duas chamadas e o mesmo número de linhas retornadas, as medianas foram 972,98 ms na fase contígua, 946,89 ms na intercalada e 938,69 ms na restaurada. O custo da varredura repetida aparece mesmo com entrada pequena no ranqueamento. A alternativa por lacunas mantém a busca em uma única consulta SQL e limita a sobreposição de leituras sem guardar estado adicional.

A solução calcula a melhor série de cada alvo tradicional com o desempate original por ID da série. Usa `LAG` para localizar o alvo anterior do mesmo exercício e busca a melhor marca em cada lacuna pelo índice de biblioteca e ID da sessão. A primeira lacuna inclui todo o prefixo anterior. Lacunas vazias não contribuem. A melhor marca de uma lacuna precede o próximo alvo e domina as demais marcas daquela lacuna para todos os alvos seguintes. As janelas recebem apenas as marcas dos alvos e essas referências. O plano mantém buscas indexadas e ordenações temporárias. O `ORDER BY … LIMIT 1` nas lacunas ainda precisa examinar as séries candidatas, pois o índice atual não ordena por marca. A consulta também atende a Evolução por período, usando recursos SQL já presentes no app. O índice cronológico, os contratos de leitura e o esquema v21 foram preservados. Para reproduzir o plano e as contagens, execute `npm run benchmark:history -- --explain`.

O teste F07 existente agora mede a cardinalidade das CTEs executadas e cobre a página contígua e a lista vazia. A nova regressão usa respostas esperadas independentes para zero, carga nula, empate, repetições, sessões fora da página, exercício efetivo repetido e exclusão dos métodos especiais. A paridade de todos os cartões, incluindo a última página incompleta, usa `listHistory` como referência. O benchmark mantém a massa e as asserções históricas e acrescenta a contagem das entradas reais das janelas. [Consulta](../../src/storage.ts) · [Testes](../../tests/regression.cjs) · [Instrumentação](../../tests/history-fixture.cjs) · [Benchmark](benchmarks/history.cjs)

Uma comparação entre a versão original e a candidata na massa de 5.000 sessões produziu o mesmo resumo SHA-256 dos resultados serializados em cada distribuição. A comparação incluiu 167 páginas e um resultado de estatísticas por distribuição. A guarda estrutural executada com o código original falhou como esperado, com 1.820 séries entrando no ranqueamento da primeira página intercalada da fixture de CI para 580 séries elegíveis nos IDs pedidos.

**Linha de base.** Antes da edição, `npm run test:performance` aprovou os cinco casos existentes. A primeira execução de `npm run benchmark:history` mediu 60,26 ms na página contígua, 189,18 ms na intercalada e 62,08 ms na restaurada. Processos posteriores oscilaram também nas operações sem alterações. A comparação pareada recarregou `src/storage.ts` de `55a9dba` no mesmo adaptador e executou os mesmos ensaios em série, alternando a ordem entre original e candidato. Cada processo usou um banco isolado, conexão quente, uma amostra de aquecimento e sete medidas por operação. O ambiente foi Windows x64 10.0.26300, Intel Core i7-13620H, Node 22.21.0 e SQLite 3.50.4. O RD01 usa 5.000 sessões, 100.000 séries e páginas de 30. A distribuição contígua cobre IDs 14971–15000 na primeira página. A troca de horários entre 10001 e 14975 estende o recorte a 10001–15000. A segunda troca restaura os dados.

As medianas abaixo são as medianas das três rodadas, em ms. Os intervalos mostram o mínimo e o máximo entre as 21 amostras por cenário e variante. Chamadas e linhas da fronteira SQLite são iguais nas duas versões. Na coluna de trabalho interno, cada par indica séries no ranqueamento e marcas que entram nos máximos acumulados. O benchmark 04 mede a abertura como índice mais primeira página e usa outra distribuição de marcas.

| Operação | Cenário | Antes | Depois | Diferença | Intervalo antes → depois | Chamadas / linhas | Séries / marcas antes → depois |
| --- | --- | ---: | ---: | ---: | --- | ---: | ---: |
| listHistoryIndex | contíguo | 38,38 | 38,07 | -0,81% | 16,19–50,03 → 28,19–47,48 | 1 / 5000 | — |
| loadHistoryPage | contíguo | 208,11 | 205,74 | -1,14% | 186,42–268,82 → 179,20–245,41 | 2 / 58 | 560 / 145 → 560 / 145 |
| loadHistoryDetail | contíguo | 37,46 | 36,94 | -1,39% | 32,66–49,09 → 30,45–43,75 | 8 / 39 | — |
| listHistoryIndex | intercalado | 38,39 | 40,33 | +5,05% | 33,76–50,39 → 36,85–53,10 | 1 / 5000 | — |
| loadHistoryPage | intercalado | 617,29 | 209,02 | -66,14% | 532,69–694,04 → 169,06–322,67 | 2 / 57 | 94.120 / 23.530 → 560 / 150 |
| loadHistoryDetail | intercalado | 38,22 | 38,66 | +1,15% | 31,86–54,86 → 30,30–54,17 | 8 / 39 | — |
| listHistoryIndex | restaurado | 44,16 | 46,63 | +5,59% | 36,20–56,10 → 36,96–57,39 | 1 / 5000 | — |
| loadHistoryPage | restaurado | 217,14 | 212,84 | -1,98% | 196,13–244,29 → 183,65–249,30 | 2 / 58 | 560 / 145 → 560 / 145 |
| loadHistoryDetail | restaurado | 38,65 | 39,75 | +2,85% | 30,69–55,19 → 28,63–61,18 | 8 / 39 | — |
| histórico | 0 | 0,13 | 0,16 | +23,08% | 0,09–0,20 → 0,06–0,34 | 1 / 0 | — |
| estatísticas 7 dias | 0 | 2,24 | 2,23 | -0,45% | 1,26–4,42 → 1,49–4,20 | 4 / 0 | — |
| histórico | 100 | 10,89 | 12,82 | +17,72% | 5,07–28,88 → 3,75–27,57 | 3 / 280 | — |
| estatísticas 7 dias | 100 | 6,91 | 7,25 | +4,92% | 5,51–10,31 → 2,35–10,49 | 4 / 48 | — |
| histórico | 500 | 22,66 | 22,46 | -0,88% | 8,41–43,23 → 8,44–38,55 | 3 / 680 | — |
| estatísticas 7 dias | 500 | 18,21 | 17,23 | -5,38% | 11,85–20,99 → 7,44–36,16 | 4 / 48 | — |
| histórico | 1000 | 33,76 | 32,45 | -3,88% | 13,31–42,24 → 29,25–43,71 | 3 / 1175 | — |
| estatísticas 7 dias | 1000 | 28,45 | 28,14 | -1,09% | 9,82–45,40 → 24,10–45,21 | 4 / 43 | — |
| histórico | 5000 | 226,03 | 241,03 | +6,64% | 69,21–323,27 → 100,43–293,53 | 3 / 5030 | — |
| estatísticas 7 dias | 5000 | 201,03 | 215,01 | +6,95% | 63,71–244,35 → 134,40–242,79 | 4 / 13 | — |

Na página intercalada, as medianas por rodada foram 620,73 / 604,25 / 617,29 ms antes e 207,04 / 209,02 / 225,27 ms depois. Houve ganho nas três rodadas. A entrada do ranqueamento caiu 99,4% e a dos máximos acumulados, 99,4%. Nas páginas contígua e restaurada, as cardinalidades foram iguais e a mediana das rodadas variou menos de 2%. A abertura na escala 100 subiu 1,93 ms na mediana e variou em direções diferentes entre rodadas. Na escala 5.000, a abertura e as estatísticas de sete dias ficaram cerca de 7% acima na comparação bruta, com ampla oscilação de tempo entre processos.

Para investigar essa variação, um ensaio suplementar alternou as duas implementações a cada amostra no mesmo processo e na mesma base sintética em memória. Foram 12 pares após aquecimento, com igualdade do resultado completo conferida em cada par. No período do ensaio, o recorte abrange aproximadamente sete dias da massa RD01.

| Operação contígua | Sessões | Mediana antes → depois (ms) | Intervalo antes → depois (ms) |
| --- | ---: | ---: | ---: |
| Abertura do Histórico | 100 | 10,39 → 10,41 | 9,20–14,96 → 8,84–12,71 |
| Estatísticas | 100 | 7,63 → 7,08 | 6,00–8,81 → 6,14–8,61 |
| Abertura do Histórico | 5.000 | 166,06 → 163,13 | 141,95–177,82 → 124,89–184,41 |
| Estatísticas | 5.000 | 138,70 → 137,14 | 115,12–171,52 → 123,04–151,24 |

As altas do benchmark 04 não se repetiram nesse ensaio intercalado entre implementações. O contraste é compatível com variação entre processos, e o ensaio suplementar usa uma distribuição de marcas distinta. `npm run benchmark` também concluiu os três ensaios do projeto com o candidato. A página intercalada ficou em 207,43 ms nessa execução.

**Parecer.** Encerrar o defeito estrutural RD01 no SQLite de desktop. As janelas passaram a crescer com os alvos, e a busca por antecedentes continua dependente da quantidade de séries relevantes e da distribuição dos exercícios. O índice cronológico ainda percorre o histórico para alimentar filtros e calendário. O aceite de latência, espera na fila e cancelamento sob navegação rápida permanece pendente em aparelho. As medições registradas são de SQLite no Node.

**Roteiro em aparelho.** Instalar os builds anterior e posterior em um Android e um iPhone. Usar uma base sintética isolada de 5.000 sessões, com horários contíguos por ID, intercalados e restaurados. Em modo avião, medir abertura, rolagem entre páginas, carregamento do detalhe e Evolução de sete dias. Alternar ficha, objetivo e datas durante a leitura e voltar do detalhe. Conferir cartões, calendário, marcas fora do período e a última página. Encerrar o processo, reabrir o app e repetir. Registrar modelo, versão do sistema, amostras por cenário, dispersão e espera de outras leituras na fila.

### Riscos residuais

- O cancelamento tem pontos de verificação antes da fila e entre etapas. SQL já iniciado pode consumir a fila até o retorno. A duração nativa e a liberação de dados após sair do fluxo dependem de perfil em aparelho.
- O encerramento forçado pode chegar antes da gravação da versão mais recente, que espera em memória. A reabertura de conexão após falha simulada cobre o último texto confirmado. O contrato de atomicidade após interrupção do processo real continua pendente.
- O índice geral cresce com o número de sessões. O histórico individual mantém a massa filtrada em memória para gerar a série temporal. A virtualização limita a montagem de itens, enquanto o custo de dados, o foco do teclado e a leitura acessível ainda dependem do perfil nativo.
- B04 e B05, sobre sequência retroativa e edição atrasada, e B06, sobre proteção relacional e numérica, seguem com o escopo registrado nas auditorias anteriores. D11 reduz o acúmulo de novas referências elimináveis e preserva as anteriores e as que ainda podem ser consultadas. A rodada inclui regressões dos controles existentes, sem reclassificar aqueles achados.

## Checklist em aparelhos físicos

Todos os itens estão **pendentes em Android e iOS**. Usar build instalado sem Metro, massa sintética em instalação de teste e, para comparar desempenho, builds da referência e do candidato com a mesma configuração. Registrar modelo, SO, build, tamanho da massa, estado de energia e resultados por plataforma.

| Android | iOS | Procedimento e critério de aceite |
| --- | --- | --- |
| ☐ | ☐ | **Modo avião.** Desligar Wi-Fi e rede móvel antes da primeira abertura. Conferir fontes, catálogo e primeira interação. Criar objetivo vazio, renomeá-lo com fichas, criar homônimas em objetivos distintos, editar, duplicar, arquivar e restaurar com colisão. Iniciar, finalizar, consultar e reabrir offline. Repetir em upgrade sintético com ficha sem objetivo, notas, rascunho e descanso ativo. |
| ☐ | ☐ | **Fechamento durante escrita.** Em build de teste, interromper antes e depois de commit de rascunho, conclusão, reordenação e finalização. Reabrir offline. Cada transação deixa o estado anterior ou o novo integral. Conferir texto confirmado, série única, recibo sem repetição na recuperação da mesma execução e preservação do histórico. Testar cancelamento de leitura e Voltar físico no Android. |
| ☐ | ☐ | **Tela bloqueada e retomada.** Voltar antes e após prazo normal e curto, repetir com pausa manual, alterar ±15 s, pular e reabrir a série de origem. Conferir zero, próximo bloco, anúncio/vibração e tempo pausado. Repetir com encerramento e guia super slow. |
| ☐ | ☐ | **Treino extenso.** Usar 32 ocorrências/2.200 séries e uma ficha mista com métodos, repetidos, pulados e extras. Executar com carga vazia e zero, troca sucessiva com nota/orientação, adição e remoção com desfazer, circuito parcial, reordenação, finalização parcial e completa. Comparar histórico, evolução, próxima ficha e sessão reiniciada. |
| ☐ | ☐ | **Digitação rápida e revisão.** Digitar kg com vírgula e orientação multilinha até 500 caracteres. Reordenar e usar voltar/salvar/descartar enquanto o rascunho grava. Conferir foco e última versão após retomar. No resumo, editar metas e seleção, ir aos detalhes e voltar, testar conflito e aplicação explícita. |
| ☐ | ☐ | **Histórico volumoso e rolagem.** Usar 5.000 sessões/100.000 séries, IDs intercalados por horário, empates e arquivadas. Rolar várias páginas, trocar filtros e períodos durante a carga, voltar do detalhe, comparar IDs, notas, pontos, agregados e recordes. Arrastar blocos além da janela com rolagem automática, usar setas, cancelar e salvar. |
| ☐ | ☐ | **Acessibilidade.** Ativar TalkBack ou VoiceOver, ampliar texto e testar tela pequena. Conferir ordem e estabilidade do foco, rótulos dos pontos, alternativas à alça, leitura do zero, notas e orientação expansíveis, tempo estendido do Desfazer e registro em um toque. |
| ☐ | ☐ | **Memória e bateria.** Repetir abertura, histórico, gráficos, treino e saída com brilho e duração fixos. Medir tempo até interação, latência de confirmação, frames, views montadas, memória antes/depois de sair e energia com descanso rodando, pausado e tela bloqueada. Registrar distribuição entre rodadas e app/OS. Usar Perfetto/Profiler no Android e Instruments no iOS conforme suporte. |

## Parecer final

**Aprovado com ressalvas.** A revisão, as três validações solicitadas e os benchmarks de desktop foram concluídos. Os 104 testes passaram, inclusive as novas combinações de paginação com cancelamento e de coalescência de rascunhos com falhas transacionais. A abertura paginada reduziu o volume retornado. A alta entre medições com IDs contíguos segue sem causa atribuída. RD01 identifica um cenário reproduzível em que a dispersão de IDs encarece a página preservando a paridade funcional.

O aceite de publicação depende do checklist físico, sobretudo primeira abertura offline, retomada após encerramento, acessibilidade e recursos sob carga. As mudanças da rodada se restringiram a este relatório e aos dois testes. Os bancos usados foram sintéticos.
