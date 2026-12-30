# Anilhô · Auditoria 06 — Cobertura e qualidade dos testes

## Resumo executivo

**Parecer: manter a suíte Node como base e complementar os fluxos críticos em camadas.** Os 108 testes passaram em três execuções. A suíte protege transações, isolamento por ocorrência, dados incompatíveis e revisão da ficha com SQLite real de desktop. O relatório de cobertura padrão do Node contabilizou somente o código dos testes e do adaptador. A confiança em persistência nativa, retomada offline e interações da tela continua dependendo de validação em build instalado.

As primeiras entregas recomendadas são verificar atualização e reabertura offline de um APK com dados sintéticos, fixar a semântica de restauração e sequência em testes de domínio e automatizar a ligação entre o registro de uma série e a recuperação do erro na interface.

## Metodologia e inventário

Base `6a9f59d`, árvore inicialmente limpa, Windows/PowerShell, Node 22.21.0, npm 11.6.2 e SQLite do Node 3.50.4. Foram considerados AGENTS, especificação, os nove relatórios anteriores, os scripts de benchmark, os testes, as configurações e os caminhos de produção associados. A leitura dos relatórios distingue evidência histórica de verificação nesta etapa. Os testes e experimentos usaram dados sintéticos.

| Arquivo | Casos | Escopo e isolamento |
| --- | ---: | --- |
| [skip.cjs](../../tests/skip.cjs) | 62 | `node:test` + `node:assert/strict`. Integração de domínio/SQL em `:memory:`, migrações, validação, falhas injetadas e testes de `Operations`. Alguns cenários recriam o adaptador sobre a mesma conexão para verificar releitura. |
| [regression.cjs](../../tests/regression.cjs) | 46 | Integração com `fixture.db` sob `anilho-test-*` exclusivo por caso, fechamento/reabertura real, testes de funções, relógio simulado e fragmentos de interface. `t.after` fecha o banco e remove a pasta. |
| [sqlite.cjs](../../tests/sqlite.cjs) | 0 | Adaptador comum com `DatabaseSync`, transpilação em memória, mapa manual de imports, AsyncStorage simulado e ganchos antes da escrita, antes/depois do commit e antes da confirmação. |
| [benchmarks](benchmarks/) | 0 na suíte | Dois scripts avulsos de desempenho. Evidência de escala nos relatórios 04 e 04.01. |

Casos parametrizados contam separadamente. Cada fixture instancia sua API e sua fila. Há reutilização de estado intencional dentro de cenários integrados e isolamento entre os dois arquivos pelo runner. A suíte usa o sequenciamento comum de casos no arquivo. A simulação de relógio altera o contexto do processo e deve ser considerada antes de habilitar concorrência dentro dele. A estrutura é suficiente para a integração de domínio atual. Os dois arquivos longos, com catálogos de cenários heterogêneos, já dificultam descobrir onde uma regra está protegida.

`package.json` oferece `start` e `typecheck`. O comando de regressão é explícito, pois os nomes atuais não seguem a convenção de descoberta automática. `tsconfig.json` estende o Expo em modo estrito. Não há script npm de teste, cobertura ou lint, configuração de Jest, E2E ou workflow versionado. `eas.json` contém perfil de distribuição interna Android APK. Há remoto `origin`; a execução de CI no provedor não foi verificada.

## Execuções

| Execução | Casos | Passaram | Falhas / cancelados / ignorados / TODO | Duração do runner | Parede |
| --- | ---: | ---: | --- | ---: | ---: |
| 1 | 108 | 108 | 0 / 0 / 0 / 0 | 8,491 s | 8,557 s |
| 2 | 108 | 108 | 0 / 0 / 0 / 0 | 11,508 s | 11,575 s |
| 3 | 108 | 108 | 0 / 0 / 0 / 0 | 10,162 s | 10,315 s |

Comando das três execuções: `node --test tests/skip.cjs tests/regression.cjs`. Mediana de 10,162 s e amplitude de 3,017 s. Houve carga concorrente de verificação e empacotamento, logo a série serve para verificar estabilidade funcional e dar ordem de grandeza do tempo. A comparação não atribui a variação a casos específicos. As execuções separadas passaram com 62 e 46 casos. A inspeção antes/depois não apontou novos diretórios `anilho-*` persistentes atribuíveis à suíte. Esse teste não cobre abandono de pasta após interrupção forçada do runner.

- `npm run typecheck` passou.
- `npx expo export --platform all --output-dir .expo-export` passou com Metro em modo offline e dependências já presentes. Produziu bundles Hermes de iOS e Android. O export é uma verificação de empacotamento. A execução do aplicativo e de sua ponte nativa exige build instalado.
- `node --test --experimental-test-coverage tests/skip.cjs tests/regression.cjs` passou com 108 casos em 31,598 s sob carga concorrente.

## Cobertura de código

| Arquivo exibido pelo Node | Linhas | Branches | Funções |
| --- | ---: | ---: | ---: |
| `tests/regression.cjs` | 100,00% | 99,65% | 95,77% |
| `tests/skip.cjs` | 100,00% | 100,00% | 97,66% |
| `tests/sqlite.cjs` | 100,00% | 100,00% | 100,00% |
| Agregado do relatório nativo, restrito a esses três arquivos | 100,00% | 99,81% | 96,79% |

