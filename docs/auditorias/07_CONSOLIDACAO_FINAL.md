# Auditoria 07 — Consolidação final do Anilhô

## Parecer executivo

**Apto somente para homologação.** A atualização sobre uma instalação existente, a primeira abertura offline em build instalado e a recuperação após encerramento de processo continuam sem evidência física vinculada ao candidato. Faltam ainda a confirmação do canal de distribuição e a verificação da identidade, da assinatura e do número do build de destino. O roteiro de bancada está no [checklist de homologação](07_01_CHECKLIST_HOMOLOGACAO.md).

| Dimensão | Parecer |
|---|---|
| Qualidade do código | Estrutura suficiente para homologação. Concentração de estado em App.tsx e invariantes residuais pedem manutenção incremental. |
| Integridade dos dados | Evidência de desktop para cadeia de migrações, transações, falhas induzidas e reabertura. F01 e o legado B04 exigem validação própria. |
| Suíte automatizada | Node/SQLite, RNTL e guardas estruturais cobrem regressões em camadas complementares. Ponte Expo, foco do sistema e processo real ficam fora desse alcance. |
| Geração de candidato | Perfil interno Android disponível no repositório. Confirmar artefato, identidade, assinatura e códigos em etapa autorizada. iOS requer provisionamento e escopo de distribuição definidos. |
| Homologação | Roteiro executável com os artefatos compatíveis e aparelhos descartáveis. |
| Publicação | Bloqueada pela ausência das evidências essenciais e pela configuração de distribuição ainda sem comprovação. |

## Referência e método

| Item | Estado |
|---|---|
| Git de referência | main, 6dc79042edfa980e67cef343eba702125509a577, árvore inicialmente limpa |
| App | Anilhô 0.1.0 em package.json e app.json, slug anilho, modo escuro, retrato |
| Runtime | Expo SDK 58, expo 58.1.5, React Native 0.88.2, React 19.3.0, TypeScript 6.0.3 strict |
| Ambiente | Windows PowerShell, Node 22.21.0, npm 11.6.2, SQLite do Node 3.50.4 |
| Dados | anilho.db, expo-sqlite 58.0.20, PRAGMA user_version 21, AsyncStorage 2.2.0 para legado e preferências |
| UI | Montserrat, Inter, Safe Area Context, Lucide e React Native SVG. PNGs locais para ícone, marca e splash |
| Alvos | Android e iOS, ambos com app.anilho.prototype. Android é o alvo com APK de homologação documentado. Escopo comercial por plataforma a confirmar |
| Ensaios | Node test runner, Jest 30.5.2, jest-expo, RNTL 14.2.0 e SQLite de desktop. Bancos sintéticos e fixtures isoladas |
| Automação | Lockfile versionado. Workflow Qualidade em Ubuntu, Node 22.21.0 e npm ci, em PR/push para main, com exportação opcional no disparo manual |

A triangulação usa diagnóstico e acompanhamentos, histórico Git, implementação e teste executável. A validação estática identifica contratos e caminhos de falha. Testes Node exercitam SQL e domínio, inclusive arquivos sintéticos. RNTL monta o App e Operations com armazenamento simulado. Os ensaios do benchmark observam desktop. Nenhuma dessas camadas comprova o comportamento de um binário instalado.

Fontes de produto e auditorias anteriores: [AGENTS](../../AGENTS.md), [especificação](../../ANILHO_ESPECIFICACAO.md), [manual visual](../../ANILHO_IDENTIDADE_VISUAL.md), [01](01_ARQUITETURA_E_QUALIDADE.md), [02](02_BANCO_DE_DADOS.md), [02.1](02_01_REGRESSAO_ESTABILIZACAO.md), [03](03_REGRAS_DE_NEGOCIO.md), [04](04_DESEMPENHO_E_RECURSOS.md), [04.1](04_01_REGRESSAO_DESEMPENHO.md), [05](05_USABILIDADE_EXPERIENCIA_ACESSIBILIDADE.md), [05.1](05_01_VALIDACAO_USABILIDADE.md), [05.2](05_02_VALIDACAO_RE03_RE04.md), [06](06_COBERTURA_E_QUALIDADE_DOS_TESTES.md), [06.1](06_01_F01_PERSISTENCIA_NATIVA.md).

## Matriz de rastreabilidade

A coluna de prioridade mostra a original e a atual quando há mudança. Os hashes indicam os commits identificáveis da correção ou da guarda. **H** referencia cenários do checklist. As linhas sem H são checagens de repositório ou de desktop. O impacto aparece junto ao risco residual. Os testes citados são localizáveis pelos IDs em [skip](../../tests/skip.cjs), [regression](../../tests/regression.cjs) ou pela suíte [UI](../../tests/ui/).

### A — Arquitetura e qualidade · [origem 01](01_ARQUITETURA_E_QUALIDADE.md#achados-por-prioridade)

