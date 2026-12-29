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