O Node 22 tem restrições no relatório para cobertura com source maps e para inclusão de arquivos que não entraram no grafo. Nesta configuração, até os módulos TS carregados por `require` direto ficaram fora da tabela. `storage`, `persisted`, `planEditor` e `planChanges` são transpilados como CommonJS e avaliados com `new Function` sem identidade de arquivo-fonte para o relatório. A renderização de `PlanReview` e `RestTimer`, o recorte do gráfico e os recortes de foco passam por stubs ou execução de texto. [Node 22 · coleta de cobertura](https://nodejs.org/download/release/v22.21.0/docs/api/test.html#collecting-code-coverage)

| Módulo de produção | Evidência qualitativa | Linhas / funções / branches |
| --- | --- | --- |
| `storage.ts`, `persisted.ts` | Muitas transações e validadores executados. Abertura nativa, fonte legada real e combinações de versões antigas ficam fora do ambiente. | Indisponível |
| `workout.ts`, `planEditor.ts`, `planChanges.ts` | Regras de treino, metas e revisão exercitadas. Conversão de carga, normalização e limites têm lacunas de asserção. | Indisponível |
| `operations.ts`, `draftWrites.ts`, `progress.ts`, `restClock.ts`, `reorderWindow.ts` | Módulos carregados diretamente com asserções de estado, tempo, cancelamento e resultados. | Indisponível |
| `App.tsx`, `ui.tsx`, `PlanReview.tsx`, `RestTimer.tsx`, `ExerciseHistoryChart.tsx` | Fragmentos executados ou JSX simulado. Ciclo de vida, interações e composição da árvore React Native ficam sem medição. | Indisponível |
| `index.ts`, `ProgressViews.tsx`, `ReorderList.tsx`, `CadenceGuide.tsx`, `theme.ts` | Presentes no app ou no empacotamento. Sem execução representativa desses módulos na suíte. | Indisponível |

Porcentagem de código executado informa passagem por instruções. Proteção funcional exige que a asserção diferencie resultado válido e regressão, inclusive estados após reabrir. Antes de estipular percentuais, validar a instrumentação com um TS conhecido, um TSX renderizado e um arquivo deliberadamente não carregado. Exigir mapeamento de linhas para o fonte e publicar o denominador por camada.

## Matriz funcional

**Adequada** indica proteção automatizada do contrato central da camada testada. **Parcial** indica cenários centrais protegidos com lacunas relevantes. **Insuficiente** indica execução indireta ou centrada em casos vizinhos. **Sem cobertura** indica ausência de teste pertinente. **Nativa** indica que a evidência decisiva depende de build ou aparelho. S = `tests/skip.cjs`, R = `tests/regression.cjs`. Os números referem-se à linha inicial dos casos.

| Funcionalidade | Classificação | Evidência e lacuna |
| --- | --- | --- |
| Primeira abertura offline | Nativa | S:59 e R:600 demonstram bootstrap de SQLite simulado e carga inicial. Instalação limpa, fontes e navegação inicial em modo avião pendentes. |
| Cadastro e edição de objetivos | Parcial | R:123,912 criam objetivo e renomeiam com dados vinculados. Vazio e descoberta do CTA carecem de contrato próprio. |
| Cadastro, edição e duplicação de fichas | Parcial | S:289,785,986, R:1013. Cópia e independência protegidas. Editor completo, destino e perdas ao sair pendentes. |
| Arquivamento e restauração | Insuficiente | S:289,478,599,880 e R:600,912,985. Bloqueios e erros têm proteção. Lote de restauradas com colisão, posição e objetivo ausente sem cenário dedicado. |
| Biblioteca de exercícios | Parcial | R:761 protege busca sem acento e prioridade. Cadastro local, reclassificação e duplicatas não têm contrato dedicado. |
| Sequência automática | Parcial | R:221,778 e S:74 testam sugestão e sessão sem execução. Arquivar/restaurar e atribuição retroativa B04 ficam abertas. |
| Início e retomada | Parcial | S:74,911 e R:75,600. Persistência coberta. Encerramento real do processo e modo avião pendentes. |
| Registro de séries | Adequada | R:1053 e S:848 testam conclusão fora de ordem, duplicidade, progresso e commit com confirmação perdida. O gesto e a edição na tela são nativos. |
| Carga em branco e zero | Adequada | R:221 e S:1005, mais caso V de R, verificam distinção em execução e importação. |
| Conversão e decimais | Insuficiente | Valores em gramas em S:571 e R:221. Falta tabela de vírgula/ponto, precisão, limites, inválidos e ida/volta. |
| Drop set | Adequada | S:143 e R:411,862 cobrem etapa, interrupção e retomada. |
| Rest-pause | Adequada | S:143 e R:298,862 cobrem etapas, referência e bloqueios. |
| Super slow | Adequada | S:143,594–734 e R:862 cobrem método e cadência inválida. Guia em aparelho pendente. |
| Circuitos | Adequada | S:134,190,452 e R:862 conferem estações, voltas, fila e bloqueios. |
| Cronômetro de descanso | Parcial | R:625,645,823 e S:74 cobrem prazo, pausa, vencimento e retomada simulada. Suspensão do SO, vibração e anúncio exigem aparelho. |
| Substituição de exercícios | Adequada | R:490,1013 e S:116,207,289 validam isolamento, atomicidade, origem e referência. Seleção, Voltar e limpeza do texto digitado exigem testes de tela. |
| Inclusão e remoção de exercícios | Adequada | R:1013 e S:190,571 cobrem repetição, falha transacional e identidade. |
| Inclusão e remoção de séries | Adequada | S:520 e R:956,1053 verificam fallback, fila, identidade e rollback. |
| Desfazer operações | Parcial | R:426,956 verifica restauração e renumeração. Ação temporária, foco e expiração sem teste de interação. |
| Exercícios pulados | Adequada | S:74–163 e R:389–442,777–815. Inclui revisão, reabertura, bloqueios e descarte. |
| Reordenação | Parcial | S:164,190,452 e R:761 verificam persistência, blocos e janela. Arraste, seleção e retorno não executados. |
| Observações | Adequada | S:207,244 e R:298 cobrem associação, troca, referência, empates e ausência de texto. |
| Orientações permanentes | Adequada | S:264,289,333 cobrem cópia, migração e métodos. Leitura expandida exige aparelho. |
| Finalização parcial e completa | Adequada | R:221,389,518,778 e S:848 sustentam métricas, revisão, descarte e confirmação perdida. |
| Atualização opcional da ficha | Adequada | S:355–587 e R:135,985, mais A03. Conflitos, metas, atomicidade e prévia. Retorno do detalhe ainda precisa de teste de tela. |
| Histórico | Adequada | R:537,563,912 e S:74,623 cobrem páginas, empate, filtros, detalhe e isolamento. Retorno visual separado. |
| Calendário | Parcial | R:331,351,377 cobre dias pulados, mistos e fronteiras locais. Navegação, estados visuais e mudança de fuso em aparelho pendentes. |
| Estatísticas | Parcial | R:221,351,537 cobre período, métricas e paridade. Interface, filtros sobrepostos e escala fora dos casos completos. |
| Gráficos de evolução | Parcial | R:209,221 valida pontos de carga, repetições e volume em função recortada. Seleção, virtualização e acessibilidade SVG pendentes. |
| Recordes pessoais | Adequada | R:443,472,518,1053 testa empate, recuo de relógio, melhor marca e paridade entre telas no modelo. |
| Recuperação de erros | Parcial | S:745–922 e R:692,956 cobrem rollback, recibo, retry de leitura e estado obsoleto. Botões, Voltar Android e encerramento do processo ainda exigem evidência. |
| Acessibilidade | Nativa | R:816,1093,1153 protege texto falado e pedidos de foco. TalkBack, VoiceOver, contenção de painel, escala e alvos exigem aparelho. |

## Banco de dados e persistência

| Aspecto | Proteção e limites |
| --- | --- |
| Esquema v21 e saltos | Bootstrap 0→21 percorre as migrações com dados vazios ou importados. S:16 ancora v11/v12, S:74,164,264,440 ancora v16/v17/v19/v20, R:75 ancora v12/v15 com arquivo real e retomada após falha induzida. Fixtures tardias de S removem colunas de banco novo. A suíte não mantém amostras de cada versão publicada nem cobertura individual com dados representativos para v1–10, v13–14 e v18. |
| Integridade referencial | Verificações `foreign_key_check` e `integrity_check` em S:55 e R:63. IDs lógicos, valores extremos e duplicatas que não são barradas pelo esquema exigem oráculos de domínio adicionais. |
| Transações / rollback | S:394,828 e R:956,1013 injetam falhas intermediárias e verificam estado anterior, ordem, restauração e atomicidade. R:75 interrompe migração entre versões e em escrita escolhida. Processos mortos durante WAL/commit são outro caso. |
| Concorrência | S:427,785,807,880 e R:666,721,1053 verificam fila, toques duplicados, cancelamento e leitura obsoleta em uma API. A execução síncrona das instruções do adaptador reduz a variedade de interleavings da ponte. |
| Confirmação perdida | S:807,848,868,880 exercita falha antes e depois do commit e indisponibilidade da consulta do recibo. Protege a forma do resultado e a não repetição. O recibo é temporário por conexão. Reabrir banco e reencontrar domínio é uma garantia distinta de consultar o recibo na mesma conexão. |
| Dados incompatíveis e serializados | Oito casos B02 e sete A03 em S. Fotografias das tabelas, recusas e isolamento, com lote legado esparso, referência, rascunho e cadência. R:912 combina fontes. Reset nativo do storage, falha de I/O e avisos da interface não são reproduzidos. |
| Rascunho e importação | S:16,923,970–1049 e R:75,666,692 protegem texto em edição, escopo, interrupção e rollback. O stub devolve sempre o valor injetado. A abertura real via AsyncStorage e a investigação do caso B03 permanecem separadas. |
| Sessão ativa, descanso e histórico | R:75 e S:74,164,264 comparam preservação após saltos. S:440 protege ausência de referência histórica. Falta atualizar um build instalado e consultar a sessão e o histórico após reiniciar em modo avião. |

O SQL executa em SQLite real com `BEGIN/COMMIT/ROLLBACK`. O adaptador transforma `lastInsertRowid`, simula abertura e mantém `closeAsync` vazio. No arquivo de teste, a fixture controla o fechamento. Banco em memória tem regras de journal diferentes de um arquivo aberto em WAL. Produção abre `anilho.db`, ativa WAL/FKs e usa fila e `withTransactionAsync`. O SQLite do SO/Expo, a ponte assíncrona, permissões, locks entre conexões, recuperação do journal e encerramento do processo não são substituídos por um teste com `DatabaseSync`. A própria documentação do Expo descreve a interação entre `withTransactionAsync` e consultas concorrentes. A fila de Anilhô reduz essa superfície e merece um teste com o app instalado. [Código de abertura e fila](../../src/storage.ts#L68) · [Adaptador](../../tests/sqlite.cjs#L15) · [Expo SQLite SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/)

## Rastreabilidade das auditorias anteriores

**Nativo** indica o que resta verificar em build instalado. Quando a regra é de domínio, a coluna final concentra a extensão automatizada. Os identificadores D desta matriz pertencem à auditoria de desempenho, independentes das decisões de produto D1–D6.

| ID | Problema original e situação atual | Regressão e adequação | Nativo e extensão recomendada |
| --- | --- | --- | --- |
| A01 | Versão de trabalho irrecuperável pelo HEAD. Baseline versionada, árvore limpa no início da auditoria. | Sem caso aplicável. Git é a evidência. | Nenhum. Rodar verificações em checkout limpo. |
| A02 | Falha bloqueava navegação. Operações recuperáveis e recibo implementados. | S:745–922 e R:692,956, proteção forte da fila e parcial da tela. | Voltar, cancelar sem perder texto, falha persistente e retomada. RNTL para ligação dos comandos. |
| A03 | JSON externo aceitava formato incompatível. Validadores implantados. | S:923–1049 e R:912, proteção forte com diversas classes e snapshots. | Identificação de avisos, retorno e fonte real do legado. |
| A04 | Editar série relia sessão inteira e resultado era ambíguo. D06 otimizou persistência e hidratação em caminhos quentes. | R:956,1053, proteção de estado/IDs. Sem orçamento de trabalho na edição. | Teclado e latência. Verificar conflito entre operações e cardinalidade em carga sintética. |
| A05 | Homônimas no mesmo destino ficavam indistinguíveis. Há validações de escopo e nomes disponíveis para cópia/restauração. | R:1013, parcial. Falta matriz do destino e sufixo na restauração. | Escolha visual em objetivos distintos. Teste de nomes normalizados e colisões. |
| A06 | Estado acoplado de edição e navegação. Mitigado por Operations, rascunhos e coordenação de foco. | S:745,785,911 e R:666,1153, parcial. | Cancelar com edição, voltar de painéis e recuperar dados confirmados. |
| A07 | Consultas periódicas liam relatório global. D01 otimizou páginas/períodos. | R:537,563, boa paridade funcional. Sem guarda de custo. | Alternar filtros rapidamente e medir no aparelho. Teste de escopo de leitura. |
| A08 | Interface e persistência não exercitadas em conjunto. Lacuna permanece. | R:135,823,1093,1153 simula partes. Insuficiente para contrato de tela. | E2E offline e RNTL do registro com confirmação perdida. |
| A09 | Representações paralelas de série/atividade. Exposição residual de manutenção. | R:221,862,1053, parcial por cenários. | Conferir projeções concordantes em treino e detalhe. Matriz pequena de estados e métodos. |
| A10 | Identidade do objetivo histórico dependia do texto. A identidade por ID coexiste com snapshots e migração retroativa. | R:912,949 cobre renomear, proteção indireta. B04 permanece. | Renomear com sessão ativa. Cobrir objetivo removido/movido e recorte histórico. |
| A11 | Especificação misturava proposta e entrega. O texto ainda tem proposta de divisões e calendário futuro junto de regras entregues. | Sem teste aplicável. | Nenhum. Conferir documentação de aceite com o fluxo entregue. |
| A12 | Loader conhece grafo de imports manualmente. Ainda presente em `sqlite.cjs`. | O uso acusa algumas dependências ausentes durante execução. Proteção limitada a caminhos acionados. | Nenhum. Validar loader e rastreabilidade de cobertura. |
| B01 | Rascunho incompatível bloqueava 12→13. Correção versionada. | S:16 e R:75,912, adequada no adaptador. | Atualizar APK com rascunho alheio; comparar após reabrir. |
| B02 | Cadência inválida impedia abertura geral. Isolamento e bloqueio seletivo implementados. | S:599–734 e R:600,912, adequada em banco. | Aviso identificável e sessão inválida ainda ativa. Cobrir abertura e cancelamento na tela. |
| B03 | Importação pode ser ignorada definitivamente pelo fluxo automático. A03 valida e preserva a origem. Reprocessamento posterior permanece em aberto. | S:970,1005,1033 e R:912, adequados para lote e rollback testados, insuficientes para matriz do fluxo original. | Atualizar de build legado real com dados parciais. Exercitar chave ausente/inválida e banco já inicializado. |
| B04 | Migração atribui sequência a objetivo atual em vez do objetivo histórico. Risco segue registrado. | R:75,221,778 cobre migração e sequência sem esse oráculo. | Ver recomendação F03. Sem dependência nativa para reproduzir a regra. |
| B05 | Gravação atrasada pode atingir ocorrência substituída. Nota valida identidade efetiva. Risco nos demais comandos segue registrado. | S:207 e R:490,1013 protegem troca, parcial para edição atrasada. | Testar digitação que cruza troca e confirmar destino por identidade efetiva. |
| B06 | Esquema protege de forma parcial identidade lógica e domínio numérico. Validação local tem alcance delimitado. | S:55,553 e R:63,1053, parcial. | Sem dependência inicial. Tabela de limites e integridade após rejeição. |
| B07 | Estatísticas curtas pagavam custo global. D01 limitou consultas por período. | R:537,563, boa paridade e proteção parcial de volume de trabalho. | Medir período curto com histórico grande. |
| B08 | Referências antigas acumulam JSON. D11 limpa novos descartáveis e preserva casos relevantes. | R:735, adequada para retenção seletiva. | Nenhum para regra. Auditar volume em manutenção futura. |
| C01 | Observação anterior vinha da ocorrência errada. Corrigido. | R:298, cinco variantes com método, empate, vazia e interrompida. Adequada. | Ver expansão do texto e troca. |
| C02 | Dia só com pulados contava frequência. Corrigido. | R:331–388, adequada para domínio e respaldada por mutação. | Testar mudança de fuso e seleção de dia. |
| C03 | Última pendência disponível não abria a revisão. Corrigido. | R:389,411,426 verifica decisão, descanso e desfazer. Parcial na ligação com tela. | Concluir e ver revisão abrir mantendo sessão. |
| C04 | Relógio regressivo fazia recorde anunciado sumir. Corrigido. | R:443 e 472, adequada para ordem e consistência. | Conferir aviso visual/falado e detalhe após reabrir. |
| C05 | Comando de descarte aceitava pulados. Corrigido. | R:777–815, adequada para rejeição e sessão vazia legítima. | Conferir confirmação, cancelamento e histórico. |
| C06 | Prazo vencido sem zero visível. Corrigido. | R:823, parcial pela renderização simulada. | Bloquear/desbloquear e observar zero no compacto e painel. |
| D01 | Histórico e estatísticas globais. Consultas paginadas e por período. | R:537,563, adequada na paridade e parcial para custo. | Alternar filtros e rolar. Medir consultas com IDs dispersos. |
| D02 | Referência histórica cara no caminho crítico. Busca limitada por consulta direcionada. | R:490 e 298, boa proteção semântica. | Reabrir e substituir com histórico grande. Conferir tempo e preenchimento. |
| D03 | Conclusão carregava marcas em excesso. Consulta otimizada. | R:472,443, adequada para recorde. | Medir conclusão com histórico longo e verificar aviso. |
| D04 | Finalização agregava marcas antigas dentro da escrita. Otimizada. | R:518,221, S:848, adequada para resultado e recuperação. | Testar resposta da finalização com histórico longo. |
| D05 | Bootstrap hidratava fichas e agregados em excesso. Carga adiada. | R:600, boa proteção da API. | Primeira abertura e retomada offline em APK. |
| D06 | Sessão extensa relida a cada alteração. Hidratação e escritas em lote otimizadas. | R:956,1013,1053 e benchmark 04. Adequada para invariantes, parcial em escala. | Latência e duplo toque durante rolagem. |
| D07 | Histórico individual montava tudo. Listas virtualizadas, consulta ainda traz o período. | R:209,221, adequado para pontos amostrados e insuficiente para renderização. | Fluidez, janela, toque no ponto e leitor. |
| D08 | Timer atualizava a tela várias vezes por segundo. Isolado e orientado a prazo. | R:625,645,823, boa proteção de tempo. | App suspenso, retomada e encerramento. |
| D09 | Rascunho gravava ficha inteira a cada mudança. Coalescência incorporada. | R:666,692, adequada para fila e falha. | Digitar, voltar e matar o processo durante a edição. |
| D10 | Consultas antigas mantinham estado e recursos. Cancelamento aplicado. | R:563,721, S:764,911, adequada para cancelamento lógico. | Navegação rápida, desmontagem e retenção de memória. |
| D11 | Referências cresciam com o histórico. Limpeza seletiva. | R:735, S:427,499, adequada para preservação e conflito. | Aplicar revisão a partir de resumo offline. |
| D12 | Catálogo e reordenação montavam tudo. Índice e janelas adicionados. | R:761 protege busca e limites. Parcial para interação. | Arrastar, rolar fora da janela e mover com leitor. |
| RD01 | Página fica mais cara quando IDs ficam dispersos por data. Risco registrado em 04.01. | R:563 protege paridade, benchmark histórico explora custo. Sem limite permanente. | Medir aparelho representativo e separar contagem de trabalho de latência. |
| E01 | Rodapé em descanso perdia contexto. Contexto visível junto ao registro, RE03 ainda pendente em escala alta. | R:823 e 1153 indiretos. | Teste do contexto/CTA e aparelho compacto. |
| E02 | Foco assistivo dependia do padrão. Coordenação RE02 implementada. | R:1093,1153, parcial com mocks. | Contenção, ordem e retorno em TalkBack e VoiceOver. |
| E03 | Entradas de objetivo vazio e exercício pouco explícitas. CTAs adicionados. | R:123,761 só dados/busca. Insuficiente. | Tarefas de descoberta e RNTL para estado vazio/sem resultados. |
| E04 | Finalização parcial escondida. Atalho implementado. | R:389–442, domínio e decisão. Sem ligação com botão. | Abrir, cancelar e confirmar com teclado/pulados. |
| E05 | Revisão vinha pré-selecionada. Seleção vazia e comparação RE01. | R:135 protege estado fornecido e comparação. Parcial para inicialização real e retorno. | Exercitar fluxo de seleção, detalhes e aplicar apenas o escolhido. |
| E06 | Meta, registro e referência competiam. Rótulos revistos. | R:221,490 dado correto. Insuficiente para apresentação. | Consultar vírgula, branco, zero e substituição com leitor. |
| E07 | Campo de meta pouco distinguível. Bordas, unidade e validação expostas. | R:135 e S:394 testam metas. Sem contrato de foco e erro do campo. | Fonte alta e contraste na academia. RNTL para erro e rótulo. |
| E08 | Detalhe de circuito em alvo pequeno. Pressable declarado com mínimo de 48. | S:452 e R:761, indiretos. | Medir alvo, abrir detalhe sem mover e validar setas. |
| E09 | Volta da prévia perdia lista. Retorno explícito, complementado em RE04. | R:563 protege filtros/páginas. Sem teste direto da posição/foco. | Voltar por X, navegação e sistema com item fora do topo. |
| E10 | Anúncios e desfazer transitórios. Duração verbalizada e coordenação implementadas. | R:816,1093,1153, parcial. | Escutar uma fala por evento e acionar Desfazer antes do prazo. |
| E11 | Timer recolhido pouco legível. Escala alterada. | R:823 verifica zero/estado, sem layout. | Luz, escala, espaço e leitura de relance. |
| RE01 | Prévia perdeu comparação. Antes/Depois recompostos por ocorrência. | R:135, adequada para resultado combinado. Navegação e eventos simulados. | Revisão em fonte alta, alterar meta, abrir detalhe e voltar. |
| RE02 | Transições centrais dependiam do foco do SO. Pedidos coordenados adicionados. | R:1093,1153, parcial. Host de foco simulado. | Leitor nativo com teclado, pausa e recuperação. |
| RE03 | Texto e campos perdiam área útil em escala alta. Alteração estrutural parcial. | Sem regressão direta. R:823 e RE02 somente adjacentes. | A/I-03-02, nome longo, teclado e CTA no compacto. |
| RE04 | Volta da consulta perdia posição e acionador. Seletor corrigido em `6a9f59d`, mantém lista montada e usa alvo por ID. | Sem teste do seletor. R:1093 verifica mecanismo genérico. | A/I-04-01, X/Voltar, rolagem e foco com fallback. |

Sínteses históricas consultadas: [01](01_ARQUITETURA_E_QUALIDADE.md), [02](02_BANCO_DE_DADOS.md), [02.01](02_01_REGRESSAO_ESTABILIZACAO.md), [03](03_REGRAS_DE_NEGOCIO.md), [04](04_DESEMPENHO_E_RECURSOS.md), [04.01](04_01_REGRESSAO_DESEMPENHO.md), [05](05_USABILIDADE_EXPERIENCIA_ACESSIBILIDADE.md), [05.01](05_01_VALIDACAO_USABILIDADE.md), [05.02](05_02_VALIDACAO_RE03_RE04.md).

## Qualidade e sensibilidade a regressões

- Os melhores casos verificam conteúdo relido, estabilidade de ID, snapshots antes/depois, efeitos em outras ocorrências e histórico. A02, A03, B02 e os rollbacks em R:956 colocam asserções dos dois lados da falha. Casos que apenas executam a operação, como o par arquivar/restaurar em S:306–307, recebem confiança das asserções posteriores sobre orientação. Isso não verifica nome e posição por si só.
- Repetir cadência inválida em S e no cenário I de R tem valor por combinar outras fontes no segundo caso. As duas fixtures repetem criação e preparação de treino, com nomes curtos de cenários (`F`, `I`, `N`, `X`, `S`), configuração via SQL e casos longos. Separar domínios quando houver alterações e conservar o cenário integrado reduz diagnóstico e duplicação sem perder a interação entre recursos.
- Textos e nomes de funções delimitam recortes de código em R:209,1093,1153. Alterar a estrutura mantendo o comportamento pode quebrar o teste. Substituir a ligação de estado/eventos em `App.tsx` pode deixar o recorte verde mesmo com a tela quebrada. R:16 e 823 simulam JSX/hooks e verificam texto/props. Esses stubs deixam de reproduzir efeitos, atualizações e gestos reais.
- Relógio fixo e timers controlados evitam depender da velocidade em R. Várias fixtures de S usam relógio real com descanso ativo. Pausas extremas do processo e diferenças de fuso são uma possibilidade, sem instabilidade vista nas três rodadas. O ensaio `TZ=America/New_York` com filtro `C02|C04|D08` passou com 6 casos, em 0,885 s do runner. Falta caso que atravesse efetivamente a troca de horário de verão.
- As falhas por correspondência de SQL têm boa localização transacional. Refatorações de query podem mudar o ponto de injeção. Conservar um marcador verificável de que a falha ocorreu no estágio pretendido e conferir estado após reabrir.

### Mutações controladas

Cada variante rodou a suíte completa em cópia temporária com `src`, `tests`, `App.tsx` e metadados mínimos de módulo, usando as dependências já presentes. Cada modificação foi isolada.

| Alteração | Resultado | Interpretação |
| --- | --- | --- |
| `calendarFrequency` soma 1 quando o dia tem sessão sem execução | 3 falhas, R:331,351,377 | C02 detecta a regressão em dados integrados e na fronteira local. |
| `addSet` deixa de conferir `expectedLastId` | 1 falha, R:1053 | Há oráculo para o toque duplicado na persistência. O debounce de tela é outra camada. |
| `restorePlan` retorna sem efetuar a operação | 2 falhas, R:912 e S:289 | A suíte detecta restauração ausente e a perda dos respectivos contratos de cadência/orientação. |
| `restorePlan` usa o nome original diretamente e ignora `availableName` | 108 passaram, 0 falhas | A alteração elimina a resolução de colisões. A suíte detecta a ausência da restauração inteira, mas deixa passar essa regressão específica. |

A leitura direta de JSON de `NODE_V8_COVERAGE` registrou scripts com URL para os três arquivos de teste e 22 entradas sem URL no conjunto coletado. Não forneceu associação verificável de linhas TS/TSX por arquivo. A captura foi removida após inspeção.

## Interface e ponta a ponta

O projeto declara Expo `~58.1.5`, React Native `0.88.2`, React `19.3.0` e TypeScript `~6.0.3`. Nenhuma ferramenta abaixo foi instalada ou validada por execução nesta etapa.

| Ferramenta | Compatibilidade e utilidade | Custo e limite |
| --- | --- | --- |
| Jest com `jest-expo` | Expo documenta Jest 30 com preset do SDK 58. Pode rodar no Windows e transformar TS/TSX. Manter `tsc` para checagem de tipos e delimitar tipos globais dos testes. | Baixo a médio. Preset simula módulos nativos. Usar em conjunto com RNTL para interações. [Expo](https://docs.expo.dev/develop/unit-testing/) |
| React Native Testing Library | Renderiza árvore React para eventos, papéis, rótulos e estado. Selecionar a versão indicada pelo preset do SDK e confirmar resolução de peers com React 19.3 antes de incorporar. Anilhô usa navegação em `App.tsx`, sem depender dos helpers de Expo Router. | Médio. Mocks de storage/AppState e foco com escopo controlado. Útil para salvar série, Voltar de revisão e estados de erro. Sem ponte nativa ou leitor real. [Expo](https://docs.expo.dev/develop/unit-testing/) · [RNTL](https://callstack.github.io/react-native-testing-library/) |
| Maestro | Interage com app instalado por sua árvore acessível, sem acoplamento ao compilador TS ou à versão interna do React. Android é o primeiro alvo viável no Windows com SDK/emulador e ferramenta compatível. iOS exige simulador macOS ou serviço de execução. | Médio. APK com bundle local e dados isolados, seletores estáveis e espera por estados. Usar cenário pequeno. Modo avião e atualização podem exigir preparação externa ao fluxo. [Maestro](https://docs.maestro.dev/get-started/quickstart) · [Expo Workflows](https://docs.expo.dev/eas/workflows/examples/e2e-tests/) |
| Detox | A matriz oficial lista RN 0.77–0.84 na New Architecture. RN 0.88.2 está fora da faixa afirmada. Integração Expo é comunitária. Exigiria prova de compatibilidade e builds nativos específicos, com Xcode para iOS. | Alto. Sincronização com o app é atrativa para conjuntos maiores, mas a instalação e manutenção nativas são desproporcionais ao piloto. [Detox](https://wix.github.io/Detox/docs/introduction/environment-setup/) |

Piloto de interface: registro em um toque com metas preenchidas, ativação e desativação de ações durante gravação, perda de confirmação seguida de leitura segura, seleção da revisão preservada ao voltar e retorno da consulta do candidato com a mesma lista. Piloto E2E Android: primeira abertura com rede desativada, criação de objetivo/ficha, conclusão em descanso, encerramento e retomada, finalização parcial e conferência no histórico. Ensaio de atualização separado: instalar versão anterior com fixture sintética, atualizar sem limpar dados e conferir sessão, descanso, histórico e rascunho. Em Android/iOS, validar manualmente leitor, escala alta, teclado, anúncios e áreas de toque.

## Achados

| ID · prioridade · categoria | Evidência e teste existente | Regressão e impacto | Recomendação · complexidade · aceite |
| --- | --- | --- | --- |
| F01 · P1 · Persistência nativa de atualização e retomada | [Abertura e migrações](../../src/storage.ts#L68), [adaptador](../../tests/sqlite.cjs#L15), M12/M15 em R:75 e D05 em R:600. Sem upgrade de app instalado nesta etapa. | App pode abrir com falha após upgrade, ou perder treino/descanso confirmado ao reabrir offline. | APK de teste com atualização sintética, primeira abertura e retomada offline. Média. Aceite: preservar estado, contagens, rascunho e histórico em dois caminhos, upgrade e instalação limpa. |
| F02 · P1 · Contrato de registro e recuperação na tela | [App](../../App.tsx), [Operations](../../src/operations.ts), A02 em S:745–922 e recorte R:1153. | Um callback pode repetir escrita ou perder entradas mesmo com controlador correto. | Piloto RNTL sobre eventos e estado resultante. Média. Aceite: toque concorrente gera um comando, falha mantém entradas, retry repete só leitura e reabertura mostra uma conclusão. |
| F03 · P1 · Arquivo/restauração e sequência | [Regra de nome](../../src/storage.ts#L863), [restauração](../../src/storage.ts#L884), S:306,880 e R:221,1013. Os 108 casos passaram após remover só a resolução do nome restaurado. B04 tem risco residual. | Nome colide no destino ou sugestão aponta ficha errada após arquivar, restaurar ou mover objetivo. | Casos SQL dedicados. Baixa a média. Aceite: preservar ID e posição, conferir sufixos e fallback sem objetivo, sequência entre fichas ativas e regra explícita para migração de sessão antiga. |
| F04 · P2 · Cobertura sem fontes de produção | [Loader](../../tests/sqlite.cjs#L5) e [recortes](../../tests/regression.cjs#L209). Tabela nativa só inclui testes. | Indicador pode aparentar cobertura alta mesmo com módulo crítico fora do denominador. | Provar instrumentação mapeada por camada. Média. Aceite: TS/TSX com linhas/funções/branches demonstráveis, zeros ou exclusões explícitas com motivo, teste do mapeamento. |
| F05 · P2 · Validação de cargas, entrada e limites | [Conversão](../../src/workout.ts#L342), S:1005 e R:221. Distinção nulo/zero bem protegida, entradas-limite pouco delimitadas. | Carga decimal vira outro valor, arredondamento diverge ou domínio aceita valor inválido. | Tabela pequena para conversão, apresentação e persistência. Baixa. Aceite: equivalência vírgula/ponto, entradas inválidas, fronteiras e ida/volta mantêm a unidade e a distinção zero/nulo. |
| F06 · P2 · Acessibilidade e retornos de tela | [Seletor](../../App.tsx#L1481), [testes de foco](../../tests/regression.cjs#L1093), RE03 e RE04. | Voltar perde candidato ou foco, teclado e fonte alta ocultam exercício/CTA. | RNTL com eventos de retorno e roteiro em aparelhos reais. Média. Aceite: item, filtro, rolagem e foco recuperados, alvo alternativo quando removido e ação acessível em escala alta. |
| F07 · P2 · Regressão de desempenho sem guarda reproduzível em CI | [Paginação](../../src/storage.ts#L1644), R:537,563 e benchmarks 04.01. | IDs dispersos e aumento do histórico tornam consulta lenta com resultado funcional correto. | Isolar consulta com dados dispersos e verificar escopo/volume. Média. Aceite: mesma paridade funcional, critério estrutural automatizado e referência de latência no aparelho. |
| F08 · P2 · Comandos de qualidade dependem de execução manual | [Scripts](../../package.json#L6), [perfil EAS](../../eas.json). Typecheck e export executáveis, sem workflow versionado. | Mudança pula regressão ou só falha no empacotamento na publicação. | Scripts npm e checagem básica por atualização de branch. Baixa. Aceite: checkout limpo executa suite e typecheck, falha retorna código distinto de zero e log identifica caso. |
| F09 · P3 · Custo de manutenção de fixtures e recortes | [R:16](../../tests/regression.cjs#L16), [R:1153](../../tests/regression.cjs#L1153), [S:59](../../tests/skip.cjs#L59). | Mudança estrutural quebra testes sem alterar resultado, ou recorte fica verde com evento desconectado. | Evolução incremental por área, nomes explícitos, fixtures pequenas e render real para fluxos escolhidos. Média. Aceite: remover dependência de offsets de texto nos casos migrados e preservar detecção das regressões confirmadas. |

Não foi confirmado um achado P0 nesta etapa. A possibilidade de regressão grave em atualização e recuperação nativa justifica P1. A evidência atual é uma lacuna de garantia, sem reprodução de perda concreta de dados no binário.

## Estratégia e ordem de implementação

1. **P1 · F01 e F03.** Executar primeiro o roteiro de atualização e primeira abertura em APK e incluir os casos de restauração e sequência na suíte Node. Priorizar fixtures a partir das versões realmente distribuídas, com histórico, ficha sem objetivo e sessão com descanso. Validar preservação com reabertura e checks de integridade.
2. **P1 · F02.** Introduzir Jest/RNTL em poucos casos de interface. Manter a suíte SQLite, pois os testes de tela com stubs protegem um contrato diferente. Usar erros sintéticos determinísticos para os caminhos de retry.
3. **P2 · F08.** Adotar `npm test` chamando os dois arquivos explicitamente e comando de regressão por filtro com IDs estáveis. Para GitHub, se o remoto e o fluxo permitirem, uma única job de Node fixado, `npm ci`, teste e typecheck por pull request/branch principal. Usar lockfile para cache e registrar TAP em falhas, sem retries que disfarcem instabilidade. Export Android/iOS antes de publicar e checklist de build instalado nas mudanças que afetam dados e treino.
4. **P2 · F04, F05, F06 e F07.** Testar instrumentação antes de adicionar comando de cobertura como critério. Usar exigências por fluxo crítico e baselines verificáveis. Acrescentar tabela de entradas numéricas e um piloto Maestro em Android. Tratar medições de desempenho como comparação controlada, deixando limites temporais fora da job rápida até haver estabilidade suficiente.
5. **P3 · F09.** Melhorar nomes e organização ao tocar cada área. Considerar lint depois das verificações básicas se houver regra de higiene concreta que o typecheck e a suíte não capturem.

Critérios mínimos proporcionais: suíte e tipagem verdes no ambiente fixado, export verde antes da publicação, regra crítica alterada com oráculo de dados persistidos e aceite em aparelho para migração, offline, descanso, foco e escala quando afetados. Este relatório não configura automação.

## Limitações e parecer final

A auditoria mede execução no Windows com dados sintéticos. Os timings não extrapolam para aparelhos. O export é evidência de empacotamento. As versões documentadas das ferramentas de UI/E2E ainda exigem prova de resolução de peers ou de execução, conforme a ferramenta escolhida. Não houve ensaio de TalkBack/VoiceOver, de instalação e atualização nativas ou de morte do processo no meio de uma escrita. Os ensaios controlados avaliam casos pontuais, sem estimar uma taxa geral de detecção.

**Aprovado com ressalvas para a camada automatizada de domínio e SQLite de desktop.** Os testes existentes devem permanecer como base da regressão. O aceite de atualização e retomada offline em build instalado, a proteção de restauração/nomes e o contrato de registro e recuperação na interface são as próximas prioridades.

## Acompanhamento do F03 · Arquivamento, restauração e sequência

### Diagnóstico antes da ampliação

| Área | Proteção anterior | Lacuna |
| --- | --- | --- |
| Arquivar e restaurar | [Orientação](../../tests/skip.cjs#L289), [cadência inválida](../../tests/skip.cjs#L599), [recuperação de operações](../../tests/skip.cjs#L880) e [carga inicial](../../tests/regression.cjs#L600). | Faltavam asserções conjuntas para listagens ativa e arquivada, ID, posição reservada, objetivo e conteúdo após reabrir. O bloqueio com treino em andamento não tinha caso dedicado com ficha válida e conferência do estado persistido. |
| Duplicar e resolver conflitos | [Cópia no fluxo de orientação](../../tests/skip.cjs#L289), [recuperação após duplicar](../../tests/skip.cjs#L785) e [homônimas](../../tests/regression.cjs#L1013). | Faltavam uma cópia bem-sucedida a partir do arquivo com histórico e asserções de nomes exatos para colisões, sufixos e escopos da restauração. |
| Ordem e sequência | [Sugestão após execução](../../tests/regression.cjs#L221), [sessão sem execução](../../tests/regression.cjs#L778) e [migração em arquivo](../../tests/regression.cjs#L75). | Faltava cruzar ordem e sugestão com arquivamento, restauração e mudança de objetivo. A migração v14 com vínculo histórico divergente não tinha reprodução automatizada. |
| Histórico e recordes | [Página de histórico com arquivamento](../../tests/regression.cjs#L563) e testes de métricas após finalização. | Faltavam comparações antes/depois de arquivar, restaurar, duplicar e reabrir com uma ficha que já tinha sessões. |

### Cenários adicionados

- O [ciclo da ficha](../../tests/regression.cjs#L1240) verifica listagens, bloqueio durante a sessão ativa, reordenação entre fichas ativas com posição arquivada reservada, restauração e novo arquivamento. Compara ID, objetivo, exercícios, metas, circuito, drop set, rest-pause, cadência, orientações e histórico, incluindo estatísticas, recordes e série histórica por exercício.
- A [matriz de nomes](../../tests/regression.cjs#L1301) verifica o nome original livre, os sufixos “(restaurada)”, “(restaurada 2)” e “(restaurada 4)”, diferenças de caixa, espaços externos, Unicode canonicamente equivalente, nomes longos, homônimas em objetivos distintos e colisões sem objetivo. A fixture com vínculo órfão valida o retorno sem objetivo e a resolução do nome no novo destino.
- A [duplicação e os rollbacks](../../tests/regression.cjs#L1353) verificam novo ID, nome “A (cópia 3)”, novos IDs de ocorrência, vínculos da prescrição, edição independente e histórico associado à original. Falhas antes do commit de arquivar, restaurar e duplicar preservam os estados relidos e as linhas das tabelas da ficha.
- A [sequência automática](../../tests/regression.cjs#L1429) cobre próxima e última executada arquivadas, objetivo sem fichas ativas, retorno de uma ficha intermediária com nome alterado, objetivos independentes, mudança de objetivo, sessão sem esforço e migração v13→v14 com e sem divergência histórica.
- Os casos reaproveitam o adaptador em `tests/sqlite.cjs` e a fixture de arquivo SQLite de `tests/regression.cjs`. Cada cenário usa um banco sintético isolado e verifica `integrity_check` e `foreign_key_check`. Os fluxos de persistência reabrem a conexão antes de conferir o estado. Foram modificados `tests/regression.cjs` e este acompanhamento.

### Resultados e eficácia

| Execução | Resultado |
| --- | --- |
| Suíte completa antes da alteração | 108 passaram, 0 falhas |
| `node --test --test-name-pattern=F03 tests/skip.cjs tests/regression.cjs` | 20 casos F03 passaram, 0 falhas. O TAP contabiliza também `tests/skip.cjs` como subteste de arquivo, totalizando 21. |
| `node --test tests/skip.cjs tests/regression.cjs` | 128 passaram, 0 falhas |
| `npm run typecheck` | Passou |
| Mesma execução filtrada com mutação em cópia temporária | 9 falhas de nome, 11 casos F03 passaram e o subteste de arquivo passou. |

A mutação substituiu apenas a chamada a `availableName` em `restorePlan` por `plan.name`. Sete casos da matriz falharam, além do retorno sem objetivo e da restauração no meio da sequência. Por exemplo, a ficha ficou com “A” quando o resultado esperado era “A (restaurada 4)”. Na auditoria, a mesma alteração passou pelos 108 testes. A cópia temporária foi removida depois da execução.

Os primeiros ensaios expuseram erros de preparação e expectativa do teste. A fixture passou a usar as chaves reais da cadência, o cenário de recorde ganhou uma marca anterior e a comparação da cópia passou a conferir explicitamente seus novos vínculos internos. A execução final com o código de produção íntegro ficou verde.

### Limitações, B04 e parecer

- A validação e o campo de nome consultados não definem comprimento máximo. O teste protege a preservação de um nome longo com o sufixo completo. A referência a objetivo indisponível é simulada desativando a FK somente para preparar o banco órfão, pois o esquema atual impede a exclusão normal de um objetivo vinculado.
- O [B04](02_BANCO_DE_DADOS.md#b04--p1--confirmado--sequência-retroativa-atribuída-ao-objetivo-errado) continua reproduzível. Na fixture v13, uma sessão com texto histórico “Base” recebe na migração o ID do objetivo atual “Outro”. A próxima sugestão de “Outro” passa da ficha 1 para a 3. O teste caracteriza o defeito conhecido. A política para vínculos legados incertos continua sem decisão. Tratar B04 separadamente, com decisão de produto sobre vínculo desconhecido, casos de objetivo removido e renomeado, e avaliação de proveniência para bancos já migrados.
- A evidência vem de SQLite de desktop com dados sintéticos. Atualização em APK, modo avião, encerramento do processo e a ponte nativa do Expo ficam fora desta execução.
- **F03 apto para encerramento na camada automatizada.** A suíte detecta a regressão de nomes e cobre os contratos atuais de arquivo, restauração e sequência. O B04 permanece aberto como risco de migração legado.

## Acompanhamento F02 · Registro e recuperação na interface

### Diagnóstico e compatibilidade

A suíte Node/SQLite já exercitava o A02 na fila, nas transações e no coordenador. Faltava verificar o contrato entre os controles do treino e essas operações. Uma edição válida dispara um ajuste persistente a cada alteração e a conclusão dispara um comando distinto. O piloto confere essas chamadas, os bloqueios e as transições visíveis.

O lockfile mantém Expo 58.1.5 (SDK 58), React 19.3.0, React Native 0.88.2 e TypeScript 6.0.3. A validação usou Node 22.21.0 e npm 11.6.2. O SDK recomenda Jest 30 e indica `jest-expo ~58.0.18` no manifesto local. O Jest 30 aceita Node 22 e requer TypeScript 5.4 ou superior para seus tipos. [Referência do SDK 58](https://docs.expo.dev/versions/v58.0.0/), [guia de testes do Expo](https://docs.expo.dev/develop/unit-testing/), [compatibilidade do Jest 30](https://jestjs.io/docs/upgrading-to-jest30#compatibility).

| Dependência de desenvolvimento | Versão | Motivo |
| --- | --- | --- |
| `jest`, `@jest/globals` | 30.5.2 | Executor recomendado pelo Expo e tipos por importação explícita nos testes. |
| `jest-expo` | 58.0.18 | Preset publicado para o SDK 58. |
| `@react-native/jest-preset` | 0.88.2 | Peer do preset Expo, alinhado ao React Native instalado. |
| `@testing-library/react-native` | 14.2.0 | API assíncrona de interação e consultas semânticas. Os peers aceitam React ≥19, React Native ≥0.78 e Jest ≥29. |
| `test-renderer` | 1.3.0 | Peer do RNTL e versão usada pelo preset Expo. O reconciliador 0.34.0 aceita React 19.3.0. |
| `babel-jest` | 30.5.2 | Fixado na raiz para resolver o conflito de instalação estrita entre os transformadores do Jest 30 e do preset RN, que ainda depende do 29. |

As versões foram conferidas no registro npm e instaladas com `--strict-peer-deps`. O preset Expo usa o transformador 30. A configuração aplica a mesma transformação aos ícones `.mjs` do Lucide. O conjunto de versões das dependências de produção do lockfile permaneceu igual. [Instalação e renderizador do RNTL](https://oss.callstack.com/react-native-testing-library/docs/start/quick-start#installation).

### Cenários e evidências

- `npm run test:ui` executa apenas arquivos `tests/ui/**/*.test.tsx`. As duas suítes renderizam o App real e mantêm o coordenador Operations, os componentes e a navegação em execução. A fixture compartilhada fornece uma sessão de duas séries e simula a fronteira de persistência.
- Registro (4 casos) cobre edição de carga e reps com vírgula e ponto, carga convertida em gramas pelo parser de produção, conclusão em um toque com valores preenchidos e toques concorrentes com gravação pendente. As asserções verificam as chamadas de ajuste e a chamada única de conclusão, o botão desabilitado, o progresso e a próxima série.
- Recuperação (7 casos) cobre rejeição antes da confirmação com preservação dos campos, retry da leitura de referências após a retomada e recuperação de falha no feedback após gravar, inclusive quando a primeira recarga falha. O alerta da leitura de referências oferece **Tentar novamente**. A falha da recarga após registrar oferece **Recarregar dados**. Ambos os caminhos conferem as contagens de escrita e leitura.
- A recuperação também cobre verificação de confirmação inicialmente indisponível, confirmação posterior do registro, verificação de rollback com retomada da edição e desmontagem seguida de remontagem com apenas uma série concluída.
- Mutações temporárias verificaram a sensibilidade do piloto. Remover o bloqueio de operação ativa produziu duas chamadas de gravação. Classificar a consulta de referências como escrita removeu a opção de retry e fez o caso correspondente falhar. Os arquivos de produção foram restaurados.

### Validação do F02

| Comando | Resultado |
| --- | --- |
| `npm run test:ui` | 11 de 11 passaram em três execuções consecutivas. A terceira usou `--detectOpenHandles` e encerrou sem recursos abertos reportados. |
| `node --test tests/skip.cjs tests/regression.cjs` | 130 de 130 passaram. |
| `npm run typecheck` | Passou, incluindo os testes de interface. |
| `npx expo export --platform all --output-dir .expo-export` | Gerou os bundles Hermes para Android e iOS. O ambiente emitiu avisos de configuração de cor no terminal. |
| `npm ls --all` | Passou sem conflitos de peers reportados. |

### Limites e parecer

Os mocks simulam SQLite, preferências, fontes e pontos nativos de apresentação. A conversão usa `parseSet` e a confirmação incerta usa a classe `UnconfirmedWrite` real. O processo transacional e o recibo continuam cobertos pela suíte Node/SQLite. A remontagem reaproveita a fixture em memória e verifica a releitura pela tela.

O piloto atende ao escopo automatizado do F02. A validação em build instalado ainda deve conferir o teclado decimal, os alertas, o toque rápido e a retomada em modo avião após encerrar o processo, incluindo um treino com descanso ativo. Em uma ampliação, priorize o percurso nativo de retomada e mantenha a matriz numérica ampliada no F05.

## Acompanhamento F01 · Persistência nativa de atualização e retomada

**P1 · Aberto para homologação nativa.** O [relatório F01](06_01_F01_PERSISTENCIA_NATIVA.md) registra o APK local 0.1.1 (código 2), candidato a origem v12, e o roteiro de atualização para v21, instalação limpa e recuperação offline em alvos isolados. A distribuição do APK e a compatibilidade com um destino ainda precisam ser confirmadas.

Dois testes em arquivo cobrem v12 e v20 com histórico paginado, rascunho válido e prazo de descanso em duas aberturas após a migração. O caso v20 também verifica rollback do DDL. Tipos, exportação Android/iOS e 130 testes passaram. O B04 permanece aberto para vínculos de objetivo retroativos. Faltam os resultados de upgrade, primeira abertura e interrupção de processo em build instalado.

## Correção B04

A caracterização F03 agora exige `objectiveId` nulo ao migrar sessões da v13 e preserva a atribuição já gravada na fixture que simula a v14 publicada. O teste da v13 falhou antes da correção ao encontrar IDs copiados da ficha atual. Após remover o preenchimento retroativo, passou com os mesmos dados sintéticos.

As fixtures cobrem transferência, renomeação, exclusão, desvínculo, reutilização e coincidência de nomes. Conferem IDs, contagens, histórico, sequência independente com duas fichas no destino, retomada de sessão ativa com prazo de descanso, finalização posterior e captura do vínculo em sessão moderna. Também verificam rollback do DDL, reaberturas, `PRAGMA integrity_check` e `PRAGMA foreign_key_check`. A suíte mantém a cobertura de arquivamento, restauração, duplicação e sessões sem execução.

| Verificação | Resultado |
| --- | --- |
| `node --test --test-name-pattern=B04 tests/skip.cjs tests/regression.cjs` | 2 casos B04 passaram. |
| `node --test --test-name-pattern=F03 tests/skip.cjs tests/regression.cjs` | 20 casos F03 passaram. |
| `node --test tests/skip.cjs tests/regression.cjs` | 130 testes passaram. |
| `npm run typecheck` | Passou. |
| `npx expo export --platform all --output-dir .expo-export` | Bundles Android e iOS gerados. |

O risco residual está nos bancos que já receberam IDs retroativos pela versão publicada. Esses IDs podem continuar influenciando a sequência, pois o banco não permite distingui-los com segurança dos vínculos legítimos. A homologação nativa do F01 segue pendente para instalação limpa e upgrade com dados sintéticos em modo avião, incluindo sessão ativa com descanso, encerramento do processo, reabertura e conferência da sugestão por objetivo. [Decisão e diagnóstico B04](02_BANCO_DE_DADOS.md#b04--p1--confirmado--sequência-retroativa-atribuída-ao-objetivo-errado) · [Roteiro nativo F01](06_01_F01_PERSISTENCIA_NATIVA.md)

## Acompanhamento F08 · Automação das verificações de qualidade

O `package.json` oferecia `start`, `typecheck` e `test:ui`. A verificação de tipos usa o `tsconfig.json` do Expo com `strict`. O lockfile v3 já contém todas as dependências necessárias. O Node 22.21.0 atende ao mínimo do projeto e às faixas das dependências Expo e React Native. Os dois arquivos `.cjs` usam o Node Test Runner e `node:sqlite`. `tests/sqlite.cjs` adapta as chamadas de persistência para a suíte. O Jest usa o preset `jest-expo` e seleciona apenas `tests/ui/**/*.test.tsx`. Assim, cada executor roda seus próprios casos.

`origin/HEAD` aponta para `origin/main`. O repositório ainda não tinha workflow versionado. O perfil EAS `preview` atende ao build interno e segue como um fluxo separado. A regra `.expo-export*/` do `.gitignore` já cobre o diretório de saída, e `.cache/` cobre os arquivos temporários usados na validação.

| Comando | Responsabilidade |
| --- | --- |
| `npm run typecheck` | Verifica tipos com `tsc --noEmit`. |
| `npm run test:node` | Executa `node --test tests/skip.cjs tests/regression.cjs`. |
| `npm run test:ui` | Executa o Jest em série com `--runInBand`. |
| `npm run test:regression` | Executa a suíte Node inteira, incluindo casos sem identificador nos dois arquivos. |
| `npm test` | Executa Node e Jest uma vez cada. |
| `npm run check` | Executa typecheck seguido de `npm test`. |
| `npm run check:export` | Chama o CLI do Expo instalado no projeto e exporta Android e iOS em `.expo-export`. |
| `npm run check:release` | Executa `check` seguido de `check:export`. |

Para restringir a suíte Node, passe o identificador no filtro nativo antes dos arquivos. Para F02, selecione os dois arquivos do piloto pelo nome.

```sh
node --test --test-name-pattern=A02 tests/skip.cjs tests/regression.cjs
node --test --test-name-pattern=A03 tests/skip.cjs tests/regression.cjs
node --test --test-name-pattern=B04 tests/skip.cjs tests/regression.cjs
node --test --test-name-pattern=F01 tests/skip.cjs tests/regression.cjs
node --test --test-name-pattern=F03 tests/skip.cjs tests/regression.cjs
npm run test:ui -- workout-registration workout-recovery
```

Os recortes passaram com 10 casos A02, 7 A03, 2 B04, 2 F01, 20 F03 e 11 de interface no F02. A contagem dos recortes Node considera os nomes dos casos, pois o relatório também pode listar um arquivo sem correspondências como subteste. Um mesmo caso pode pertencer a mais de um recorte.

O workflow [Qualidade](../../.github/workflows/quality.yml) tem um job em `ubuntu-latest` com limite de 15 minutos. Usa `actions/checkout@v7.0.1` e `actions/setup-node@v7.2.0`, fixa o Node em 22.21.0, usa o hash do lockfile no cache do npm e instala com `npm ci`. A permissão é `contents: read`, com persistência das credenciais de checkout desativada. O cancelamento agrupa execuções pelo workflow, evento e referência. PRs destinados a `main` e pushes para `main` executam `check`. No disparo manual, a opção `release` executa `check:release` e inclui a exportação. [Sintaxe oficial do GitHub Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax) · [Checkout v7.0.1](https://github.com/actions/checkout/releases/tag/v7.0.1) · [Setup Node v7.2.0](https://github.com/actions/setup-node/releases/tag/v7.2.0)

### Validação local

Windows, Node 22.21.0 e npm 11.6.2, com as dependências já instaladas. Tempos de parede, em segundos.

| Execução | Node | Jest | Tempo | Resultado |
| --- | ---: | ---: | ---: | --- |
| `npm run test:node` | 130 | — | 10,77 s | Código 0 |
| `npm run test:ui` | — | 11 | 16,81 s | Código 0 |
| `npm run test:regression` | 130 | — | 10,08 s | Código 0 |
| `npm test` | 130 | 11 | 17,71 s | Código 0 |
| `npm run check` | 130 | 11 | 22,49 s | Tipos e testes passaram |
| `npm run check:export` | — | — | 25,24 s | Exportação passou |
| `npm run check:release` | 130 | 11 | 40,01 s | Tipos, testes e exportação passaram |

Os testes, fixtures, configuração Jest e lockfile foram preservados. Os comandos compostos chamam cada suíte uma vez, e o Expo gerou um bundle Hermes para cada plataforma. Em um manifesto temporário, cada etapa do `check:release` foi substituída individualmente por um comando que saía com código 23. O comando composto retornou 23 em todos os cenários e nenhuma etapa subsequente rodou. O YAML foi carregado pelo `js-yaml` já instalado e verificado localmente quanto a gatilhos, permissões, job, timeout e comandos.

### Primeira execução no GitHub

1. Após o push, abra **Actions → Qualidade**. Para um push direto em `main`, selecione a execução pelo SHA. Se a mudança estiver em uma branch, abra um PR para `main` e acompanhe pela aba **Checks** do PR.
2. Abra o job `quality`. Confira a versão do Node, a execução de `npm ci` e o resultado de `npm run check`, com 130 casos Node e 11 de interface para esta revisão. A primeira execução pode preencher o cache.
3. Quando o workflow estiver em `main`, use **Run workflow** e marque a opção de exportação. Confira `npm run check:release` e os dois bundles nos logs.

**Parecer.** F08 implementado e validado localmente no Windows. A primeira execução no GitHub ainda precisa confirmar a instalação limpa, o cache, os gatilhos e a execução em Ubuntu. A exportação valida os bundles JavaScript. Os fluxos que dependem do dispositivo continuam sujeitos à validação em build instalado.

## Acompanhamento F05 · Validação de cargas, entradas e limites

### Diagnóstico

| Caminho | Contrato observado |
| --- | --- |
| [Domínio](../../src/workout.ts) | `validateSet` valida a sintaxe e o inteiro seguro. `parseSet` repete essa validação antes de converter kg em gramas por partes com `loadInGrams`. Aceita espaços externos, parte inteira obrigatória e até três casas após vírgula ou ponto. Carga vazia vira `null`, zero permanece numérico. Reps são inteiras positivas até 9.007.199.254.740.991. `formatKg` divide em quociente e resto, e `formatSet` omite a carga quando nula. |
| [Treino e editor](../../App.tsx) | A entrada digitada fica no rascunho visual. Só pares válidos disparam ajuste persistente. Confirmar valida de novo, destaca o campo inválido e mantém o texto. O limite visual do campo de carga ativo é 16 caracteres e o de reps é nove. A maior carga aceita pelo domínio, com três casas, precisa de 17 caracteres. O teclado e o truncamento são nativos. |
| [Metas e revisão](../../src/workout.ts), [prévia](../../src/planChanges.ts), [campos da revisão](../../src/PlanReview.tsx) | `planValidationIssue` reaproveita `validateSet` e restringe reps a nove dígitos em séries comuns e estações. A revisão tem uma verificação visual própria de comprimento e a prévia valida a ficha resultante. Reduções usam a validação geral no domínio, embora também tenham limite de nove dígitos no campo. A revisão aplica metas e mantém os valores executados no histórico. |
| [Persistência e referência anterior](../../src/storage.ts) | `savePlan` valida a ficha e `writePlanBlocks` grava metas e reduções convertidas. `saveSet` converte antes de gravar valores da série ou etapa. `applyLoad` recebe gramas e valida o inteiro seguro não negativo. `readSession` e `readPlans` releem os números do SQLite. `readPrevious` e `lastTraditionalSet` recuperam a última série tradicional aplicável. O histórico individual usa a biblioteca efetiva. |
| [Métricas](../../src/storage.ts), [gráfico](../../src/ExerciseHistoryChart.tsx) e [apresentação](../../src/progress.ts) | O SQL soma reps e gramas × reps nas bases e etapas executadas. O gráfico agrega séries tradicionais em JavaScript. `periodTotals` soma volumes preservando ausência quando todos são nulos. `volumeText` tem outra conversão para kg, com divisão em ponto flutuante e formatação localizada. |

### Matriz automatizada

| Classe | Entradas e resultados |
| --- | --- |
| Carga ausente e zero | `""` e espaços → NULL. `0` e `0.000` → 0 g. A apresentação distingue vazio de `0 kg`. |
| Carga válida | `10` e `00010` → 10.000 g. `10,5` e `10.5` → 10.500 g. `10,05` e `10.050` → 10.050 g. `10,125` e `10.125` → 10.125 g. |
| Precisão e fronteira | `0,001`, `0,010` e `0,100` → 1, 10 e 100 g. `1.005` com espaços externos → 1.005 g. `1,001` → 1.001 g. `9007199254740.990` e `9007199254740,991` → 9.007.199.254.740.990 e 9.007.199.254.740.991 g. |
| Carga recusada | Negativos, sinais, letras, unidades anexadas, caracteres especiais, separadores mistos ou repetidos, casas excedentes, decimais incompletos, notação científica, NaN, Infinity, espaços internos, limite excedido e sequência de mil dígitos 9. |
| Repetições | Aceita 1, 12, `007` com espaços externos, 999.999.999 e os dois últimos inteiros seguros. Recusa vazio, espaços sozinhos, zero, negativos, decimais, letras, sinal positivo, espaços internos, notação científica e 9.007.199.254.740.992. |

### Cenários e eficácia

- Seis casos Node, com tabelas de expectativas literais, cobrem validação, apresentação, ida e volta pelo SQLite, metas e histórico relidos, última conclusão fora da ordem numérica das séries, rejeição de gravações e tratamento de reduções. As rejeições conferem mensagens e estado persistido. O caso RE01 ganhou verificações de metas inválidas na prévia e na aplicação, mantendo ficha e histórico.
- Quatro casos Jest exercitam registro vazio e zero e correção de carga decimal incompleta ou reps zero. Conferem que a tentativa inválida preserva o texto e não dispara ajuste nem conclusão. Após correção há um ajuste e uma conclusão. Os dois casos existentes de vírgula e ponto continuam cobrindo a equivalência na tela.
- Os testes existentes de treino integrado, troca atômica, ordem de conclusão e métodos continuam cobrindo cópia de cargas em avulsas, troca com limpeza de cargas e métricas pelo substituto, circuitos e rest-pause. O novo cenário de drop acrescenta redução decimal de 10 g após uma base de 1.005 g e verifica 3.035 g·rep para cinco repetições.
- Em cópia isolada, retirar o preenchimento à direita da fração fez a matriz rejeitar o resultado mutado de 10.005 g para `10,5`, cujo esperado é 10.500 g. Cinco casos passaram e um falhou na cópia. O código de produção ficou intacto.

### Defeito observado, riscos e parecer

- `formatKg` preserva a carga individual até o último grama seguro. `volumeText` exibe 9.007.199.254.740.990 e 9.007.199.254.740.991 g como “9.007.199.254.740,99 kg”. A caracterização mantém os dois resultados reproduzíveis. Em correção separada, formatar volumes inteiros com quociente e resto e transformar a caracterização em regressão da precisão esperada.
- Mesmo com cargas e reps válidas individualmente, multiplicações e somas podem ultrapassar a faixa segura de `Number`. O volume no SQL usa ponto flutuante e o gráfico e os totais de período também podem perder precisão. Definir a representação de agregados e a política para extremos antes de alterar esses cálculos. A divergência entre o comprimento dos campos e a capacidade do domínio também merece decisão separada.
- SQLite de desktop e mocks de interface cobrem o contrato automatizado. Teclado decimal, limite de caracteres e retomada após encerramento em modo avião ainda dependem de build instalado.
- **Parecer.** O escopo de cobertura do F05 fica apto a encerramento. A precisão do volume extremo permanece como defeito de produção separado.

### Validação local

Windows, Node 22.21.0 e npm 11.6.2. Tempos de parede em segundos. Linha de base com 130 testes Node e 11 Jest. Com a ampliação, 136 Node e 15 Jest.

| Execução | Resultado | Tempo |
| --- | --- | ---: |
| `node --test --test-name-pattern=F05 tests/skip.cjs tests/regression.cjs` | 6 casos passaram. O TAP também conta o arquivo sem casos correspondentes. | 1,94 s |
| Mesmo recorte com `F05\|RE01` após reforçar a prévia | 7 casos passaram, além do subteste de arquivo. | 2,64 s |
| `npm run test:ui -- workout-registration -t F05 --testTimeout=30000` | 4 casos passaram. Duas execuções com o limite padrão de 5 s expiraram no primeiro caso. | 40,50 s |
| Primeira execução de `npm run check` | Tipos e 136 Node passaram. Jest teve 14 aprovações e um timeout de 5 s no primeiro teste de recuperação preexistente. | 144,27 s |
| Segunda execução de `npm run check` | Tipos e 136 Node passaram. O mesmo teste de recuperação voltou a atingir o timeout de 5 s. | 75,55 s |
| `npm run check:release` | Tipos, 136 Node e 15 Jest passaram com a configuração padrão. Expo exportou um bundle Hermes para Android e outro para iOS em `.expo-export`. | 131,74 s |

O Jest emitiu um aviso de colisão de nomes por um `package.json` em um diretório temporário preexistente do F08 sob `.cache`. O Expo emitiu avisos de configuração de cores do terminal. Os tempos locais variaram entre execuções.

## Acompanhamento da estabilização após o F05

### Diagnóstico

- **Timeout reproduzido.** A suíte original com `--no-cache` teve 14 aprovações e um timeout de 5 s no primeiro caso de recuperação. Com cache habilitado, os 15 passaram. O F05 também registrou o problema quando o primeiro caso selecionado pertencia ao arquivo de registro.
- **Inicialização do App e transformação tardia.** Em um recorte frio do primeiro caso de recuperação, a montagem inicial levou 5,48 s e a busca e o toque em **Retomar treino** somaram 23 ms. O caso expirou. O perfil de CPU estimou 17,23 s em pilhas do Babel fora da montagem e 2,85 s durante a montagem, com amostras também em resolução de módulos e operações de arquivo. O carregamento dos módulos da suíte antes de entrar no teste explica parte do tempo total. As transformações tardias do React Native durante o primeiro `render` concorriam pelo próprio limite do caso. Os tempos do perfil incluem o custo da instrumentação.
- **Colisão reproduzida.** O manifesto `.cache/f08-failure-55c1f0b3-8491-4688-8105-f79783c0f64d/package.json` mantém `name: "anilho"` e contém os scripts sintéticos que verificaram a propagação de falhas de `check:release` no F08. O `testMatch` restringia os arquivos executados, mas o Haste ainda indexava esse manifesto apesar do `.gitignore`.
- **Hipóteses sem confirmação.** A revisão com os guias do RNTL 14.2.0 encontrou as chamadas de `render`, `fireEvent` e `unmount` aguardadas. Os `findByRole` esperam transições observáveis. Os usos de `act` coordenam lotes intencionais de toques, respostas controladas e callbacks de alertas nativos. As promessas controladas vinham depois da montagem e podiam ficar sem resolução se uma asserção falhasse. Isso não explica o timeout reproduzido, que ocorreu na montagem. O cenário de treino usa descanso zero, reduz movimento e deixa a desmontagem final para a limpeza assíncrona automática do RNTL, registrada antes da restauração dos mocks. Não se estabeleceu vazamento de timer, dependência da ordem ou custo significativo da conversão e clonagem da pequena fixture como causa do timeout. A contribuição relativa da CPU e do armazenamento pode variar por máquina.

### Correções

- A fixture monta o App real no `beforeEach`. A primeira montagem pode custar mais de 5 s em cache frio. O gancho tem limite de 15 s, cerca de 2,7 vezes os 5,48 s medidos, para absorver variação de transformação e I/O observada entre rodadas. Os cenários continuam com o limite padrão de 5 s. A retomada na tela continua dentro do teste e os casos de remontagem aguardam a desmontagem antes de abrir uma nova instância.
- As gravações e leituras controladas são liberadas em `finally`, dentro de `act`, mesmo diante de falha em uma asserção intermediária. Cada teste cria suas próprias séries. Os casos e as asserções de dados, acesso e contagem de operações foram preservados.
- O Jest mantém a raiz do projeto, onde está `App.tsx`, e usa `modulePathIgnorePatterns` ancorado nela para excluir `.cache`, `.expo`, `.expo-export*`, `.metro-cache`, `build`, `coverage`, `dist` e `web-build`. A lista acompanha as saídas locais do `.gitignore`. O projeto também sobrescreve `passWithNoTests` do preset Expo para falhar se a descoberta ficar vazia. O manifesto temporário usado para reproduzir a colisão continua no disco.

### Linha de base e ensaios de diagnóstico

Medições no Windows com Node 22.21.0 e npm 11.6.2, com as dependências instaladas pelo projeto. A coluna Jest registra o tempo do executor. Parede inclui o comando e seu processo. Os tempos variaram com cache, I/O e instrumentação. As diferenças entre rodadas servem como referência local, sem atribuir todo o ganho à configuração do Haste.

| Execução antes da correção completa | Parede | Jest | Aprovados | Falhas / timeouts | Avisos |
| --- | ---: | ---: | ---: | ---: | --- |
| Suíte original com `--no-cache` | — | 127,42 s | 14/15 | 1 / 1 | Colisão |
| Suíte original com cache habilitado | 90,79 s | 65,19 s | 15/15 | 0 / 0 | Colisão |
| Primeiro caso de recuperação, frio e com perfil de CPU | 37,48 s | 33,39 s | 0/1 | 1 / 1 | Nenhum |
| Suíte fria com mock experimental de SVG | 34,26 s | 28,44 s | 14/15 | 1 / 1 | Nenhum |

O ensaio de SVG registrou 4,61 s na primeira montagem e ainda excedeu 5 s no primeiro caso. O mock experimental foi retirado. O ensaio com perfil e o de SVG já usavam o filtro de artefatos no Haste. Esses comandos encerraram sem aviso de recursos abertos e foram executados sem `--detectOpenHandles`.

### Validação após as correções

Tempos em segundos. Cada linha corresponde a uma execução. Os processos encerraram espontaneamente e nenhum log do Jest indicou recursos pendentes. A detecção dedicada usa `--detectOpenHandles` e tem custo próprio.

| Comando e rodada | Parede | Jest | Node | Interface | Falhas / timeouts | Avisos |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| `npm run test:ui -- --no-cache` com relatório JSON | 41,37 | 36,13 | — | 15/15 | 0 / 0 | Nenhum |
| `npm run test:ui` 1/5 | 40,00 | 36,58 | — | 15/15 | 0 / 0 | Nenhum |
| `npm run test:ui` 2/5 | 24,70 | 22,23 | — | 15/15 | 0 / 0 | Nenhum |
| `npm run test:ui` 3/5 | 30,89 | 26,62 | — | 15/15 | 0 / 0 | Nenhum |
| `npm run test:ui` 4/5 | 27,98 | 23,93 | — | 15/15 | 0 / 0 | Nenhum |
| `npm run test:ui` 5/5 | 29,19 | 24,98 | — | 15/15 | 0 / 0 | Nenhum |
| `npm run test:ui -- --detectOpenHandles` | 97,67 | 82,31 | — | 15/15 | 0 / 0 | Nenhum |
| `npm run test:ui -- workout-registration` | 22,03 | 17,09 | — | 8/8 | 0 / 0 | Nenhum |
| `npm run test:ui -- workout-recovery` | 20,97 | 17,07 | — | 7/7 | 0 / 0 | Nenhum |
| `npm run test:ui -- --randomize --seed=24680` com `CI=true` | 30,48 | 26,04 | — | 15/15 | 0 / 0 | Nenhum |
| `npm run check` 1/3 | 89,16 | 23,60 | 136/136 | 15/15 | 0 / 0 | APIs experimentais do Node |
| `npm run check` 2/3 | 68,25 | 13,23 | 136/136 | 15/15 | 0 / 0 | APIs experimentais do Node |
| `npm run check` 3/3 | 47,40 | 13,06 | 136/136 | 15/15 | 0 / 0 | APIs experimentais do Node |
| `npm run check:release` | 101,86 | 13,42 | 136/136 | 15/15 | 0 / 0 | APIs experimentais do Node e cores do terminal no Expo |

O tempo do Jest com cache frio caiu de 127,42 s para 36,13 s nas rodadas observadas. Na rodada corrigida, o primeiro caso de recuperação somou 5,89 s incluindo o gancho, seguido por casos de 0,25 a 0,68 s incluindo preparação. A separação do prazo de montagem permite completar esse primeiro caso com o mesmo limite de 5 s para as interações. As cinco rodadas consecutivas levaram de 24,70 a 40,00 s de parede, com mediana de 29,19 s.

No F05, os dois `check` com timeout levaram 144,27 s e 75,55 s. As três rodadas atuais passaram, incluindo a tipagem, entre 47,40 e 89,16 s. Os avisos do Node são de `node:sqlite` e `MockTimers`, ambos experimentais no Node fixado pelo projeto.

O `check:release` passou com tipagem e foi de 131,74 s no F05 a 101,86 s nesta rodada. O Metro registrou 25,72 s para iOS e 35,10 s para Android e gerou um arquivo Hermes `.hbc` para cada plataforma em `.expo-export`. O aviso do Expo registrou a precedência de `FORCE_COLOR` sobre `NO_COLOR`.

Após a exportação, `--listTests` selecionou somente os dois arquivos de interface, sem avisos. O tempo de parede de inicialização e descoberta, sem executar testes, foi 11,66 s com `--no-cache` e 2,27 s com cache habilitado. Um filtro sem correspondências confirmou a saída 1 por descoberta vazia em 5,11 s. Nenhum diretório `anilho-test-*` permaneceu no temporário do ambiente após a matriz. Os logs locais da matriz ficaram sob `.cache/stabilization-v1-*`.

### Ambiente, riscos residuais e parecer

- O manifesto, o lockfile e as versões instaladas conferem. A revisão local do workflow confirmou `ubuntu-latest`, Node 22.21.0, `npm ci` e os comandos de qualidade existentes. O filtro de caminhos foi conferido com raízes normalizadas de Windows e Ubuntu. WSL retornou acesso negado e o daemon Linux do Docker estava indisponível. A confirmação de instalação limpa e execução em Ubuntu continua pendente no GitHub Actions.
- O custo da primeira montagem continua sujeito a transformações a frio e carga de I/O. O detector procura recursos abertos que o Jest consegue rastrear. Os testes de leitura e gravação controladas têm liberação explícita das promessas. Retomada real em modo avião, teclado e encerramento de processo continuam sujeitos a testes em aparelho.
- **Parecer.** A estabilidade local permite iniciar o F04 com uma linha de base para comparar o impacto da instrumentação. A execução real do workflow em Ubuntu é a evidência pendente para o ambiente de CI.

## Acompanhamento F05 · Precisão na apresentação de volumes

### Causa e correção

A divisão de gramas por 1.000 antes da formatação podia arredondar a parte fracionária em ponto flutuante perto do limite seguro. Em [src/progress.ts](../../src/progress.ts), `volumeText` agora separa o resto em gramas e divide apenas a parte que é múltipla de 1.000. A parte inteira recebe o agrupamento pt-BR e o resto fornece até três dígitos após a vírgula, com zeros finais removidos. Valores fracionários e fora da faixa de inteiros seguros seguem pela formatação anterior.

| Entrada em gramas | Antes | Depois |
| ---: | --- | --- |
| 3.035 | 3,035 kg | 3,035 kg |
| 12.500.500 | 12.500,5 kg | 12.500,5 kg |
| 9.007.199.254.740.990 | 9.007.199.254.740,99 kg | 9.007.199.254.740,99 kg |
| 9.007.199.254.740.991 | 9.007.199.254.740,99 kg | 9.007.199.254.740,991 kg |

### Consumidores

- O histórico em `App.tsx` e o resumo em `ProgressViews.tsx` recebem o volume da sessão calculado no SQLite. Na comparação entre sessões, a tela calcula a diferença e passa a magnitude ao formatador. Os totais semanal e por período somam os relatórios em JavaScript. As telas tratam a ausência antes de formatar e exibem zero como volume registrado.
- `ExerciseHistoryChart` usa cargas e repetições do histórico tradicional para agregar o volume em JavaScript. Os rótulos do eixo usam o mínimo e o máximo dos pontos para carga e volume. As coordenadas intermediárias ficam no desenho e não passam por `volumeText`. O gráfico exclui cargas nulas da série de carga e volume e inclui cargas zero.
- `formatKg` formata cargas individuais e campos editáveis sem agrupamento nem unidade e devolve texto vazio para `null`. Seu contrato foi preservado, assim como o uso de `formatSet` nos detalhes e as regras de recordes pessoais.

### Regressão e validação local

Em [tests/regression.cjs](../../tests/regression.cjs), a caracterização histórica virou uma regressão para os dois últimos inteiros seguros. Duas novas tabelas cobrem valores comuns, sinal, agrupamento, precisão no limite e compatibilidade para entradas fracionárias e fora da faixa segura. As cinco verificações F05 anteriores de carga, repetições, persistência e reduções foram preservadas.

No Windows com Node 22.21.0 e npm 11.6.2, o recorte F05 com os testes atualizados falhou em dois casos antes da correção e passou nos oito depois. O TAP conta também o subteste de arquivo sem casos correspondentes.

O `npm run check` passou na verificação TypeScript e nos 153 testes da suíte completa (138 Node e 15 Jest, ante 136 Node e 15 Jest no acompanhamento anterior). Uma verificação complementar com as funções reais conferiu os rótulos dos pontos do gráfico com zero e os dois últimos inteiros seguros, além dos totais semanal e por período com volumes ausentes, zero e positivos. A renderização em aparelho não foi testada.

O `npm run check:release` também passou na tipagem e nos 153 testes. O Expo exportou um bundle Hermes para Android e outro para iOS em `.expo-export`. Os avisos foram das APIs experimentais do Node e da precedência de `FORCE_COLOR` sobre `NO_COLOR`.

### Riscos residuais

Multiplicações de carga por repetições e somas de volumes podem exceder `Number.MAX_SAFE_INTEGER` mesmo com entradas individuais válidas. As agregações em ponto flutuante no SQL e em JavaScript podem perder gramas antes da formatação. A apresentação só consegue preservar os dígitos do inteiro seguro que recebe. A representação dos agregados exige uma decisão separada.

## Acompanhamento F04 · Cobertura das fontes TypeScript

### Diagnóstico e escolha

No Windows com Node 22.21.0, `node --experimental-test-coverage --test --test-name-pattern=F05 tests/skip.cjs tests/regression.cjs` passou e listou só `regression.cjs`, `skip.cjs` e `sqlite.cjs`. Nem os módulos TS carregados com `require` apareceram nesse relatório. O carregador SQLite transpilava módulos inteiros com TypeScript, sem mapa associado ao código, e avaliava o JavaScript anônimo com `new Function`. O mesmo ocorria em duas fixtures TSX. Três outras fixtures compilavam apenas trechos de `App.tsx`, `src/ui.tsx` e `src/ExerciseHistoryChart.tsx`, com posições reiniciadas e dependências diferentes das de produção.

| Ferramenta | Avaliação |
| --- | --- |
| Cobertura nativa do Node | Tem baixo custo e oferece cobertura de linhas, funções e ramos V8. O resultado reproduzido em 22.21 omitiu os TS e exigiria mudanças no carregamento para fornecer scripts nomeados, além de inventário explícito para os arquivos ausentes. [Node 22](https://nodejs.org/docs/latest-v22.x/api/test.html#collecting-code-coverage) |
| c8 | Tem relatórios Istanbul, suporte a source maps e inclusão de arquivos com zero via `--all`. Ainda precisaria vincular os módulos avaliados dinamicamente à fonte e tratar os recortes. Os contadores V8 refletem intervalos de execução de JavaScript, inclusive após transformação. [c8](https://github.com/bcoe/c8) |
| Istanbul após a transpilação TS | Permite associar código executável e arquivos originais via source maps, mas pode contar ramos e instruções introduzidos pela transformação. Instrumentar a árvore original antes de executar o JavaScript evita essa dependência no Node. [istanbul-lib-instrument](https://github.com/istanbuljs/istanbuljs/tree/main/packages/istanbul-lib-instrument) |
| Jest com Babel | O preset Expo já transforma TS e TSX no Jest. O provedor Babel usa Istanbul e `collectCoverageFrom` prepara os arquivos não carregados. A exportação Expo continua no pipeline Metro/Hermes sem esses contadores. [Configuração do Jest](https://jestjs.io/docs/configuration#collectcoveragefrom-array) |

### Implementação e escopo

- **Node.** Um preload restrito ao comando de cobertura intercepta os carregamentos de produção usando `registerHooks`. `loadSource` usa a mesma instrumentação para os módulos inteiros executados pelas fixtures. O Istanbul lê TS/TSX e grava os intervalos da fonte antes de o Node remover tipos ou o TypeScript transpilar os módulos das fixtures. A avaliação de cada fábrica cria uma instância nova, mantendo o banco, as opções de falha, a fila de operações e as migrações por fixture. O cache guarda somente a fábrica compilada por arquivo e processo. Os workers escrevem seus contadores em diretório temporário por execução. O processo pai agrega por caminho absoluto e inclui o mapa zerado das fontes ausentes.
- **Jest.** O preset Expo mantém as transformações e os mocks existentes. A coleta explícita usa `babel` e os mapas do transformador. As exportações reais carregadas por `jest.requireActual` podem executar inicializadores. Uma chamada ao mock de `saveSet` cobre o ponto de chamada do App, enquanto o corpo de `src/storage.ts` fica descoberto no Jest.
- **Denominador.** Ambas as medições incluem `App.tsx`, `index.ts` e todos os `.ts` e `.tsx` de `src/` (20 arquivos nesta rodada). Declarações `.d.ts`, configurações, testes, recortes, scripts de medição, fixtures, mocks, dependências externas, arquivos nativos e ativos não são código de produção TS/TSX executável desse conjunto. `index.ts` aparece com zero nas duas suítes. `App.tsx`, `ui.tsx` e `ExerciseHistoryChart.tsx` têm mapa completo com zero no Node. O resultado dos recortes é válido como teste, mas sua execução textual isolada fica sem medição confiável. Os módulos inteiros desses três arquivos entram normalmente no Jest.
- **Dependências.** `istanbul-lib-coverage@3.2.2`, `istanbul-lib-instrument@6.0.3`, `istanbul-lib-report@3.0.1` e `istanbul-reports@3.2.0` passaram de transitivas do Jest a dependências de desenvolvimento diretas, sem versões ou pacotes adicionais na árvore resolvida.
- **Saídas.** `npm run coverage:node` e `npm run coverage:ui` geram resumo por arquivo, `index.html`, `coverage-final.json` e `lcov.info` em `coverage/node` e `coverage/ui`. `npm run coverage` executa os dois comandos. Os relatórios ficam fora do Git. Os números de cada relatório têm seu próprio denominador. Mesmo quando os mapas coincidem nesta revisão, a compatibilidade após mudanças nos transformadores não é garantida. Os relatórios ficam separados para preservar a leitura por camada, sem total consolidado.

### Evidência de mapeamento

O verificador confere os 20 caminhos originais, os limites dos intervalos de linhas e colunas e os contadores abaixo diretamente no JSON. O `else` implícito de um `if` pode ter contador sem posição própria. A métrica de ramos inclui alternativas de `if`, ternários e avaliação de operandos lógicos de acordo com o Istanbul. Ela não demonstra todas as combinações de condições.

O resumo do terminal aponta linhas descobertas. O HTML mostra as marcações sobre o código, inclusive funções e ramos pendentes. Para consultar os dados brutos, use `statementMap`, `fnMap` e `branchMap` com os respectivos contadores `s`, `f` e `b` do JSON. O LCOV fornece as entradas `DA`, `FNDA` e `BRDA` por arquivo.

| Fonte e ponto original | Completa | Restrita |
| --- | ---: | ---: |
| Node · `workout.ts:358` · função `parseSet` | 678 | 103 |
| Node · `workout.ts:351` · ramos de carga inválida e restante do fluxo (F05) | 57 / 1130 | 54 / 102 |
| Node · `progress.ts:20–21` · `volumeText` e ramos de inteiro seguro | 24 (5 / 19) | 24 (5 / 19) |
| Node · `storage.ts:1269` e `:1300` · função `saveSet` e instrução de atualização SQLite | 210 / 198 | 9 / 5 |
| Node · `storage.ts:390` · conferência do recibo após falha de transação (A02) | 36 | 0 |
| Node · `progress.ts:39` · função `calendarFrequency` | 4 | 0 |
| Node · `progress.ts:58` · função `weeklyTotals` | 0 | 0 |
| Jest · `App.tsx:2949` e `:2965` · função `submit` e chamada de conclusão (F02) | 18 / 15 | 1 / 1 |
| Jest · `App.tsx:2955` · feedback de entrada inválida (F02) | 2 | 0 |
| Jest · `storage.ts:1269` · função real `saveSet` | 0 | 0 |

Para repetir no terminal, salve os JSONs completos antes de gerar o recorte Node, que substitui `coverage/node`.

```text
npm run coverage
node -e "const fs=require('node:fs');fs.mkdirSync('.cache/f04',{recursive:true});fs.copyFileSync('coverage/node/coverage-final.json','.cache/f04/node-full.json')"
npm run coverage:node -- --test-name-pattern=F05
npm run coverage:ui -- --testNamePattern "conclui uma série pré-preenchida" --coverageDirectory .cache/f04/ui-one-tap
node tests/coverage-tools/verify.cjs .cache/f04/node-full.json coverage/node/coverage-final.json coverage/ui/coverage-final.json .cache/f04/ui-one-tap/coverage-final.json
```

### Resultados

Percentuais por suíte. O traço indica que o arquivo não tem itens naquela métrica, por exemplo funções em `index.ts`.

| Arquivo | Node linhas | Node funções | Node ramos | Node instruções | Jest linhas | Jest funções | Jest ramos | Jest instruções |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Total | 36,45 | 27,30 | 28,33 | 34,77 | 19,35 | 12,02 | 17,39 | 17,33 |
| `App.tsx` | 0 | 0 | 0 | 0 | 28,57 | 13,65 | 25,18 | 25,29 |
| `index.ts` | 0 | — | — | 0 | 0 | — | — | 0 |
| `CadenceGuide.tsx` | 0 | 0 | 0 | 0 | 7,40 | 0 | 0 | 6,25 |
| `ExerciseHistoryChart.tsx` | 0 | 0 | 0 | 0 | 4,65 | 0 | 0 | 3,70 |
| `PlanReview.tsx` | 69,69 | 44,82 | 60,39 | 56,32 | 1,51 | 0 | 0 | 1,14 |
| `ProgressViews.tsx` | 0 | 0 | 0 | 0 | 6,34 | 0 | 0 | 5,33 |
| `ReorderList.tsx` | 0 | 0 | 0 | 0 | 1,26 | 0 | 0 | 1,11 |
| `RestTimer.tsx` | 46,87 | 14,28 | 58,46 | 42,10 | 21,87 | 21,42 | 6,15 | 23,68 |
| `draftWrites.ts` | 100 | 100 | 100 | 100 | 0 | 0 | 0 | 0 |
| `operations.ts` | 100 | 100 | 87,50 | 97,87 | 86,11 | 50 | 62,50 | 76,59 |
| `persisted.ts` | 100 | 100 | 96,22 | 92,52 | 0 | 0 | 0 | 0 |
| `planChanges.ts` | 98,92 | 100 | 92,72 | 94,61 | 0 | 0 | 0 | 0 |
| `planEditor.ts` | 10,71 | 25 | 9,30 | 8,33 | 0 | 0 | 0 | 0 |
| `progress.ts` | 50 | 66,66 | 48,38 | 48 | 0 | 0 | 0 | 0 |
| `reorderWindow.ts` | 100 | 100 | 50 | 100 | 0 | 0 | 0 | 0 |
| `restClock.ts` | 100 | 100 | 95,45 | 100 | 0 | 0 | 0 | 0 |
| `storage.ts` | 92,67 | 91,56 | 80,99 | 89,63 | 1,64 | 0,40 | 0 | 1,33 |
| `theme.ts` | 0 | — | — | 0 | 100 | — | — | 100 |
| `ui.tsx` | 0 | 0 | 0 | 0 | 73,25 | 60,46 | 58,62 | 64,48 |
| `workout.ts` | 85,92 | 84,37 | 76,60 | 80,22 | 30,37 | 35,93 | 27,52 | 28,81 |

### Lacunas por impacto

1. **Treino ativo e retomada.** As interações exercitam registro e recuperação no F02. Cronômetro, navegação por etapas de métodos especiais e finalização parcial ainda têm caminhos de interface descobertos. A retomada real em modo avião e após encerramento depende de aparelho.
2. **Edição de ficha e revisão.** Resize de séries, configurações anteriores, reordenação e revisão no resumo têm pouca cobertura de interação. Falhas nesses caminhos podem perder metas ou alterar o próximo treino.
3. **Persistência e organização.** Priorizar os ramos descobertos de transações e comandos que mudam dados locais, inclusive classificação, duração de descanso de extras e operações de fichas. O F03 já protege arquivamento, restauração e sequência na camada SQLite.
4. **Histórico e progresso.** O gráfico real, o calendário renderizado e os totais semanais têm pouco exercício. Os testes de recortes e de agregação já existentes cobrem apenas parte desses caminhos.

### Execução e reprodutibilidade

Tempos de parede em uma sequência de execuções no Windows com Node 22.21.0 e npm 11.6.2. O Jest variou de 25,56 s a 74,98 s nos comandos completos com cobertura, incluindo transformação e geração dos relatórios. A soma de execuções isoladas com estados de cache diferentes não estima o tempo do comando conjunto.

| Comando | Parede | Testes aprovados |
| --- | ---: | ---: |
| `npm test` | 48,70 s | 138 Node e 15 Jest |
| `npm run check` | 38,21 s | 138 Node e 15 Jest, com tipagem |
| `npm run coverage:node` | 27,43 s | 138 Node |
| `npm run coverage:ui` | 80,82 s | 15 Jest |
| `npm run coverage` | 57,42 s | 138 Node e 15 Jest |
| `npm run check:release` | 147,31 s | 138 Node e 15 Jest, com tipagem e exportação |

Na comparação dos JSONs das rodadas isoladas com os do comando conjunto, mapas e contadores foram idênticos em ambas as suítes. HTML, JSON e LCOV foram recriados no diretório de cada suíte. Os comandos de cobertura terminaram sem timeouts ou avisos de recursos pendentes e não precisaram de retries nem prazos maiores no Jest. A automação rápida do F08 continua executando as verificações habituais.

O recorte F05 passou nos oito casos selecionados e o TAP contou também o arquivo sem casos correspondentes. O recorte Jest passou em um caso e pulou 14. O verificador passou com os dois recortes e os relatórios completos. O Expo exportou os bundles Hermes Android e iOS, e a busca por `__coverage__` nos dois bundles retornou zero ocorrências.

Uma rodada extra de `npm test` e `npm run coverage` mediu o pico de memória residente com `process.resourceUsage().maxRSS` por processo. O maior worker Node passou de 156 MiB para 227 MiB. O processo do Jest passou de 504 MiB para 770 MiB. São picos individuais, sem soma entre processos concorrentes. As duas rodadas passaram. O aumento de cerca de 46% nos workers Node e 53% no Jest justifica manter a medição sob demanda, especialmente em máquinas com menos memória.

### Limites e parecer

Os caminhos de fontes e diretórios temporários usam APIs do Node e seguem o separador da plataforma. O JSON registra caminhos absolutos locais e o LCOV usa caminhos relativos com o separador do sistema. A validação foi feita no Windows. O WSL devolveu acesso negado e o serviço Docker Linux estava indisponível neste ambiente. A geração em Linux continua sem verificação local. As asserções de mapeamento devem ser repetidas ao mudar o Node, o TypeScript ou o preset Expo.

O F04 pode ser encerrado quanto à atribuição e à reprodução da cobertura das fontes TS/TSX. Recortes textuais seguem como evidência específica dos cenários, sem atribuição aos arquivos inteiros. A cobertura das verificações nativas em aparelho pertence ao F01 e às validações funcionais. A expansão dos cenários com baixa proteção pode seguir a priorização acima.

## Acompanhamento F06 · Acessibilidade e retorno entre telas

### Diagnóstico

A linha de base F04 desta rodada tem 15 testes Jest. O App real já era exercitado no registro tradicional,
na edição de carga e repetições, nos toques concorrentes, nas falhas e na remontagem com uma série persistida.
A suíte Node verifica paginação e filtros no SQLite (D01/D10), navegação entre pendências e circuitos (C03),
relógio e suspensão (D08/C06/E10), além de foco cancelável e decisões de destino do treino (RE02).
A cobertura Jest tinha 0% das funções de revisão e ordenação. Seletor de substituição, retorno do detalhe de
histórico e controles do cronômetro recebiam pouca ou nenhuma execução pelas telas reais.
[Validação RE01 e RE02](05_01_VALIDACAO_USABILIDADE.md) · [Validação RE03 e RE04](05_02_VALIDACAO_RE03_RE04.md)

| Correção | Proteção anterior e lacuna | Evidência acrescentada |
| --- | --- | --- |
| RE01 · Comparação da ficha | O Node comparava a referência, alterações selecionadas e metas. A volta do detalhe ainda carecia de regressão no App. | A revisão real permanece com checkbox marcado, meta editada e comparação resultante após abrir e fechar o detalhe. |
| RE02 · Foco e transições | O Node exercitava pedidos canceláveis e a coordenação do treino. O F02 cobria recuperação e bloqueio de escritas na interface. | Destinos por identidade do elemento para painéis, observação, ordenação, registro, pausa e resumo. Estados acessíveis do registro pendente e da etapa do método. |
| RE03 · Identificação, teclado e área útil | Testes de registro conferiam série e campos. Escala, nome longo, etapa e teclado tinham lacunas. | Nome completo no CTA, etapa de rest-pause, descanso oculto durante a edição, CTA disponível e cronômetro expandido com largura e escala simuladas. |
| RE04 · Contexto na volta | Os testes de domínio verificavam dados e páginas. Faltavam a travessia entre as telas e a verificação do alvo de retorno. | Pesquisa, filtro muscular, candidatos semelhantes, retorno pela interface e callback do Android. Treinos com filtros por período, objetivo e ficha, segunda página consultada e detalhe com lista oculta. Alvos alternativos sob simulação de referência indisponível. |

### Escopo da regressão

- [navigation-accessibility.test.tsx](../../tests/ui/navigation-accessibility.test.tsx) usa App, Operations,
  seletor, histórico, treino ativo, ReorderList e PlanReview reais. Usa dados de armazenamento da fixture,
  entrega eventos de Modal e teclado no limite nativo do Jest e verifica identidade das referências recebidas no pedido de foco.
  Exercita também o cancelamento de um pedido atrasado, o estado ocupado do CTA e a retomada do registro após falha sintética.
- [rest-accessibility.test.tsx](../../tests/ui/rest-accessibility.test.tsx) usa RestTimer e RestCountdown reais
  com relógio controlado, em 320 × 568, escalas 1 e 2. Confere pausa, vencimento, valor falado, abertura,
  nova pausa curta, comandos e cancelamento dos temporizadores. A suíte do App confere anúncio único ao vencer a pausa.
- [workout-fixture.tsx](../../tests/ui/workout-fixture.tsx) estende a fixture F02 com retornos locais, configuração da sessão
  e desmontagem aguardada. Os testes de integração SQLite permanecem na suíte Node.

O retorno do seletor conserva busca, filtro e candidato no React. O histórico conserva também a janela lógica de páginas
e o cache de relatórios. A simulação de referência indisponível exercita o destino alternativo, enquanto o deslocamento
visual, a remoção de linhas durante a virtualização, o foco entregue e a ordem de fala dependem do aparelho.
Os testes distinguem ocultação para tecnologias assistivas e bloqueio de acionamento no histórico.
No seletor, os controles existentes para sair da consulta são a seta e Voltar do sistema. O X é exercitado no painel
de observação. A simulação de teclado verifica os ramos renderizados, sem medir altura útil ou interseções com os controles.

### Checklist de homologação nativa

Repetir cada linha em Android com TalkBack e em iOS com VoiceOver. Registrar modelo, versão do sistema, versão do
leitor, build, escala e tamanho da tela em cada evidência. Repetir a matriz com configuração padrão e, nos cenários
de ergonomia e listas, com a maior fonte oferecida pelo sistema em aparelho compacto. No Android, testar gesto e
botão Voltar quando disponíveis. No iOS, usar os controles de retorno da interface e testar o gesto do leitor quando
suportado pelo painel.

| Cenário | Pré-condições | Passos | Resultado esperado | Evidência | Android / iOS |
| --- | --- | --- | --- | --- | --- |
| Seletor e candidatos semelhantes | Sessão com exercício elegível e biblioteca extensa com nomes próximos | Buscar, filtrar, rolar para além da primeira janela, abrir histórico de um candidato e voltar. Reabrir, voltar rapidamente e cancelar a troca | Busca, filtro, linha e posição se mantêm. O leitor retoma o botão do mesmo candidato. Ao fechar o seletor, alcança novamente o menu do exercício | Gravação de tela e leitura audível do candidato antes e após cada retorno | Pendente / Pendente |
| Histórico paginado | Mais de 30 sessões do mesmo filtro, com nomes semelhantes e datas distintas | Selecionar período, objetivo e ficha, carregar mais, rolar, abrir detalhe e voltar. Repetir com mudança de dimensões enquanto o detalhe estiver aberto | Lista, página e filtros conservados. Sob o detalhe a lista não responde a toque nem à navegação assistiva. Na volta a entrada volta a ser alcançável. Se a linha estiver desmontada, o título é o destino alternativo | Gravação com primeira linha visível, identificador da sessão e fala do leitor. Registrar se a linha realmente ficou indisponível | Pendente / Pendente |
| Fonte máxima e teclado | Tela compacta, exercício de nome longo e pausa curta seguida de etapa com carga e repetições | Comparar escala padrão e máxima. Expandir descanso. Abrir teclado da carga, ir para repetições e fechar. Registrar e acionar Desfazer dentro do prazo | Identificação completa, etapa, campos, registro e desfazer alcançáveis. Descanso e feedback do registro voltam após fechar o teclado | Vídeo com toque, cursor, nomes completos, tempo disponível para desfazer e eventual sobreposição | Pendente / Pendente |
| Descanso e registro consecutivo | Duas séries tradicionais e próxima ocorrência com rest-pause | Registrar ambas, ajustar, pausar e retomar um descanso. Deixar outro vencer naturalmente, depois pular uma pausa curta e registrar o bloco adicional | Tempo legível e falado ao consultar, 00:00 no vencimento, anúncio único por transição, ordem de leitura compreensível e próxima ação disponível | Gravação com áudio, duas séries salvas e sequência de anúncios | Pendente / Pendente |
| Painéis e revisão da ficha | Exercício com observação e alteração revisável no resumo | Abrir observação, fechar e reabrir rapidamente. Cancelar ordenação. No resumo marcar alteração, editar meta, consultar detalhes e voltar | Foco chega a um destino válido após cada transição, conteúdo coberto fica fora do leitor e revisão conserva seleção e texto | Vídeo com áudio, retorno ao acionador e seleção/meta antes e depois | Pendente / Pendente |
| Pulados, falha e retorno | Múltiplos exercícios, com uma pendência e um exercício pulado. Build de teste com falha controlada se disponível | Revisar os pulados antes de finalizar. Nos cenários de falha, interromper uma gravação de teste e voltar à ação depois da recuperação | Revisão mostra o pulado e as pendências. Após falha, valores e contexto disponíveis para continuar, sem registro duplicado | Gravação com aviso, foco, fluxo de revisão e histórico final. Indicar qual falha foi injetada | Pendente / Pendente |
| Encerramento e modo avião | Build instalado, sessão criada localmente, descanso em curso e ao menos uma série salva | Ativar modo avião, encerrar o processo, reabrir, retomar e registrar a próxima série. Finalizar e conferir o histórico | Dados locais recuperados, prazo do descanso respeitado e uma conclusão por acionamento confirmado | Vídeo do modo avião e da reabertura mais histórico com contagem e valores | Pendente / Pendente |

### Verificações e estabilidade

Validação local em Windows com Node 22.21.0 e npm 11.6.2. Foram acrescentados 12 casos Jest, incluindo as
variações parametrizadas. Os 15 casos anteriores continuam na suíte.

| Comando | Resultado |
| --- | --- |
| `npm run test:ui` · rodada 1 | 27 passaram em 4 suítes, 23,03 s no Jest |
| `npm run test:ui` · rodada 2 | 27 passaram em 4 suítes, 11,90 s no Jest |
| `npm run test:ui -- --detectOpenHandles` · rodada 3 | 27 passaram em 4 suítes, 26,41 s no Jest, sem indicação de recursos abertos |
| `npm run check` | TypeScript, 138 casos Node e 27 Jest passaram |
| `npm run coverage:ui` | 27 passaram. Relatórios HTML, JSON e LCOV gerados pelo F04 |
| `npm run check:release` | TypeScript, 138 casos Node, 27 Jest e exportação dos bundles Hermes de Android e iOS passaram |

As três rodadas finais de interface terminaram sem timeout, avisos relevantes do React ou interferência observada
entre casos. Durante a preparação, a primeira abertura fria do seletor excedeu o prazo do corpo do teste.
A montagem e a abertura inicial passaram para o gancho de preparação, com o orçamento de 15 s já usado na
fixture F02. O prazo padrão de 5 s de cada caso, o preset Jest e os scripts do F08 permanecem os do projeto.
A suíte Node emitiu o aviso de API SQLite experimental e o Metro emitiu avisos de configuração de cor
do terminal. Ambos terminaram normalmente.

### Cobertura Jest antes e depois

Percentuais do mesmo conjunto de fontes TS/TSX, extraídos do JSON Istanbul gerado por `npm run coverage:ui`
antes da inclusão dos testes e ao final. Ramos representam os resultados instrumentados das condições.

| Fonte | Linhas | Funções | Ramos |
| --- | ---: | ---: | ---: |
| Total | 19,35% → 36,94% | 12,02% → 29,00% | 17,39% → 35,16% |
| App.tsx | 28,57% → 47,43% | 13,65% → 30,67% | 25,18% → 44,56% |
| src/ui.tsx | 73,25% → 87,20% | 60,46% → 74,41% | 58,62% → 75,86% |
| src/RestTimer.tsx | 21,87% → 93,75% | 21,42% → 78,57% | 6,15% → 90,76% |
| src/ReorderList.tsx | 1,26% → 40,50% | 0% → 32,00% | 0% → 33,33% |
| src/PlanReview.tsx | 1,51% → 75,75% | 0% → 62,06% | 0% → 53,46% |
| src/operations.ts | 86,11% → 91,66% | 50,00% → 75,00% | 62,50% → 66,66% |

O JSON confirma a primeira execução no Jest dos corpos de WorkoutHistory, ExercisePicker, ExerciseHistory
e LibrarySheet. O ganho de ramos em RestTimer inclui tempo correndo e pausado, descanso comum e pausa curta,
compactação, expansão e intervalo concluído. Os controles de ajuste de ±15 s e a gravação do descanso ficam
fora dos cenários novos. Em ReorderList os casos exercitam comandos acessíveis de posição e cancelamento.
Arrastar e salvar continuam fora desse recorte. Em PlanReview a cobertura vem da seleção, edição e prévia
reaberta. A aplicação e seus conflitos continuam protegidos pela suíte de domínio. Para Operations, o ganho
inclui leituras novas e finalização pela rota real do App, com armazenamento simulado no Jest.

### Riscos residuais e parecer

Nenhum defeito novo foi reproduzido nos fluxos automatizados. A verificação do destino usa a identidade do
elemento encaminhado ao React Native. A efetividade do foco em TalkBack e VoiceOver, a ordem da fala,
a volta a uma linha virtualizada e a ergonomia com fonte máxima continuam sujeitas à homologação acima.
A simulação de referência indisponível depende da representação de refs do preset React Native no Jest.
Se o preset mudar, a verificação deve continuar comparando o alvo da solicitação a um elemento identificado pela interface.

A etapa de ampliação automatizada do F06 está concluída. O aceite integrado continua pendente até a execução
do checklist em Android e iOS e o registro das evidências de foco, rolagem e legibilidade.

## Acompanhamento F07 · Regressões de desempenho

### Diagnóstico e guardas automatizadas

O custo sensível ao volume concentra-se no índice do histórico, nos recortes de página e período, nas referências
por exercício, nas comparações de recordes, nos agregados de atividade e no histórico individual. Uma página curta
pode exigir uma janela extensa de IDs quando o relógio recua. Os recordes seguem a ordem de registro por ID conforme
C04, enquanto os cartões seguem a data de encerramento e desempate por ID. A precisão das duas ordens é requisito
de qualquer otimização futura. [Auditoria de desempenho](04_DESEMPENHO_E_RECURSOS.md) · [Regressão integrada e RD01](04_01_REGRESSAO_DESEMPENHO.md)

| Otimização | Proteção no fluxo normal de qualidade | Medição ou lacuna remanescente |
| --- | --- | --- |
| D01 e C04 | Paridade, cancelamento, empates e períodos já cobertos. Novo caso verifica páginas de 30, ausência de perdas ou repetições, escopo das linhas na fronteira SQLite, limite de leituras, recorte de estatísticas e detalhe de sessão pulada de ficha arquivada. | Índice ainda cresce com todo o histórico. Trabalho interno da página com IDs dispersos continua sensível ao RD01. |
| D02 | A regressão existente já verifica observação antiga, isolamento e confirmação perdida. Agora também verifica que sai do SQLite apenas a linha de referência do substituto. C01 continua protegendo a ocorrência mais recente e o comportamento da nota vazia. | Custo interno da busca de referência rara e latência no aparelho. |
| D03 e D04 | Cobertura anterior de zero, empates, metas, sequência e recibo A02 preservada. Novo caso compara 12 e 192 sessões, verifica marca, resumo e referência de sequência e limita leituras, escritas e transferência ao treino e à comparação. | As consultas de recorde ainda podem inspecionar muitas marcas antigas dentro do SQLite. |
| D05 | Testes anteriores cobrem retomada com descanso, cadência inválida e métricas adiadas. Novo caso limita a abertura quente sem sessão ativa a nove leituras, com volume constante após crescimento do histórico e inclusão de fichas arquivadas com exercícios. | Migração, primeira abertura, custo dos agregados no SQLite e renderização em aparelho. |
| D06 | Casos de integridade, erro e desfazer preservados. Novo caso cresce de cinco para 32 exercícios e exige uma escrita em lote, leituras/escritas constantes e transferência proporcional à sessão. Confere ordem e IDs estáveis das séries. | Custo de ordenar e hidratar muitas séries e etapas na mesma operação. |
| D07 e D08 | Gráfico e dados funcionais cobertos. D08/C06 verificam frequência das transições do cronômetro com relógio controlado. | A consulta do gráfico individual ainda carrega as séries do período. Montagem, memória, fluidez e segundo plano dependem do aparelho. |
| D09 a D12 | D09 protege coalescência e recuperação. D10 protege cancelamento e fila. D11 verifica retenção seletiva da referência. D12 protege paridade da busca e tamanho lógico da janela. | Benchmarks manuais medem latência e tamanho do banco. Montagem real, foco e memória retida dependem do runtime nativo. |

As guardas observam os resultados do SQLite real através do adaptador de testes e comparam escopo, número de
linhas afetadas e comportamento sob crescimento da massa. Usam limites locais à operação e nenhuma asserção sobre
texto de SQL, representação do plano ou milissegundos. Quatro casos foram acrescentados a `tests/regression.cjs`,
e o caso D02 existente recebeu a guarda de transferência. O `quality.yml` já passa por `check` ou `check:release`,
que incluem o arquivo uma vez. Os comandos de cobertura do F04 continuam usando o carregador de módulos inteiros.

No Node 22.21.0, a API pública do SQLite não expõe o contador de passos da máquina virtual por instrução nem
o callback de progresso. O ensaio RD01 conta, fora da janela medida, as séries tradicionais elegíveis no intervalo
de IDs definido pelos alvos de cada exercício. Essa contagem representa a entrada da janela de ranqueamento
no algoritmo atual. O trabalho de buscar a marca anterior, ordenar, fazer joins e visitar páginas fica fora
desse indicador. Uma alteração que amplie apenas o trabalho interno pode passar nas guardas de CI. O ensaio
com troca reversível de horários foi mantido para observar esse risco em comparação controlada.

### Reprodução e execução

- `npm run test:performance` executa os quatro casos novos e a regressão D02. Os bancos são sintéticos e isolados. Os casos novos usam conexões em memória fechadas ao terminar.
- `npm run benchmark:history` mede índice, página e detalhe separadamente em 5.000 sessões e 100.000 séries. A troca de datas entre os IDs 10001 e 14975 realinha a conclusão das séries, traz um ID antigo para a primeira página e cria recuo de relógio na ordem de registro. A massa tem horários empatados, exercícios recorrentes, recordes e sessões puladas sem execução. A terceira fase desfaz a troca. Cada página é comparada ao relatório integral da própria fase.
- `npm run benchmark` executa também o ensaio 04, com 0, 100, 500, 1.000 e 5.000 sessões, além de uma ficha com 32 exercícios, 2.200 séries, dois circuitos e uma rodada com drop set, rest-pause e super slow. O ensaio 09–12 mede coalescência de rascunhos, espaço de referências, busca e tamanho lógico da janela de reordenação.
- Guarde a saída de cada execução para comparar revisões. Use os mesmos scripts e fixtures nos dois checkouts compatíveis, confirme a revisão e o indicador de árvore alterada, execute serialmente na mesma máquina e mantenha Node, SQLite, energia e carga de fundo equivalentes. A preparação, os resets e o checkpoint ficam fora da janela de medição. Há sete amostras após um aquecimento nas séries de latência, com mediana e extremos. Sete amostras são insuficientes para relatar p95 com resolução útil. A primeira abertura do ensaio 04 tem uma observação fria.
- Scripts produzem linhas JSON com identidade do ambiente, volumes, amostras e indicadores aplicáveis. `node docs/auditorias/benchmarks/04.cjs --explain` produz planos para diagnóstico separado. Essa instrumentação pode alterar os tempos.

### Prova de eficácia

Quatro alterações isoladas em cópias temporárias de `src/` e `tests/` foram executadas com os mesmos testes.
Cada caso passou com o código original e falhou com sua alteração por asserção estrutural.

| Alteração simulada | Asserção que falhou |
| --- | --- |
| Tirar o recorte SQL e filtrar a página em JavaScript | Linhas de sessões fora dos IDs solicitados atravessaram o adaptador. |
| Ler todas as referências e filtrar o mapa após a consulta | A referência do outro exercício também foi transferida. |
| Materializar todas as marcas antigas durante a finalização | Marcas fora da sessão atual e da comparação foram transferidas. |
| Trocar a escrita da ordem em lote por uma por exercício | Nenhuma escrita atualizou a ordem do conjunto de exercícios. |

### Roteiro de latência em dispositivo físico

1. Em Android e iOS, instale um build de teste equivalente ao de distribuição e registre revisão, configurações
   do build, modelo, sistema, condição térmica, bateria, frequência da tela e armazenamento livre. Prepare apenas
   bases sintéticas, com as mesmas distribuições de IDs e datas entre revisões, e coloque o aparelho em modo avião.
2. Separe primeira abertura após encerrar o processo de abertura quente. Em cada base, marque início do toque
   e fim do carregamento visível do histórico, primeira e segunda páginas e detalhe. Com marcadores em build de teste
   ou traços do sistema, meça também entrada na fila SQLite, início e fim de cada método e primeiro frame com conteúdo.
   Sem marcadores, use vídeo com taxa de captura registrada e reporte a precisão por frame.
3. Repita índice, página e detalhe nas bases contígua e intercalada. Alterne a ordem das bases entre rodadas.
   Confira os cartões, empates, recordes, pulados, arquivadas e retorno à página. Volte rapidamente durante
   carregamento e verifique quanto tempo outra operação espera na fila. Registre pelo menos um aquecimento e
   dez amostras por cenário, com mediana, extremos e contagem. Use pelo menos vinte amostras para p95.
4. Repita conclusão de série, troca, reordenação e finalização em ficha curta e extensa, incluindo circuitos
   e métodos especiais. Observe tempo até o feedback, fluidez, memória e recuperação após fechar e reabrir durante
   o descanso. Informe as medições por aparelho e repita o procedimento para cada revisão comparada.

### Resultados de desktop

Windows x64 10.0.26300, Intel Core i7-13620H, Node 22.21.0 e SQLite 3.50.4. Fonte de produção da revisão
`c679e76383b6`, com os testes e benchmarks F07 na árvore de trabalho. A tabela mostra a rodada isolada
de `benchmark:history`, com mediana e intervalo em milissegundos.

| Operação | Contíguo | Intercalado | Restaurado | Chamadas e linhas por amostra |
| --- | ---: | ---: | ---: | --- |
| Índice | 11,79 [10,54–13,01] | 10,43 [9,91–12,76] | 10,78 [10,20–13,63] | 1 · 5.000 |
| Página | 63,86 [61,08–66,95] | 187,27 [178,63–212,28] | 63,53 [61,20–73,96] | 2 · 58 / 57 / 58 |
| Detalhe com resumo | 10,96 [10,50–11,89] | 11,04 [10,53–11,28] | 10,79 [10,58–11,44] | 8 · 39 |
| Séries elegíveis na janela da página | 560 | 94.120 | 560 | Contagem fora da medição |

O banco ficou em 9.674.752 bytes após o checkpoint. Os limites da página mudaram de 14971–15000 para
10001–15000 e voltaram ao intervalo inicial. As linhas transferidas pela consulta da página incluem
as 30 sessões e os recordes, por isso podem diferir entre as fases. A paridade com o relatório integral
passou nas três fases. Na segunda execução, dentro de `benchmark`, as medianas da página foram
217,95 → 631,22 → 225,30 ms. O efeito relativo da dispersão apareceu nas duas rodadas, enquanto os
tempos absolutos variaram na mesma máquina.

O ensaio 04 registrou as seguintes medianas em ms para abrir índice e primeira página juntos e para consultar
estatísticas de sete dias. A massa e a distribuição de marcas são distintas da reprodução RD01.

| Sessões | Séries | Arquivo SQLite (bytes) | Índice + página (ms / linhas) | Estatísticas (ms / linhas) |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 2.000 | 348.160 | 16,77 / 280 | 14,23 / 48 |
| 500 | 10.000 | 1.064.960 | 23,99 / 680 | 18,01 / 48 |
| 1.000 | 20.000 | 1.974.272 | 38,24 / 1.175 | 32,15 / 43 |
| 5.000 | 100.000 | 9.555.968 | 231,89 / 5.030 | 198,83 / 13 |

Na ficha com 2.200 séries, a reordenação fez 12 chamadas tanto com dois circuitos como ao acrescentar os métodos
especiais. Transferiu 4.470 e 4.478 linhas e teve medianas de 42,16 e 48,31 ms, respectivamente. Nos
históricos de 100 a 5.000 sessões, a conclusão tradicional manteve 14 chamadas e 53 linhas, enquanto
a finalização parcial manteve 13 chamadas e 37 linhas. As medianas de conclusão passaram de 3,91 a 25,15 ms
e as de finalização de 7,03 a 33,17 ms. A rajada de rascunhos do ensaio 09–12 fez 40 → 2 gravações
com coalescência e medianas de 52,30 → 3,12 ms. A busca no catálogo fez 381,74 → 72,76 ms
com indexação e contagens de resultados idênticas. Após 100 finalizações sem mudanças de ficha, o banco
reteve 100 sessões e zero referências de revisão. A janela de 640 px abrangeu 11 itens, ou 12 com arrasto fixado.

### Custo da suíte e parecer

| Comando | Antes | Depois |
| --- | ---: | ---: |
| `npm run test:node` | 138 casos · 4,21 s | 142 casos · 11,03 s |
| `npm run check` | 138 Node + 27 Jest · 33,70 s | 142 Node + 27 Jest · 99,75 s |
| `npm run test:performance` | — | 5 casos passaram em três rodadas da versão final |
| `npm run benchmark` | — | 52,26 s para os três ensaios |
| `npm run check:release` | — | 142 Node, 27 Jest e bundles Hermes Android/iOS passaram |
| `npm run coverage` | — | 142 Node e 27 Jest passaram. Cada relatório manteve 20 fontes e gerou HTML, JSON e LCOV. |

Os tempos totais são observações de rodadas locais com carga variável. Na execução de release, os quatro corpos
novos somaram 0,27 s no relatório do Node. A abertura das ferramentas e o Jest variaram entre as rodadas,
por isso o delta total observado tem baixa precisão como estimativa do custo das guardas. O consumo de memória
do conjunto de processos ficou sem medição comparável. Em disco, as fixtures ficam em memória no CI ou em
diretório temporário nos ensaios manuais. As conexões são fechadas ao fim dos casos e dos benchmarks.

A proteção automatizada e a reprodução local do F07 estão concluídas. A referência de latência em aparelho
continua pendente para o aceite integrado. O RD01 permanece aberto e reproduzível, com aproximadamente três vezes
a latência de página e 168 vezes o volume elegível na janela nesta massa. O fluxo de CI existente executa as
guardas como parte da suíte Node. A validação remota do GitHub Actions está pendente.

## Acompanhamento RD01 · Janelas de recordes do Histórico

O caso F07 de paginação agora executa as CTEs da própria consulta capturada pelo adaptador SQLite e mede as linhas em `ranked` e `marks` antes do filtro final. Na massa tradicional de cinco exercícios, exige que só as séries concluídas dos IDs pedidos entrem no ranqueamento e limita as entradas dos máximos acumulados a duas marcas por alvo. A implementação anterior falha nessa guarda quando os IDs são intercalados, embora retorne os mesmos cartões e use a mesma quantidade de chamadas. A métrica cobre cardinalidade real das janelas. Visitas a páginas do banco, passos da máquina SQLite e custo da busca nas lacunas ficam fora da contagem.

Foi adicionado um teste de regressão com expectativas próprias para marcas de zero e nulas, empates de carga e de repetições, antecedentes fora da página e ordem de execução distinta da ordem por data. O teste também cobre uma ocorrência extra substituída, outra ocorrência do mesmo exercício efetivo e a exclusão de cadência, drop set, rest-pause e circuito. O caso F07 ampliado mantém a paridade completa com o relatório global em páginas, a ordem por data e ID, a sessão sem execução de ficha arquivada, o período estatístico e os limites de transferência. A lista de IDs vazia retorna sem consultar cartões.

No cenário de 5.000 sessões intercaladas, o ranqueamento passou de 94.120 para 560 séries e os máximos acumulados passaram de 23.530 para 150 marcas. A mediana das três rodadas caiu de 617,29 para 209,02 ms, com duas chamadas e 57 linhas nas duas versões. Nas fases contígua e restaurada, o número de séries no ranqueamento ficou em 560. A análise do plano, as alternativas, a comparação da abertura e das estatísticas e o roteiro nativo estão registrados na auditoria integrada. O aceite de latência e cancelamento em build instalado segue pendente. [Acompanhamento RD01](04_01_REGRESSAO_DESEMPENHO.md#acompanhamento-rd01)

`npm run test:performance` passou com 6 casos. `npm run check` aprovou TypeScript, 143 testes Node e 27 testes de interface. `npm run coverage:node` aprovou os 143 testes e gerou HTML, JSON e LCOV para 20 fontes. `storage.ts` teve 92,67% de linhas e 81,13% de ramos. Os contadores registraram 33 chamadas a `readScopedRecords`, 31 a `loadHistoryPage` e 12 a `loadStatistics`. Os contadores TypeScript mostram execução da lógica de leitura. A cardinalidade e a paridade verificadas no SQLite dão cobertura ao comportamento interno da consulta.

`npm run check:release` repetiu a checagem e exportou os dois bundles Hermes, para Android e iOS, com entradas correspondentes em `.expo-export/metadata.json`.

## Acompanhamento F09 · Manutenção de fixtures e recortes

### Diagnóstico e priorização

| Área | Situação na linha de base | Decisão |
| --- | --- | --- |
| `tests/regression.cjs` · gráfico e foco | Três cenários executavam código delimitado por `indexOf` e `slice`, transpilado em tempo de teste e avaliado com `new Function`. A ordem de declarações vizinhas era parte da fixture. O gráfico substituía `volumeText` por `String`. | Carregar os módulos completos de gráfico e foco com `loadSource`. Manter o cenário síncrono do efeito do App enquanto os estados intermediários ainda dependem da fixture de refs. |
| `tests/load-source.cjs` e `tests/coverage-tools/` | O F04 já compila módulos completos e guarda apenas a função compilada em cache. Cada execução ganha novos exports e um resolvedor de imports. A instrumentação usa os caminhos e intervalos originais. | Reutilizar o mecanismo de transpilação e `new Function`. Atualizar o verificador para distinguir inicialização, funções executadas e componentes sem execução. |
| `tests/sqlite.cjs`, `tests/skip.cjs` e `tests/regression.cjs` | Seis bancos em memória repetiam a abertura e o fechamento. Bancos de arquivo já têm limpeza própria e são necessários para testar a reabertura. As preparações de domínio têm papéis diferentes, incluindo migração, treino e volume para desempenho. | Unificar o ciclo de vida dos bancos em memória. Preservar registros e falhas de cada cenário junto do teste, incluindo a simulação de falhas do adaptador. |
| `tests/history-fixture.cjs` · F07 e RD01 | `recordWindowInputs` separa a projeção final do SQL capturado com `lastIndexOf` e `slice`. O limite depende da forma da consulta e permite medir as cardinalidades de `ranked` e `marks` no SQLite. | Manter a guarda estrutural, as comparações de paridade, os volumes sintéticos e os benchmarks. Os demais `slice` de paginação e de listas operam em dados. |
| `tests/ui/` · F02 e F06 | RNTL monta o App e Operations reais com uma sessão simulada por teste. O estado da fixture é reinicializado no `beforeEach`, e os mocks são restaurados ou limpos no `afterEach`. As promessas controladas e o acesso às refs nativas simulam condições que o renderizador não produz sozinho. | Manter a fixture compartilhada e os testes com consultas semânticas. Os stubs usados no Node para PlanReview e RestTimer já carregam os módulos completos e exercitam casos distintos da suíte Jest. |
| `package.json`, `jest.config.cjs` e `.github/workflows/quality.yml` | A descoberta explícita do Node e o padrão Jest já separam os dois ambientes. O CI usa os scripts da raiz e Node 22.21.0. | Preservar descoberta, filtros, instrumentação, benchmarks e workflow. Conferir localmente os mesmos comandos do CI. |

A prioridade foi retirar os dois recortes com substituição direta e reduzir a repetição no fechamento do SQLite. O tamanho dos arquivos, a presença de casos integrados com vários passos e os stubs de módulos que já passam pelo F04 não justificaram dividir os testes ou criar novas camadas de fixtures. Os cenários examinados reinicializam estado, dados e mocks por teste. O adaptador SQLite recebe uma conexão emprestada, cuja limpeza pertence à fixture.

### Mudanças e evidência de eficácia

- `tests/regression.cjs` carrega `ExerciseHistoryChart.tsx` inteiro e chama `historyPoints` com dados do SQLite. O cálculo usa os formatadores reais. O teste mantém as expectativas independentes para carga em branco, zero, repetições e volume. O teste RE02 carrega `ui.tsx` inteiro e mantém os relógios de animação determinísticos, os estados do app, o cancelamento e a verificação do nó atual. As funções globais de animação são restauradas ao terminar. Os títulos tocados foram ajustados para descrever o cenário e o efeito esperado.
- `tests/sqlite.cjs` fornece `memoryDatabase(t)`, usado por cinco cenários ou preparações em `tests/skip.cjs` e pela fixture de desempenho em `tests/regression.cjs`. Cada chamada abre um banco independente e registra seu fechamento no contexto do teste. O adaptador e as fixtures em arquivo mantêm seus ciclos de vida.
- `tests/coverage-tools/verify.cjs` verifica a execução das duas funções e de ramos nos pontos originais. Também verifica contadores zerados para a renderização do gráfico e o hook de foco na suíte Node, e para as duas funções migradas quando se executa somente F05.
- Em cópias temporárias de `src/` e `tests/`, acrescentar 1 ao volume fez falhar a comparação que esperava `[0, 292500]`. Omitir o envio de foco no agendador fez falhar a comparação que esperava o nó da próxima série. Mover cada uma das funções para o fim de seu módulo manteve o teste correspondente verde. As cópias foram removidas após os ensaios.

O recorte de `App.tsx` continua executando o efeito de foco com controle direto do teclado, da ref de entrada focada, do fechamento do painel e da recuperação. O F06 já cobre navegação e foco reais, mas seus cenários não exercitam todas essas combinações de estados. O recorte permanece sem contadores Node e pode exigir manutenção se o efeito mudar de posição. A guarda SQL de RD01 também depende do formato da projeção final. Mudar essa forma exige manter a medição real das janelas e a paridade do resultado.

### Cobertura e duração

Os relatórios completos passaram com 143 testes Node e 27 Jest em 4 suítes nos dois momentos. A comparação usa 20 fontes TypeScript em cada relatório. Os valores são percentuais de linhas, funções e ramos, nessa ordem. Ramos incluem as alternativas e os operandos lógicos contabilizados pelo Istanbul.

| Escopo | Antes | Depois |
| --- | --- | --- |
| Node · total | 36,45 / 27,30 / 28,36 | 37,38 / 27,97 / 28,89 |
| Node · `ExerciseHistoryChart.tsx` | 0 / 0 / 0 | 23,25 / 20,00 / 28,00 |
| Node · `ui.tsx` | 0 / 0 / 0 | 15,11 / 9,30 / 7,75 |
| Node · `theme.ts` | 0 / 100 / 100 | 100 / 100 / 100 |
| Node · `App.tsx` | 0 / 0 / 0 | 0 / 0 / 0 |
| Node · `storage.ts` | 92,67 / 91,56 / 81,13 | 92,67 / 91,56 / 81,13 |
| Jest · total | 36,94 / 29,00 / 35,16 | 36,94 / 29,00 / 35,16 |

Os percentuais Node registram a lógica já exercitada de gráfico e foco e a inicialização dos módulos completos, incluindo os estilos e os tokens de tema. `theme.ts` só contém declarações de valores, por isso funções e ramos já apareciam com 100% sem itens no denominador. Nenhum cenário saiu da coleta, e o componente do gráfico continua sem execução no Node.

No Windows com Node 22.21.0, em uma execução de cada comando, `npm run check` levou 38,03 s antes e 36,09 s depois. `npm run coverage` levou 38,04 s antes e 36,23 s depois. A etapa Node instrumentada passou de 5,48 s para 5,57 s, e o Jest instrumentado de 26,48 s para 25,82 s. São tempos locais de checagem, sujeitos ao cache e à carga da máquina.

### Validação e parecer

- `npm run check` e `npm run coverage` passaram. A comparação dos nomes descobertos pelo Node mostrou apenas os três títulos revisados, com os demais cenários preservados.
- A prova do F04 aprovou os 20 caminhos e os intervalos de linhas e colunas dos relatórios completos e filtrados. No Node completo, `historyPoints` teve 5 chamadas na linha 15 e `scheduleTransitionFocus` teve 6 na linha 53. Os ramos de exclusão de séries do gráfico e cancelamento de foco tiveram execução dos dois lados. No filtro F05, ambas as funções ficaram com zero chamadas.
- `npm run test:performance` aprovou 6 guardas. `npm run check:release` repetiu a checagem completa e gerou os bundles Hermes de Android e iOS, ambos confirmados em `.expo-export/metadata.json`.
- A suíte Jest passou nas execuções de checagem, cobertura e release. A rodada adicional com `npm run test:ui -- --detectOpenHandles` também passou com 27 testes, sem indicação de recursos pendentes.

O F09 atende ao aceite incremental. Os casos migrados aceitam reordenação interna e preservam a detecção dos defeitos simulados. Os riscos residuais ficam no recorte síncrono do App, na dependência estrutural da projeção SQL nas guardas de desempenho e nos pontos em que o renderizador precisa simular refs ou eventos nativos. A validação foi local. A execução remota no GitHub Actions e a homologação em aparelho ficam fora desta verificação.