| ID | Prioridade | Diagnóstico original | Implementação e evidência atual | Regressão | Situação | Risco residual, aparelho e impacto |
|---|---|---|---|---|---|---|
| A01 | P1 | HEAD não reproduzia a versão de trabalho | 1899302/dda6354, fontes, assets e lock rastreados; árvore limpa | inventário Git e check | Resolvido e verificado | CI limpo tratado no F08 |
| A02 | P1 | Retry bloqueava Voltar e podia repetir escrita | ad2a55a, Operations, fila access e recibo transacional; accept separado | A02 e workout-recovery | Implementado com validação parcial | driver, Voltar, falhas e processo H03/H04; gate de recuperação |
| A03 | P1 | JSON entrava no domínio por asserção | 201c17b, decode e validadores em persisted.ts, leitura por escopo | A03, B01 e B02 | Implementado com validação parcial | avisos e dados legados em H02/H04; gate de atualização |
| A04 | P2 | Edição relia a sessão e podia ignorar entrada silenciosamente | 41b1c4f reduziu leituras estruturais; saveSet ainda aceita retorno sem aplicação e App limpa indicador na resolução | A02, F02, D06 | Parcialmente resolvido | indicador ambíguo diante de estado obsoleto; H04/H06 |
| A05 | P2 | Homônimas no mesmo destino indistinguíveis | savePlan/assignPlan aceitam nomes repetidos; availableName resolve duplicação/restauração | F03 protege colisão de restauração e objetivos distintos | Aberto | decisão de produto, histórico pode exibir opções iguais; H08/H09 |
| A06 | P2 | Estados de tela e seleção interdependentes | Operations, planEditor, PlanReview e fluxos por ID reduzem risco; App ainda coordena rota, painel, sessão e edição | F02/F06, RE02/RE04 | Parcialmente resolvido | combinações de retorno merecem H04/H10/H11; dívida incremental |
| A07 | P2 | Histórico global para consultas de período | 41b1c4f/7c41b1b, índice leve e readScopedRecords por recorte | D01/D10/F07 | Resolvido e verificado | custo do índice e gráfico em D07/RD01; H12 |
| A08 | P2 | Sem teste de UI integrada ao armazenamento | e0b6e12/c679e76 montam App real com fixture; Node usa adapter SQLite | F01/F02/F06 | Parcialmente resolvido | fronteira App/driver só em H02–H04; F01 gate |
| A09 | P2 → P3 | Limites e atividade em representações paralelas | D05 adia atividade e D04 protege resumo; editor/domínio e projeções ainda precisam de paridade | D04, F05 e regressão de regras | Parcialmente resolvido | manutenção da fronteira de séries e duração; sem gate próprio |
| A10 | P2 | Histórico agrupa pelo texto do objetivo | startWorkout captura ID para sequência; HistoryIndexEntry ainda projeta objective textual | F03/B04 para vínculo; filtro D01 | Aberto | renomear ou reutilizar nome pode dividir/agrupar; decisão e H09 |
| A11 | P3 | Proposta e comportamento vigente misturados | README lista check e AGENTS descreve execução direta; CA-01–04 e D2/D3 ainda pedem ajuste | inspeção dos documentos | Parcialmente resolvido | roteiro divergente; aplicar leitura vigente em H01/H02 |
| A12 | P3 | Imports de teste dependiam de lista manual | 6eefded/6dc7904, loadSource compartilhado e fixtures de conexão | suítes Node e verificador F04 | Resolvido e verificado | mocks explícitos e recortes restantes em F09 |

### B — Banco · [origem 02](02_BANCO_DE_DADOS.md#achados-e-plano-de-correção)

| ID | Prioridade | Diagnóstico original | Implementação e evidência atual | Regressão | Situação | Risco residual, aparelho e impacto |
|---|---|---|---|---|---|---|
| B01 | P0 | Rascunho alheio impedia 12→13 | cbd9a5f/201c17b, json_valid e draftsCompatible antes de excluir modelo | B01, M12, F01 v12 | Implementado com validação parcial | preservar em dúvida e validar atualização H02 |
| B02 | P0 | Cadência incompatível impedia abertura global | 5aedc7f, readTempo, isolamento por ficha/sessão; sessão incompatível permanece ativa | B02, D05 | Implementado com validação parcial | aviso e sessão bloqueada requerem H04; sem reparo automático |
| B03 | P1 | Importação legada silenciosa ou parcial | 201c17b, isPrototype integral, lote atômico, chave preservada | A03 legado | Parcialmente resolvido | aviso em memória e consulta só na abertura v0; sem reconciliação posterior; H02/H04 se legado distribuído |
| B04 | P1 | 13→14 vinculava sessão pelo objetivo atual da ficha | bae3d9a, ID legado NULL em novas migrações; sequência exige ID da captura | F03/B04 v12/v13 e bancos já migrados | Parcialmente resolvido | bancos já migrados podem manter vínculo errado; H02/H08, avaliar alcance antes de liberar |
| B05 | P2 | Edição antiga pode atingir substituto | replaceExercise mantém IDs e limpa carga; saveSet verifica série/etapa, sem identidade efetiva esperada | testes X/CA-07–11 protegem isolamento habitual; sem caso do callback tardio | Aberto | via API, sem reprodução do gesto real, com potencial de afetar carga de exercício efetivo; H06 |
| B06 | P2 | ID lógico e afinidade numérica insuficientes | parseSet/validação estrutural fortalecidos; schema ainda usa chave por posição e CHECK de sinal para gramas | A03/F05, sem guarda integral de DB adulterado | Parcialmente resolvido | risco em dados legados/importados ou escritos fora da API; sem corrupção observada |
| B07 | P2 | Estatística curta processava relatórios inteiros | 41b1c4f, loadStatistics usa recorte SQL | D01, C02, F07 | Resolvido e verificado | filtros globais ainda dependem do tamanho; H12 |
| B08 | P3 | Snapshots integrais se acumulavam | 41b1c4f, discardBaselineWithoutChanges remove referência válida sem mudanças | D11 e A03 | Parcialmente resolvido | referências inválidas, conflitantes e revisáveis ficam para preservar evidência; política de retenção pendente |

### C — Regras de negócio · [origem 03](03_REGRAS_DE_NEGOCIO.md)

| ID | Prioridade | Diagnóstico original | Implementação e evidência atual | Regressão | Situação | Risco residual, aparelho e impacto |
|---|---|---|---|---|---|---|
| C01 | P1 | Nota anterior vinha da ocorrência errada | 80a4bf4, readPrevious ordena pela execução efetiva inclusive etapas | C01/D02 | Resolvido e verificado | conferir nota vazia e substituto H06 |
| C02 | P2 | Calendário somava dias sem execução | 80a4bf4, progress distingue presença e esforço | C02 | Resolvido e verificado | limites locais e dia pulado H09 |
| C03 | P2 | Última disponível não abria revisão de pulados | 80a4bf4, fila e revisão após execução ou remoção; descanso preservado | C03/F06 | Resolvido e verificado | retorno e foco H07/H10 |
| C04 | P2 | Marca anunciada sumia ao recuar relógio | 80a4bf4, ordem de captura de marcas coerente com resumo e consultas | C04/D03/RD01 | Resolvido e verificado | comparar aviso, histórico e evolução H09 |
| C05 | P2 | Descarte por API permitia ocorrência pulada | 80a4bf4, finishWorkout distingue descartável e execução/pulos | C05 | Resolvido e verificado | conferir parcial e sequência H07 |
| C06 | P3 | Timer vencido sumia antes do zero | 80a4bf4, RestTimer/restClock e zero visível | C06/D08/rest-accessibility | Resolvido e verificado | relógio do dispositivo, suspensão e anúncio H03/H10 |

### D e RD — Desempenho · [origens 04](04_DESEMPENHO_E_RECURSOS.md) e [04.1](04_01_REGRESSAO_DESEMPENHO.md)

| ID | Prioridade | Diagnóstico original | Implementação e evidência atual | Regressão | Situação | Risco residual, aparelho e impacto |
|---|---|---|---|---|---|---|
| D01 | P2 | Histórico e estatísticas globais | 41b1c4f, índice leve, páginas de 30 e recorte SQL | D01/D10/F07 | Resolvido e verificado | índice integral e RDs; H12 |
| D02 | P2 | Referências antigas no caminho crítico | 41b1c4f, readPrevious em lote e por substituto | D02/C01 | Resolvido e verificado | custo interno para referência rara; H12 |
| D03 | P2 | Carregava marcas na conclusão | 41b1c4f, saveSet usa EXISTS e preserva comparações | D03/C04/F07 | Resolvido e verificado | scans internos sob volume; H12 |
| D04 | P2 | Finalização agregava marcas antigas em escrita | 41b1c4f, métricas e marcas do resumo com recorte | D04/F07/A02 | Resolvido e verificado | medir resumo H12 |
| D05 | P2 | Inicialização agregava e hidratava toda a biblioteca de fichas | 41b1c4f, readWorkoutStart adia atividade e arquivadas | D05/F07 | Resolvido e verificado | partida fria e migração H01/H02/H12 |
| D06 | P2 | Sessão extensa reconstruída repetidamente | 41b1c4f, leituras e renumeração em lote; sessão ainda hidratada em alterações estruturais | D06/F07, avulsas | Resolvido e verificado | custo proporcional às séries e etapas; H12 |
| D07 | P2 | Lista individual e gráfico montavam tudo | 41b1c4f, SectionList/FlatList em progresso/gráfico | gráfico e histórico F, inspeção da janela | Implementado com validação parcial | série temporal ainda carregada no período inteiro; memória e rolagem H12 |
| D08 | P2 | Timer atualizava tela inteira quatro vezes por segundo | 41b1c4f, restClock isolado e sincronizado com AppState | D08/C06 | Resolvido e verificado | suspensão, cadência e consumo H03/H12 |
| D09 | P3 | Uma gravação completa por edição | 41b1c4f, draftWrites coalesce e aguarda antes de sair | D09/A02 | Resolvido e verificado | encerramento antes da confirmação pode perder última edição em memória; H03/H04 |
| D10 | P3 | Consultas e telas antigas retinham estado | 41b1c4f, cancelamento por sinal/geração e guarda de fila | D10/D01/A02 | Resolvido e verificado | SQLite em andamento e lista oculta podem manter recursos; H11/H12 |
| D11 | P3 | Baselines cresciam em toda finalização | 41b1c4f, remoção seletiva em finalização | D11 e revisão | Resolvido e verificado | retenção restante em B08; H07 |
| D12 | P3 | Busca e reordenação montavam listas inteiras | 41b1c4f, busca indexada e reorderWindow | D12 e ordem | Implementado com validação parcial | arraste, janela, teclado e leitor em H06/H10/H12 |
| RD01 | P2 | IDs dispersos ampliavam janelas de recordes ao paginar | 7c41b1b, readScopedRecords restringe exercícios/antecedentes e retém marcas intermediárias pertinentes | F07 RD01, 55a9dba/7c41b1b | Resolvido e verificado | paridade e escopo medidos no Node; latência e memória nativas H12 |

### E e RE — Usabilidade · [origens 05](05_USABILIDADE_EXPERIENCIA_ACESSIBILIDADE.md), [05.1](05_01_VALIDACAO_USABILIDADE.md) e [05.2](05_02_VALIDACAO_RE03_RE04.md)

| ID | Prioridade | Diagnóstico original | Implementação e evidência atual | Regressão | Situação | Risco residual, aparelho e impacto |
|---|---|---|---|---|---|---|
| E01 | P1 | Registro compacto perdia identificação | 7312240, contexto acessível junto ao CTA; evolução RE03 | F06 | Pendente de homologação | nome completo e área útil H10 |
| E02 | P1 | Foco deixado ao sistema em transições | 7312240/994f5b3, alvos explícitos e canceláveis em ui/App | RE02/F06 | Pendente de homologação | contenção, fallback e fala H10/H11; essencial com leitor |
| E03 | P2 | Objetivo vazio e cadastro pouco descobríveis | 7312240, ações explícitas em vazio e busca nominal | inspeção App; F03 no domínio | Pendente de homologação | descoberta independente H01 |
| E04 | P2 | Parcial escondida em menu ou outra tela | 7312240, atalho de finalizar durante execução | C03/F06 | Pendente de homologação | alcance, teclado e pulados H07/H10 |
| E05 | P2 | Alterações pré-selecionadas | 7312240/c86f7aa, seleção vazia e comparação real em PlanReview | RE01/F06 | Pendente de homologação | seleção/edição ao voltar H07 |
| E06 | P2 | Meta, anterior e realizado disputavam atenção | 7312240, campos com origem e carga ausente distinguíveis | F02/F05, inspeção | Pendente de homologação | interpretação entre etapas e substituição H05/H06/H10 |
| E07 | P2 | Limite de campo da revisão pouco visível | 7312240, borda, erro local, unidade e rótulo | F06 confere edição; inspeção de tokens | Pendente de homologação | contraste, foco e fonte alta H07/H10 |
| E08 | P2 | Área de detalhe do circuito pequena | 7312240, Pressable mínimo 48 e setas | inspeção ReorderList, F06 cancelamento | Pendente de homologação | alvo, arraste e leitor H06/H10 |
| E09 | P2 | Prévia perdia lista de origem | 7312240/6a9f59d, retorno mantém lista ou restaura contexto | F06/RE04 | Pendente de homologação | viewport e foco no elemento H11 |
| E10 | P3 | Anúncios e desfazer transitórios | 7312240/994f5b3, anúncio agrupado e timeout acessível | rest-accessibility/F06 | Pendente de homologação | ordem de fala e tempo prático H10 |
| E11 | P3 | Temporizador recolhido abaixo da escala visual | 7312240, tipografia adaptativa e zero no RestTimer | C06/rest-accessibility | Pendente de homologação | legibilidade e espaço H10 |
| RE01 | P2 | Prévia perdeu comparação de estado | c86f7aa, previewPlan/PlanReview com ocorrências e posições | RE01 e F06 | Implementado com validação parcial | conferência visual da combinação H07 |
| RE02 | P1 | Foco das transições ainda frágil | 994f5b3, coordenação do treino e pedidos canceláveis | RE02/F06 | Pendente de homologação | ordem, foco e interrupção da fala com TalkBack/VoiceOver H10/H11 |
| RE03 | P2 | Nome e área útil se perdiam com ampliação | acompanhamento 05.2, contexto rolável, timer e feedback cedem espaço ao teclado | c679e76, RNTL simula escala e teclado | Pendente de homologação | tamanho físico e acesso ao registro H10 |
| RE04 | P2 | Retorno perdia posição ou foco do candidato | 6a9f59d, contexto de pesquisa/posição e alvo estável no retorno | c679e76, navegação e fallback F06 | Pendente de homologação | remontagem da lista e botão físico H11 |

### F — Testes · [origem 06](06_COBERTURA_E_QUALIDADE_DOS_TESTES.md) e [F01](06_01_F01_PERSISTENCIA_NATIVA.md)

| ID | Prioridade | Diagnóstico original | Implementação e evidência atual | Regressão | Situação | Risco residual, aparelho e impacto |
|---|---|---|---|---|---|---|
| F01 | P1 | Atualização e retomada sem evidência nativa | fixtures persistentes com migrações e reabertura; roteiro de par de binários | F01 v12/v20, M15, B01/B02/B04/A03 | Pendente de homologação | origem 0.1.1 candidata v12, destino compatível e assinatura pendentes; gate H01–H04 |
| F02 | P1 | Sem contrato de registro/recuperação na tela | e0b6e12, App/Operations e promessas controladas em UI | workout-registration/workout-recovery | Resolvido e verificado | driver final e processo no F01 |
| F03 | P1 | Arquivo/restauração e sequência sem guardas dedicadas | cc9688e/bae3d9a, posição, sufixo, cópia independente, ID histórico | F03 e B04 | Resolvido e verificado | ambiguidade prévia em B04; H08 |
| F04 | P2 | Cobertura sem fontes de produção | 6eefded, Istanbul via loader com maps e Jest Babel em relatórios separados | coverage-tools/verify.cjs e prova histórica | Resolvido e verificado | recortes Node sem contadores; nenhuma meta global |
| F05 | P2 | Decimais, limites e apresentação pouco cobertos | c75fa42/acc5e8e, parseSet e formatVolume em workout.ts | F05 em Node e entrada na UI | Resolvido e verificado | afinidade de SQL em B06 e teclado em H10 |
| F06 | P2 | Acessibilidade e retornos sem teste de fluxo | c679e76, eventos reais de App com refs simuladas | navigation-accessibility/rest-accessibility | Implementado com validação parcial | foco e gesto físicos H10/H11 |
| F07 | P2 | Sem guardas para regressão de custo | 55a9dba/7c41b1b, F07 e D02 em scripts e check | leituras, volume, escopo, paridade e crescimento | Implementado com validação parcial | coleta nativa ausente H12 |
| F08 | P2 | Qualidade dependia de execução manual | a8646a3, workflow Qualidade e npm scripts | execução local e inspeção de YAML | Implementado com validação parcial | run remoto ligado ao SHA pendente de comprovação |
| F09 | P3 | Fixtures repetidas e recortes frágeis | 6dc7904, fixtures comuns e retirada de recortes nos casos migrados | suítes Node e UI | Resolvido e verificado | recorte de foco e formato de projeção na guarda RD01 ainda sensíveis a refactor |

### G — Achado novo

| ID | Prioridade | Diagnóstico e origem | Evidência atual | Regressão | Situação | Risco residual, aparelho e impacto |
|---|---|---|---|---|---|---|
| G01 | P1 | Política de backup do SO sem definição explícita. Identificado na revisão de privacidade da 07 | app.json omite exclusão, Expo Android aplica allowBackup por padrão e expo-sqlite no iOS usa Documents | Sem teste relatado | Aberto | Treino e preferências podem integrar cópia do SO. H13 e decisão de privacidade antes da distribuição |
| G02 | P2 | Manifestos dos APKs antigos declaram permissões adicionais. Identificado na inspeção da 07 | aapt nos três APKs distintos: INTERNET, armazenamento externo limitado a API 32, SYSTEM_ALERT_WINDOW, VIBRATE e permissão interna de receiver | Sem teste relatado | Aberto | Confirmar manifesto mesclado e justificar permissões no candidato. Manifesto legado não demonstra uso nem solicitação na interface |

### Complementos de correção já rastreados

| Origem | Ocorrência e conclusão |
|---|---|
| A02 · 01/02.1/06 | Confirmação perdida após commit, erro em accept, verificação indisponível e leitura obsoleta são caminhos distintos. Resultado capturado na transação e retry de leitura evitam reenviar comando. Estado vinculado à conexão, com H04 pendente. |
| A03/B01/B02 · 02/02.1 | Modelo inicial retido na dúvida sobre rascunho alheio, rascunho incompatível protegido em alterações de escopo, sessão incompatível ainda impede novo início. Aviso e operação subsequente entram em H04. |
| B04/F01 · 02/06.1 | Decisão de preservar vínculos já gravados decorre da ausência de proveniência por linha. A descrição inicial de 06.1 sobre retroatribuição em novas migrações foi superada por bae3d9a. |
| F04/F05 · 06 | Estabilização de Jest e precisão de volumes grandes foram tratadas em 33b782a e acc5e8e. Casos F05 distinguem valores consecutivos na faixa segura; totalização acima dela tem precisão finita. |
| F09 · 06 | Projeção SQL ainda acoplada à guarda RD01 e recorte de foco ainda sensível à estrutura. Manter a paridade funcional se as guardas forem modificadas. |
## Revisão por área

### Arquitetura e integridade

[App.tsx](../../App.tsx) concentra composição de telas, navegação, foco, entrada e seleção. [workout.ts](../../src/workout.ts) centraliza as regras de elegibilidade, próximos alvos, métodos, unidades e descanso. [storage.ts](../../src/storage.ts) impõe as mesmas guardas nas transações e encapsula SQL. Operations opera por geração e expõe recuperação distinta de leitura, escrita incerta e atualização de UI. O gasto de manutenção relevante é manter coerentes os estados que cruzam painel, teclado e persistência. Os testes de retorno e escrita cobrem parte dessas transições. Priorize A04/B05 quando tocar no registro e A06 apenas nas transições que apresentarem regressão reproduzível.

| Faixa | Caminho e evidência |
|---|---|
| 0→1 | Schema e importação do protótipo no mesmo commit. JSON incompatível preservado na origem; A03 exercita dados esparsos, rollback, duplicatas, descanso e retorno. |
| 1→12 | Evolução de objetivos, catálogo, ficha/ocorrências, métodos e rascunhos. Exercitada na cadeia desde instalação limpa e por fixtures intermediárias segundo 02.1. |
| 12→13 | Remoção condicionada ao modelo original intacto e a rascunhos compatíveis. B01 e fixture em arquivo F01 validam preservação conservadora. |
| 13→14 | Ativa sequência para objetivos existentes. Desde bae3d9a, sessões preexistentes ficam com vínculo desconhecido. F03 compara v13 com v14 já migrada. |
| 14→16 | Arquivo e origem da substituição. Fixture v15 com sessão e descanso e casos F03 protegem compatibilidade. |
| 16→20 | Pulo, ordem de exibição, nota e orientação. Posições/IDs de execução continuam estáveis e campos novos permanecem neutros para legado. |
| 20→21 | plan_baseline, índices e gatilhos de invalidação. Fixture F01 v20 e testes de revisão protegem histórico, rollback e aplicação única. Referências antigas ausentes não são reconstruídas. |

WAL e chaves estrangeiras são ativados na abertura. Chaves compostas ligam séries à ocorrência e descanso à série. A unicidade condicional limita a sessão ativa; o histórico pode sobreviver à ficha de origem por desenho. Cada avanço de versão grava o pragma junto da transformação. access serializa leituras e escritas numa conexão. Na dúvida sobre commit, verifica o estado da transação e o recibo temporário antes de admitir operação subsequente. O banco é a fonte da execução. Recibo e desfazer em memória não sobrevivem ao processo; na reabertura, relê-se a sessão real.

Os riscos concretos de alteração indevida são o contrato sem identidade esperada em saveSet no B05 e as atribuições de objetivo preexistentes de origem indeterminada no B04. O risco de perda da última edição ainda em memória está delimitado em D09. B03 mantém a origem incompatível e impede importação parcial, com aviso efêmero e sem reprocessamento. B06 diz respeito a invariantes não garantidas para alterações fora do domínio. As simulações não demonstram perda efetiva em banco de produção. F01 exige build autônomo, morte real de processo e evidência de atualização, incluindo estado da WAL e reabertura avaliados por comportamento. A origem APK v12 em potencial segue a [evidência de F01](06_01_F01_PERSISTENCIA_NATIVA.md). O APK em dist é idêntico ao release local de 24 de dezembro. Com aapt e apksigner 37.0.0, a assinatura foi verificada e o certificado coincide com o dos dois APKs antigos encontrados no cache nativo. Os dois têm nome 0.1.0, código 1 e literais de esquema até v9 e v12. O APK em dist tem código 2 e literais até v12. Os três registram minSdk 24 e targetSdk 36. Nenhum é candidato comprovado v21. Os literais do bundle indicam a versão provável do esquema e a origem distribuída continua sem comprovação.

### Regras de negócio e critérios de aceite

| Fluxo | Contrato verificado e evidência | Aceite físico |
|---|---|---|
| Primeira abertura, objetivo vazio, ficha e catálogo | Startup separado da atividade detalhada; dados e fontes locais. Editor cria, edita, duplica e aceita fichas sem objetivo. B01, D05, A03 e F03 | CA-01/03, H01/H08 |
| Arquivo/restauração, sugestão e histórico | Arquivo reserva posição, preserva id e sessões. Restauração resolve colisão. Sequência é por objetivo e exclui inativas e treinos sem esforço. F03/B04/C05 | H02/H08/H09 |
| Início, retomada, registro e timer | Captura da prescrição, sessão única, conclusão com valores prontos em um toque, persistência e relógio absoluto/pausado. A02, C06, D08, F01/F02 | CA-02/04/06, H01/H03/H04 |
| Especiais e circuitos | Drop set/rest-pause mantêm etapas; guia super slow é manual. Ordem por bloco, volta e estação; interrupção conta esforço registrado. Domínio, SQL e C03/C05 | CA-05/09/17, H05 |
| Substituição e avulsas | canReplaceExercise/canEditSets, limpeza por ocorrência, revisão de expectedLastId e desfazer transacional. Testes de X/N/F, falha de renumeração e F05 | CA-07–21, H06 |
| Extras, pulo e ordem | IDs extra-, canRemoveExtra/canSkipExercise e displayOrder mantêm posição física; nextSessionSet ignora pulados na navegação e preserva pendências de finalização. Suíte skip e C03/C05 | §4.3, CA-22–28, H06/H07 |
| Nota e orientação | Nota por ID/ID efetivo, troca confirma e limpa; orientação capturada reaparece ao retornar ao original. C01, A03 e casos de guidance | CA-29–36, H06 |
| Resumo parcial/completo e atualização explícita | Contagem, descarte, baseline imutável, preservação de meta/seleção, conflito por rascunho/ficha e transação de aplicação. C02–C05, A02/A03, F06, RE01 | CA-37–43, H07 |
| Histórico, calendário, estatísticas, gráfico e PR | Paginação, filtros, exercício efetivo, frequência por esforço e datas locais. C02/C04, D01/D07 e RD01 | H09/H11/H12 |

A especificação ainda menciona divisões nos CA-01–04 e chama calendário e rotação de propostas. Para o roteiro, leia “divisão” como a ficha executável atual, preserve a intenção de snapshot e use a sequência opcional no objetivo. CA-10 cita a chegada à v16, mas o candidato migra até v21. O calendário consulta atividade passada, sem contrato de agenda. D1 e D6 são materializados por catálogo local, unidades e identidade. D2 e D3 foram operacionalizados por objetivos livres e fichas executáveis. D4 admite metas variadas e guia manual de cadência. D5 pede confirmação explícita de avanço após base de método interrompido e regras de duração. Não foi presumida aprovação de novas regras.

### Interface, acessibilidade e identidade

E01–E11 foram tratados em código, com os retornos e comparação refinados em 05.1/05.2. O CTA conclui em um acionamento quando preenchido, e a edição de carga/repetições fica no treino. O atalho de finalização parcial abre confirmação; a comparação de ficha começa sem seleção e mostra efeito por ocorrência. Declarações de tamanho, rótulos, alvos, gesto alternativo e anúncios no código são evidência estrutural. RNTL protege estado visível, transições, tentativas de foco e eventos simulados. As auditorias 05.1 e 05.2 não fornecem validação visual nativa do candidato. Mínimo de toque, contraste sob luz, escala máxima, corte, foco real, teclado, gestos e regiões ocultas precisam de H10/H11. Os tokens do tema, famílias empacotadas e fundos do splash são coerentes com a direção do manual. Ícone, marca, splash e leitura precisam ser vistos no dispositivo.

### Privacidade e distribuição

O app usa armazenamento local sem login de produto, requisições de dados de treino ou integração de analytics identificadas nas fontes. Catálogo local, PNGs e fontes empacotadas tornam o fluxo independente de conexão no código. AsyncStorage conserva o legado e as opções de vibração/ajustes. A configuração Android lista VIBRATE. A inspeção dos APKs locais antigos encontrou também permissões mescladas, registradas no G02. Confira o manifesto do candidato e a pertinência de cada declaração antes da distribuição. O tratamento de falhas expõe avisos de domínio e evita mensagens brutas de SQLite nos fluxos revisados. Busca por extensões de credenciais e padrões de chaves em arquivos do checkout não encontrou ocorrências concretas. Isso não equivale a auditoria de segredos no histórico completo ou nas contas remotas.

**G01 · P1 · Aberto.** A política de backup do sistema não está explicitada frente à promessa de manter dados de treino no aparelho. O plugin Android instalado aplica allowBackup=true por padrão quando a configuração omite a propriedade. Não há regra versionada de exclusão de banco/preferências. Em iOS, expo-sqlite deriva o diretório de Documents/SQLite e não há indicação de exclusão. A participação depende do binário, dispositivo, versão e configuração do usuário. Confirme comportamento e alinhe a comunicação de privacidade antes da distribuição. A auditoria identificou a possibilidade de cópia pelo sistema operacional. [Android Auto Backup](https://developer.android.com/identity/data/autobackup) · [Apple iCloud Backup](https://developer.apple.com/documentation/foundation/optimizing-your-app-s-data-for-icloud-backup)

[eas.json](../../eas.json) versiona apenas preview, interno, com APK Android. README descreve iPhone de teste com aparelho provisionado. Não há perfil production ou development explícito nem política de versão nativa na configuração. O app declara 0.1.0, inferior ao nome do APK local 0.1.1, código 2. Para atualizar, confirme identificador, linhagem de assinatura e número interno da versão com a origem distribuída. Para produção, confirme plataforma, tipo de artefato, IDs, conta, imagem de build e políticas de versão. Verifique ícones de loja, ícone adaptativo Android, manifest final e documentação de privacidade. O repositório contém splash configurado com PNG, fundo escuro e largura 120, e ícone global. A presença do asset comprova configuração, não composição/renderização na tela nativa. [Configuração EAS](https://docs.expo.dev/build/eas-json/) · [Versionamento Expo](https://docs.expo.dev/build-reference/app-versions/)

Expo 58 está alinhado com RN 0.88 e React 19.3 na matriz oficial. A inspeção das dependências principais não encontrou incompatibilidade comprovada de versão. A exportação Metro verifica resolução de módulos e recursos. SDK nativo, ABI e bibliotecas do arquivo candidato exigem inspeção própria. Para os alvos de telefone, verifique no candidato target API 36 ou superior para submissão Google Play e Xcode 26/iOS SDK 26 ou superior para o requisito vigente de App Store Connect. Para submissões a partir de abril de 2027, reconfirme a exigência anunciada de SDK iOS 27 e target iOS 15. Declarações de dados das lojas e motivos de APIs/manifest no iOS devem refletir o artefato efetivamente distribuído. [Expo SDK](https://docs.expo.dev/versions/) · [Google Play target API](https://support.google.com/googleplay/android-developer/answer/11926878) · [Requisitos Apple](https://developer.apple.com/support/upcoming-requirements/) · [Submissão Apple](https://developer.apple.com/app-store/submitting/)

### Qualidade, CI e cobertura

A suíte Node executa SQL real com adaptador em memória e em arquivo, inclusive injeção de falhas de commit, leituras e migração. RNTL executa o App real e Operations, com stubs do armazenamento e de APIs nativas. O recorte síncrono de foco restante em regression.cjs fica sem contadores e depende do texto. As guardas SQL próximas da projeção final verificam escopo, transferência e paridade. O workflow define saída via npm e cadeia condicional de comandos, usando npm ci pelo lock e cache dependente dele. As guardas fazem parte de check. Cobertura e benchmark são sob demanda. A execução local foi no Windows com dependências existentes. Ubuntu é configuração do workflow; o acesso aos resultados remotos de GitHub Actions não estava disponível. O Git ignora dependências, caches, cobertura, ambientes e binários. Inspecionar diretórios ignorados do build nativo no Windows produziu avisos de caminhos longos.

Evolução observada no conjunto atual de 20 arquivos por camada. Percentuais na ordem **linhas / funções / ramos / instruções**.

| Fonte | Node | Jest |
|---|---|---|
| Total | 37,38 / 27,97 / 28,89 / 35,63 | 36,94 / 29,00 / 35,16 / 34,25 |
| App.tsx | 0 / 0 / 0 / 0 | 47,43 / 30,67 / 44,56 / 43,72 |
| storage.ts | 92,67 / 91,56 / 81,13 / 89,63 | 1,64 / 0,40 / 0 / 1,33 |
| operations.ts | 100 / 100 / 87,50 / 97,87 | 91,66 / 75,00 / 66,66 / 82,97 |
| persisted.ts | 100 / 100 / 96,22 / 92,52 | 0 / 0 / 0 / 0 |
| PlanReview.tsx | 69,69 / 44,82 / 60,39 / 56,32 | 75,75 / 62,06 / 53,46 / 63,21 |
| RestTimer.tsx | 46,87 / 14,28 / 58,46 / 42,10 | 93,75 / 78,57 / 90,76 / 89,47 |
| ExerciseHistoryChart.tsx | 23,25 / 20,00 / 28,00 / 24,07 | 4,65 / 0 / 0 / 3,70 |

Na 06, o total inicial instrumentado em UI foi 19,35% de linhas e chegou a 36,94% com F06; a rodada atual conserva esse valor. Para storage em Node, F04 registrou 92,67% das linhas e 80,99% dos ramos; F07/RD01 e a rodada atual mantêm 92,67% e 81,13%. As duas camadas têm denominadores de instrumentação próprios. O verificador F04 confere caminhos, coordenadas e sondas de funções/ramos nos arquivos originais, incluindo fontes zeradas. O ganho de UI vem principalmente da cobertura de transições, sem pretender cobrir a ponte SQLite. Os alvos mais expostos a regressão são o gráfico renderizado e navegação de pontos, montagem do calendário e totais, editor e salvamento por gesto de ordem. A prioridade é teste pequeno vinculado a defeito ou contrato crítico, sem meta global. [Histórico F04/F06/F09](06_COBERTURA_E_QUALIDADE_DOS_TESTES.md)

### Desempenho e escala

Os três ensaios foram executados em série, depois dos comandos de cobertura, no Windows x64 (10.0.26300), Intel Core i7-13620H, Node 22.21.0 e SQLite 3.50.4. O benchmark marcou a árvore como dirty porque os dois documentos estavam em elaboração. Código de produção, testes e benchmarks permaneceram na revisão de referência. A maioria dos cenários usa sete medições após aquecimento; primeira abertura é uma observação. Tempos são de desktop, em ms.

| Medição | 100 sessões | 5.000 sessões | Observação |
|---|---:|---:|---|
| Abertura quente | 0,39 | 6,86 | 9 leituras, 29 linhas em ambas |
| Início | 1,57 | 1,53 | 23 chamadas, 72 linhas |
| Retomada + referências | 1,98 | 9,08 | 14 chamadas, 60 linhas |
| Concluir uma série com carga | 1,29 | 13,26 | 14 chamadas e 53 linhas. O trabalho interno de marcas cresce mesmo com transferência limitada |
| Finalização parcial | 1,77 | 11,29 | 13 chamadas e 37 linhas |
| Abertura do histórico | 3,83 | 73,26 | Índice e primeira página, 3 chamadas e até 5.030 linhas |
| Estatística de 7 dias | 2,24 | 64,92 | Recorte limitado. O tempo inclui trabalho interno para comparação |
| Histórico individual sem recorte | 0,95 | 40,58 | 410 a 20.500 linhas. Virtualização reduz montagem, mantendo a consulta volumosa |

Primeira abertura do SQLite vazio levou 29,61 ms. Com 32 exercícios e 2.200 séries incluindo métodos, iniciar levou 16,00 ms, retomar 10,28 ms, reordenar 17,77 ms, concluir 18,08 ms, finalizar parcialmente 12,64 ms e aplicar revisão 25,78 ms. Rascunho D09, na comparação interna do mesmo ensaio, caiu de 40 para 2 gravações e de 15,90 para 1,03 ms. D11 reteve zero snapshots após 100 treinos sem mudanças, arquivo de 1.486.848 bytes. Busca D12 com 5.000 itens passou de 95,59 para 17,10 ms dentro da rodada, com mesmos resultados; janela estima 11 candidatos, 12 durante arraste fixado.

RD01, massa de 5.000 sessões e 100.000 séries, página de 30. Página contígua 62,03 ms [60,90–66,28], intercalada 60,82 ms [59,18–62,75] e restaurada 60,22 ms [58,70–62,72]. Na intercalada, 94.120 eram elegíveis por janela de ID e 560 entraram no ranqueamento efetivo, duas chamadas e 57 linhas retornadas. A comparação histórica controlada da 04.1 mediu 617,29→209,02 ms na intercalada e 94.120→560 no mesmo ensaio A/B. A cardinalidade foi reproduzida. Os tempos brutos de rodadas históricas e desta rodada não foram tratados como ganho adicional, dada a variação de condições. D08 tem guardas de ticks e retorno pelo prazo absoluto. Memória nativa, atividade em segundo plano, fluidez, arraste e leituras sob volume em aparelhos de entrada/intermediários seguem em H12. [Regressão de desempenho](04_01_REGRESSAO_DESEMPENHO.md) · [Guardas F07](06_COBERTURA_E_QUALIDADE_DOS_TESTES.md#acompanhamento-f07--regressões-de-desempenho)
## Verificações executadas

| Comando | Código de saída e tempo total | Resultado |
|---|---|---|
| npm run check:release · 1ª execução | 1 · 162,87 s | TypeScript passou. Node 143/143, TAP 12,01 s. Jest 24/27, 3 suítes passaram, 1 falhou, 114,25 s. O encadeamento parou antes da exportação. |
| npm run test:performance | 0 · 3,34 s | 6/6 selecionados, TAP 1,60 s. Seletor F07/D02; o TAP registrou zero ignorados. |
| npm run coverage | 0 · 41,32 s | Node 143/143, TAP 6,43 s; Jest 27/27 em quatro suítes, 29,75 s. HTML, JSON e LCOV separados por camada. |
| npm run benchmark | 0 · 15,09 s | Ensaios 04, 09–12 e RD01 completos. Massa sintética e medições seriais. |
| npm run check:release · repetição | 0 · 60,57 s | TypeScript, Node 143/143 (3,67 s), Jest 27/27 (22,54 s), bundles Hermes Android e iOS e oito assets. |
| aapt dump badging e apksigner verify | 0 | Três APKs Android distintos em cache/dist. Identidade, códigos, assinatura e permissões extraídos em leitura local. |
| Validação dos JSONs de cobertura | 0 | 20 arquivos e 12.603 intervalos por camada correspondem aos caminhos originais e estão dentro dos limites das fontes. Verificação de coordenadas, sem refazer os recortes do protocolo completo F04. |

Nenhum teste foi ignorado ou cancelado nas suítes completas. Na primeira rodada, três casos F06 de navigation-accessibility.test.tsx excederam o timeout de 5 s: retorno do histórico com entrada disponível, retorno com entrada indisponível e retorno do menu após observações. Cobertura e repetição integral passaram sem alterar código ou testes. A causa do tempo excedido não foi isolada. O episódio reduz a evidência de estabilidade em ambiente frio ou sob carga e fica registrado em F06/F08, junto ao acompanhamento anterior de estabilização. Os logs também registraram avisos experimentais de SQLite/MockTimers e precedência de FORCE_COLOR no Metro. A instalação pelo lockfile e a execução Ubuntu dependem da evidência do workflow remoto. Não houve instalação de dependências nesta etapa.

## Riscos residuais, bloqueadores e decisões

**Contagem por ID.** Dos 63 achados históricos rastreados, 26 estão resolvidos e verificados, 10 implementados com validação parcial, 9 parcialmente resolvidos, 15 pendentes de homologação e 3 abertos. G01 e G02 somam dois achados novos abertos. Total de 65 IDs, **26 resolvidos e 39 ainda com alguma pendência**, dos quais **5 em estado Aberto**. Os complementos foram associados aos IDs que já cobrem seu diagnóstico. Nenhum risco foi marcado como aceito ou adiado sem decisão documentada.

| Criticidade | Questão | Natureza e consequência |
|---|---|---|
| P0 · gate | F01, H01–H03 | Ausência de evidência essencial. Uma atualização sem par compatível e ensaio de preservação não sustenta publicação. O mesmo vale para primeira abertura instalada em modo avião e recuperação real de sessão. Nenhum novo defeito P0 de código foi reproduzido. |
| P0 · gate do canal | Artefato de produção | Distribuição, identidade, assinatura, número de build e requisitos de loja ainda carecem de comprovação para o destino. O perfil preview habilita homologação interna quando provisionado. |
| P1 | A02/A03, B01/B02/B03/B04 e H04 | Recuperação e migrações têm evidência automatizada. A ausência de reconciliação do legado e o vínculo potencialmente incorreto em bases já migradas precisam de triagem conforme as origens realmente distribuídas. |
| P1 | G01 | Política de backup indefinida. Avaliar cópia e restauração pelo SO e afirmações de privacidade. |
| P1 | E01/E02/RE02 e fluxo essencial H10/H11 | Evidência estática e RNTL. Foco, teclado e CTA em fonte máxima requerem execução nativa para o público dos canais escolhidos. |
| P2 | G02 | Permissões adicionais confirmadas em APKs legados. Verificar necessidade e alcance no manifesto do candidato. |
| P2 | B05/B06, A04/A05/A10 | Riscos de alteração por comando obsoleto ou entrada incompatível e ambiguidades de identidade na UI. Priorize B05 se H06 reproduzir efeito no exercício efetivo. |
| P2 | Desempenho nativo D07/RD01/F07, CI F08 e suíte F06 | Foto local favorável com timeout inicial. Coletar evidência no candidato, em volume realista sintético, e na execução do workflow do SHA. |
| P3 | A09/A11/B08/F09 | Dívida técnica localizada: manter paridade, alinhar critérios, medir retenção e reduzir recortes conforme os fluxos forem alterados. |

Decisões de produto pendentes incluem alvo inicial de distribuição, builds anteriores cobertos e regra para vínculo B04 incerto; permitir ou desambiguar homônimas no mesmo objetivo; filtro histórico por texto da época ou ID; avanço da sequência por esforço interrompido e comportamento ao mover/arquivar/restaurar a última ficha; retenção da revisão pendente; e política de backup/transferência do sistema a refletir nos textos públicos. A validação em aparelho pode encerrar vários itens E/RE sem mudança de código.

## Ordem para fechar a publicação

1. Identificar origens realmente distribuídas e o canal do candidato. Verificar metadados/assinatura e política de versão. Vincular evidência de CI ao SHA e investigar F06 se os timeouts voltarem.
2. Executar H01–H04 em builds autônomos com dados descartáveis. Interromper avanço para loja se houver perda, duplicação, incompatibilidade de atualização ou falha de retomada.
3. Resolver a política de backup G01, executar H13 e obter decisão de produto sobre legado B04/B03. Executar métodos, mudanças durante treino, finalização, atualização de ficha, histórico e acessibilidade em H05–H11.
4. Medir H12 e registrar ressalvas de desempenho por aparelho. Tratar B05/A04 primeiro se o teste revelar aplicação indevida. Planejar os demais itens pela incidência observada.
5. Conferir a versão final contra a lista da plataforma escolhida e reaplicar a decisão de prontidão com evidência do mesmo candidato.

O parecer vale para a revisão indicada. A auditoria gerou os dois documentos e saídas ignoradas de verificação. Código, testes, configuração e bancos do aplicativo permaneceram intactos. Nenhum build remoto, envio a loja, commit ou push foi feito.
