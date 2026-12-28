# Anilhô — Auditoria 01 de arquitetura e qualidade

**28/12/2026 · Diagnóstico da árvore local em H:\anilho · Node.js 22.21.0**

HEAD de referência `657a859e9677ed73b4a7eac367c987d506d40436`. O único arquivo rastreado era README.md, também modificado. Código, testes, configurações e especificações estavam fora do índice. O checkout desse commit não reproduz a versão auditada. As linhas abaixo referem-se à cópia local. Caminhos curtos de módulos indicam src/.

## Resumo executivo

| Prioridade | Confirmados | Riscos potenciais | Oportunidades | Total |
|---|---:|---:|---:|---:|
| P0 crítico | 0 | 0 | 0 | 0 |
| P1 alto | 2 | 1 | 0 | 3 |
| P2 médio | 2 | 4 | 1 | 7 |
| P3 baixo | 1 | 0 | 1 | 2 |
| Total | 5 | 5 | 2 | 12 |

O fluxo local tem bons mecanismos de integridade. A maior fragilidade está na recuperação de erros. Uma rejeição persistente pode prender a interface à mesma operação. Conteúdo JSON incompatível pode provocar exatamente esse cenário. Antes de novas funcionalidades, preservar uma versão reproduzível, criar testes de falha e tornar a recuperação específica de cada operação. Nenhum P0 demonstrado. Os testes de banco passaram, mas não comprovam a experiência em aparelho.

“Confirmado” indica comportamento observável no código ou reproduzido em memória. “Risco” depende de dados, escala ou sequência ainda não observada em produção. “Oportunidade” indica simplificação com benefício identificável. Esforço pequeno indica mudança localizada, médio envolve mais de uma fronteira e grande exige etapas independentes. Risco da alteração estima o alcance de uma regressão.

## Arquitetura atual e métricas

Contagem de linhas físicas, incluindo comentários e linhas vazias internas, sem linhas vazias finais. Declarações e imports levantados com a API do TypeScript. Somente index.ts, App.tsx e src/ entram no total de **15 arquivos e 6.138 linhas**. Testes separados. Excluídos dependências, recursos gráficos, exportações e gerados.

| Arquivo | Linhas | Responsabilidade |
|---|---:|---|
| index.ts | 4 | Registro da raiz Expo |
| App.tsx | 3.135 | Fontes, rotas, estado global, biblioteca, fichas, execução, histórico e estilos |
| storage.ts | 1.433 | Abertura, importação antiga, migrações, fila, comandos, projeções e relatórios |
| workout.ts | 362 | Tipos, elegibilidade, navegação entre séries, validação e conversão de unidades |
| ProgressViews.tsx | 214 | Estatísticas, calendário e resumos |
| ui.tsx | 170 | Texto, toque, botões, foco, movimento e tempos acessíveis |
| ReorderList.tsx | 141 | Arraste e reordenação por setas |
| planChanges.ts | 134 | Comparação da referência, seleção e prévia da ficha |
| ExerciseHistoryChart.tsx | 110 | Visualização SVG por exercício |
| PlanReview.tsx | 108 | Consulta, revisão e atualização opcional no resumo |
| RestTimer.tsx | 92 | Relógio, atualização e controles de descanso |
| CadenceGuide.tsx | 69 | Orientação de cadência |
| planEditor.ts | 60 | Redimensionamento, resumo, ordenação e configurações prévias |
| progress.ts | 54 | Períodos e agrupamentos |
| theme.ts | 52 | Tokens visuais e tipográficos |
| tests/skip.cjs | 576 | Adaptador SQLite em memória e 28 casos executados |

### Concentração de complexidade

| Declaração | Local | Extensão inclusiva |
|---|---|---:|
| ActiveWorkout | App.tsx 2257–3028 | 772 |
| PlanEditor | App.tsx 1474–2113 | 640 |
| WorkoutApp | App.tsx 108–488 | 381 |
| open | storage.ts 64–324 | 261 |
| ExercisePicker | App.tsx 1140–1349 | 210 |
| ObjectivePlans | App.tsx 944–1065 | 122 |
| Home | App.tsx 826–942 | 117 |
| ReorderList | ReorderList.tsx 15–130 | 116 |
| comparePlan | planChanges.ts 8–95 | 88 |
| planValidationIssue | workout.ts 115–192 | 78 |
| readReports | storage.ts 1245–1308 | 64 |

Os dois maiores arquivos concentram 74,4% das linhas. App.tsx contém 95 chamadas a useState e 19 a useEffect em vários componentes. Há funções anônimas de 317 e 142 linhas dentro dos dois editores de blocos e séries (1755–2071 e 2807–2948). Os intervalos se sobrepõem aos componentes. São indicadores de custo de leitura, sem equivalência com complexidade ciclomática.

### Dependências e pontos fortes

- index → App → telas, controles e storage → planChanges → planEditor → workout. Há também imports diretos de workout. Não encontrei ciclo entre os imports locais estáticos, incluindo tipos. progress.ts:1, ProgressViews.tsx:8, RestTimer.tsx:10 e ExerciseHistoryChart.tsx:4 importam tipos de storage sem carregá-lo em execução. PlanReview.tsx:6 depende diretamente de comandos reais.
- Acesso compartilhado em storage.ts:326–340 serializa leituras e escritas, mantém a fila utilizável após rejeição e reinicia a conexão após falha de abertura. WAL, chaves estrangeiras e migrações transacionais até v21 em 64–324. A versão inicial local permanece constante durante os testes sucessivos de versão, permitindo aplicar todas as etapas necessárias.
- A sessão copia a prescrição (storage.ts:390–441). startWorkout reutiliza a ativa e editActiveSession verifica seu ID (912–931). A leitura separa posição estável e ordem visual (492–529). A restauração de séries confere IDs e exercício efetivo antes de renumerar (1160–1184). A revisão usa IDs, referência e invalidação transacional (297–317, 842–885 e planChanges.ts:8–95).
- canEditSets, canSkipExercise, canReplaceExercise e canRemoveExtra são compartilhadas entre tela e persistência (App.tsx:2403,2742–2752 e storage.ts:984–1023,1142,1162). A repetição da checagem protege contra mudanças posteriores à renderização. Preservar essa defesa. A edição inline e o envio dos valores correntes em submit mantêm o registro em um toque (App.tsx:2443–2487).
- Fontes empacotadas, imagens locais, tema escuro e componentes comuns atendem à direção do manual (§§ 3, 7 e 12). Não identifiquei dependência de rede no caminho de treino. Isso é evidência estática. Escala de texto, alvos de 48/56, contraste e leitores de tela ainda exigem aparelho.

## Achados por prioridade

### P1 — Alto

#### A01 · A versão analisada não é recuperável pelo HEAD — confirmado

**Evidência.** git ls-files retorna apenas README.md. git status --short marca index.ts:1–4, App.tsx:1–3135, src/, tests/skip.cjs:1–576, package.json:1–29, lockfile e configurações como não rastreados. .gitignore:1–5 cobre saídas e dependências.

**Impacto atual e futuro.** Não há base Git para reproduzir os testes ou comparar uma refatoração. Uma troca de máquina pode deixar a equipe sem esta versão. Não foi verificada a existência de cópias externas.

**Recomendação.** Revisar o inventário e preservar uma revisão completa com fontes, recursos necessários, especificação, configurações, testes e lockfile antes de alterar o produto. Excluir saídas e credenciais. **Esforço pequeno · risco baixo · sem dependências.** Validar em checkout limpo, com instalação pelo lockfile, tipos, suíte e empacotamento em etapa autorizada.

#### A02 · Uma falha repetível bloqueia a navegação — confirmado

**Evidência.** App.tsx:147–175,192–200,231–235,464–480. run captura erros tanto da tarefa quanto de accept, guarda a mesma função com os argumentos anteriores e descarta a causa. perform e goBack recusam novas ações enquanto retry.current existe. A faixa oferece apenas tentar novamente. Em contraste, PlanReview.tsx:86–98 já permite manter a original.

**Impacto atual e futuro.** Uma falha persistente ao carregar um rascunho impede voltar pelo fluxo normal. A fila SQLite já pode estar saudável. Se accept falhar depois de uma escrita confirmada, repetir a tarefa pode repetir uma operação como duplicar ficha (App.tsx:222–230). Essa duplicação é hipótese, não foi reproduzida.

**Recomendação.** Distinguir falha de abertura, rejeição de domínio, falha transacional e falha de atualização da tela. Permitir voltar quando seguro, preservar a entrada, reler após resultado incerto e evitar reenviar escritas já confirmadas. Manter bloqueio de toque duplo. **Esforço médio · risco alto · depende de A01 para reversão segura.** Testar falha permanente de leitura, falha transitória, exceção após commit, voltar físico, nova tentativa e um único registro após toque duplo.

#### A03 · Dados serializados entram no domínio sem validação estrutural — risco potencial

**Evidência.** storage.ts:489,563,624–632,671–676 usa JSON.parse com as Tempo, as SavedPlanDraft ou atribuição tipada. App.tsx:1478–1483 chama initialDraft.blocks.map e block.exercises.map diretamente. Um JSON válido com draft sem blocks atravessa a leitura e falha na montagem. JSON inválido rejeita a leitura. A referência em storage.ts:850–868 já possui tratamento específico.

**Impacto atual e futuro.** O compilador aceita uma estrutura que o banco não garante. Um rascunho legado incompatível pode bloquear o editor. Tempo inválido pode interromper a leitura de fichas ou sessões. Nenhum registro real danificado foi observado.

**Recomendação.** Ler como unknown e validar a estrutura mínima por formato, aceitando campos antigos opcionais e texto incompleto de edição. Preservar o conteúdo original, identificar o escopo afetado e oferecer recuperação sem apagar ou sobrescrever automaticamente. **Esforço médio · risco alto · coordenar com A02.** Testar JSON truncado, array ausente, estação antiga, tempo nulo, rascunho incompleto legítimo e abertura das fichas restantes.

### P2 — Médio

#### A04 · Edição imediata relê toda a sessão e não informa se aplicou a mudança — confirmado

**Evidência.** App.tsx:2418–2449 mantém drafts e unsaved. Cada edição válida chama saveSet e o sucesso apenas limpa o indicador. storage.ts:920–932,1049–1063,1099 relê antes e depois, inclusive nos retornos sem escrita por etapa divergente, série pulada ou pausa curta. Em memória, uma alteração de 1 para 2 kg preparou 13 comandos via db.prepare. O retorno trouxe 2.000 g e o objeto anterior permaneceu em 1.000 g.

**Impacto atual e futuro.** O texto local prevalece em inputFor. A promessa resolvida não distingue edição aceita de ignorada. O objeto do pai permanece anterior até outra atualização. Teclado rápido pode atrasar a conclusão na fila. Não se mediu lentidão nativa nem perda de série. O envio explícito do input em submit reduz o risco.

**Recomendação.** Distinguir aplicada, obsoleta e falha. Reconciliar por sessão, série, etapa e revisão local sem sobrescrever digitação posterior. Medir antes de reduzir releituras de edições simples, mantendo persistência imediata, fila e releitura estrutural. **Esforço médio · risco alto · alinhar com A02.** Testar 1→12→12,5, vazio versus zero, falha seguida de sucesso, conclusão imediata, troca de etapa, substituição e reabertura offline.

#### A05 · Fichas homônimas ficam indistinguíveis no mesmo destino — confirmado

**Evidência.** workout.ts:115–119 e App.tsx:1666–1684 validam a entrada sem comparar o nome com as vizinhas. storage.ts:664–679,755–782 move ou salva sem aplicar availableName de 682–691. Em memória, savePlan criou IDs 1 e 2 ativos chamados “Teste”, ambos sem objetivo. App.tsx:547–550 identifica a ficha por ID mas monta o rótulo com nome e objetivo.

**Impacto atual e futuro.** O filtro pode oferecer duas opções iguais para históricos distintos. Os IDs permanecem independentes. A regra explícita de desambiguação na restauração não define uma proibição geral de homônimos.

**Recomendação.** Definir com produto se homônimos no mesmo destino são permitidos. Se forem, diferenciar as opções com contexto da ficha. Caso contrário, conferir no destino dentro da transação, comunicar o conflito antes de salvar e preservar registros existentes. **Esforço médio · risco médio · depende da decisão sobre nomes.** Cobrir criação, edição, transferência, sem objetivo, objetivos diferentes, duplicação e restauração com sufixo 2.

#### A06 · Navegação e edição compartilham estados que precisam mudar juntos — risco potencial

**Evidência.** App.tsx:108–139,174–206,340–385,435–442 mantém screen separado de session, detail, summary, editing e reviewSelection. O retorno depende de detail.origin. ActiveWorkout:2257–2308,2354–2372,2594–2646 combina seleção, listas, folhas e rascunhos. findIndex pode retornar -1 e o acesso seguinte pressupõe exercício existente. PlanEditor:1534–1560,1586–1613 coordena picker, gravação e saída.

**Impacto atual e futuro.** Invariantes dependem de vários setters. Retirar um extra selecionado ou voltar de detalhes exige manter os dados da tela correspondente. Não foi observada queda. O efeito de retorno do editor reinstala o listener a cada render com limpeza, mantendo a versão recente de leave. Remover dependências indiscriminadamente pode capturar rascunho antigo.

**Recomendação.** Isolar primeiro transições de seleção e retorno em funções puras. Associar dados obrigatórios às rotas por união discriminada e representar apenas painéis mutuamente exclusivos em um estado. Reutilizar LibrarySheet e ExercisePicker. **Esforço grande · risco alto · após A02 e testes de A08.** Verificar voltar Android com teclado, painel, editor e resumo, exclusão intermediária, ordem por ID e preservação da revisão após detalhes.

#### A07 · Consultas periódicas processam todo o histórico — risco potencial

**Evidência.** storage.ts:1245–1308,1355 chama readReports sem current e só depois filtra o período. A consulta agrega esforços, classifica marcas com ROW_NUMBER e monta mapas. App.tsx:286–294,541–555 também carrega a lista completa antes dos filtros. A finalização já restringe parte da consulta com current.

**Impacto atual e futuro.** Trabalho e memória crescem com o histórico mesmo para uma semana. A fila única pode retardar operações seguintes. A magnitude em celular é desconhecida.

**Recomendação.** Medir histórico sintético de 100, 1.000 e 5.000 sessões. Se necessário, restringir as sessões retornadas e calcular separadamente os antecedentes necessários a recordes e comparações. **Esforço médio · risco médio · sem dependências.** Comparar resultados com a consulta atual em limites de mês, horário local, recorde anterior ao período, arquivadas, sessões parciais e sem carga.

#### A08 · A suíte não exercita a integração da interface com a persistência — risco potencial

**Evidência.** tests/skip.cjs:1–62 transpila módulos TS, injeta adaptador síncrono com BEGIN/COMMIT/ROLLBACK e getItem sempre nulo. Casos em 63–576 cobrem migrações simuladas, pulos, circuitos, ordem, notas, orientação, avulsas e revisão. Há falhas induzidas em 111–112,164–165,401–402. Não monta componentes nem abre o driver Expo real.

**Impacto atual e futuro.** A suíte detecta regressões de SQL e isolamento, mas pode continuar verde com falha de retorno, vibração, teclado, recuperação após encerrar processo ou importação antiga. A criação desde v0 não substitui uma migração com dados v15.

**Recomendação.** Reusar o adaptador para migração 15→16 com descanso, falha na renumeração CA-21 e importação legada. Testar transições e temporizadores em separado. Executar roteiro nativo no build instalado. **Esforço médio · risco baixo · sem dependências.** Confirmar que falhas induzidas revertem valores, IDs, ordem e descanso. Cobrir CA-07–21 e CA-22–42 por fluxo, incluindo modo avião e encerramento real.

#### A09 · Regras de série e atividade têm representações paralelas — oportunidade

**Evidência.** planEditor.ts:10–24 e workout.ts:144–145,295–296 repetem o teto 100 para séries. App.tsx:243–256 atualiza atividade incrementalmente e storage.ts:605–618 recompõe duração e contagem em SQL. A tela calcula elapsed e incrementa apenas para valor positivo. SQL descarta duração não positiva antes da soma. storage.ts:1223 limita o fim ao início ou a um instante posterior, evitando duração negativa.

**Impacto atual e futuro.** Uma mudança nas regras pode fazer o painel divergir após reabrir. Não encontrei divergência atual no cálculo de duração.

**Recomendação.** Compartilhar os limites que tenham o mesmo significado e comparar a projeção incremental com loadWorkout em testes. Considerar retornar a atividade recalculada da ficha ao finalizar. **Esforço pequeno · risco médio · sem dependências.** Testar 0/1/100/101 séries, parcial, pulados sem execução, relógio igual ou regressivo e conclusão completa com etapas.

#### A10 · Identidade do objetivo no histórico depende do texto — risco potencial

**Evidência.** storage.ts:249–257 registra objectiveId na sessão, mas readReports:1263–1270 seleciona o texto do objetivo sem o ID. App.tsx:547–551 agrupa e compara entry.objective, enquanto a ficha usa planId. workout.ts:1–2,306–312 distingue o título histórico do cadastro.

**Impacto atual e futuro.** Renomear divide um objetivo em rótulos distintos. Reutilizar o nome antigo pode agrupar objetivos diferentes. Isso é coerente com um filtro por nome histórico, mas ambíguo para quem busca uma entidade.

**Recomendação.** Definir se o filtro representa o nome da época ou a entidade. No segundo caso, transportar o ID já salvo e separar legados sem vínculo, preservando a legenda original. **Esforço médio · risco médio · depende da semântica do filtro.** Testar renomeação, nome reaproveitado, sessão antiga sem ID, sem objetivo e ficha movida.

### P3 — Baixo

#### A11 · Documentação mistura proposta e comportamento entregue — confirmado

**Evidência.** ANILHO_ESPECIFICACAO.md:3–18,28–30,130–132 mantém divisões, categorias sugeridas e calendário futuro. AGENTS.md:8–16,67–73 descreve execução direta, objetivos próprios e sequência. App.tsx:567–592 já exibe calendário de histórico. AGENTS.md:69 menciona a importação via AsyncStorage e não enumera preferências em App.tsx:2316–2322,2371–2396,2717–2725,2881. README.md:31–39 omite a suíte indicada no AGENTS.

**Impacto atual e futuro.** Um mantenedor pode tratar uma proposta D1–D6 como contrato vigente ou esquecer preferências ao revisar armazenamento. Calendário de frequência não implica agendamento de treino.

**Recomendação.** Registrar estado por decisão, diferenciar agenda de histórico e documentar chaves locais, sequência, exclusão com histórico preservado e comando da suíte. **Esforço pequeno · risco baixo · depende da validação das decisões de produto.** Conferir referências contra cadastro vazio, renomeação, calendário, arquivamento e restauração.

#### A12 · Adaptador de testes conhece manualmente o grafo de módulos — oportunidade

**Evidência.** tests/skip.cjs:30–46 mantém uma lista de módulos, transpila e executa com new Function. package.json:6–9 expõe apenas start e typecheck. Um novo import local pode resultar em undefined no adaptador antes de qualquer asserção.

**Impacto atual e futuro.** Mover uma função pura exige sincronizar o carregador. O nome skip.cjs já não descreve a abrangência da suíte.

**Recomendação.** Primeiro falhar com o nome de qualquer módulo não resolvido. Ao ampliar a suíte, compartilhar fixture e separar casos por comportamento com um comando único, mantendo o comando atual funcional. **Esforço pequeno · risco baixo · coordenar com A08.** Conferir descoberta dos 28 casos, isolamento entre bancos e diagnóstico de import ausente.

## TypeScript, dependências e configuração

- tsconfig.json:1–4 estende expo/tsconfig.base com strict. Não encontrei any explícito nas fontes nem declarações locais ou parâmetros sinalizados pela verificação adicional. Isso não prova que todo caminho seja alcançável. JSON.parse, genéricos de consulta, acessos por índice e asserções como allPlans! (App.tsx:435) não validam dados em execução. Priorizar A03 e A06. Tipos de formulário com strings e domínio com gramas inteiros têm funções distintas. Manter null diferente de zero.
- package.json:10–28 e manifesto instalado expo/bundledNativeModules.json concordam para React 19.3.0, React Native 0.88.2, AsyncStorage 2.2.0, expo-font 58.0.12, splash 58.0.16, SQLite 58.0.20, status-bar 58.0.6, safe-area 5.11.1 e SVG 15.16.0. Expo instalado 58.1.5. Pares declarados de React Native e lucide-react-native 1.91.0 compatíveis com React e SVG instalados. Inter 0.4.3 e Montserrat 0.4.2 importadas localmente (App.tsx:11–18). Esta comparação é local e não certifica builds.
- As 13 dependências de execução têm uso identificável. SVG atende ao gráfico e aos ícones. SQLite e AsyncStorage atendem a dados relacionais e preferências/importação. Não há justificativa para remover bibliotecas, adicionar um gerenciador global de estado ou substituir a navegação nesta etapa. app.json configura portrait, modo escuro, vibração e plugins de fonte, abertura e banco. eas.json define distribuição interna com APK Android.
- Não encontrei comentário comprovadamente obsoleto que exigisse correção isolada. A principal inconsistência de nomenclatura está em A12. Os tempos diferentes de desfazer em editor e treino pertencem a fluxos distintos. Evitar unificá-los sem requisito.

## Verificações e limites

| Verificação | Resultado observado |
|---|---|
| npm run typecheck | Saída 0, tsc --noEmit sem erros |
| node --test tests/skip.cjs | Saída 0, 28 passaram, 0 falharam, 0 ignorados, 0 cancelados, cerca de 2,6 s |
| node node_modules/typescript/bin/tsc --noEmit --noUnusedLocals --noUnusedParameters | Saída 0, sem diagnósticos |
| Experimentos adicionais em memória | A04 e A05 reproduzidos com fixture da suíte e adaptador instrumentado apenas no processo Node |
| Inspeção estática | Imports, chamadas de hooks, tamanhos, configurações, manifestos locais, referências e caminhos de erro |

Para repetir os experimentos, usar fixture de tests/skip.cjs:48–61. Salvar nova ficha “Teste” sem objetivo com bloco kind exercise, exercício A, uma série de 1 kg × 8 e descanso 60 s. Listar IDs e nomes. Iniciar a ficha 1, contar chamadas a db.prepare apenas durante saveSet da primeira série com 2 kg × 8 e complete false. A contagem exclui exec de controle transacional. Uma primeira sondagem manual forneceu bloco sem o invólucro de PlanBlockDraft e falhou na validação. Foi repetida com a estrutura correta e descartada como evidência de defeito.

O SQLite do Node emitiu aviso de API experimental. Os testes usam :memory: e simulam reabertura da camada sobre a mesma conexão. Não foram usados dados do usuário. Não foram executados instalação, atualização, exportação, build, Expo Go, testes em aparelho, benchmark nativo, medição de cobertura ou auditoria externa de versões. Não há aprovação de CA em dispositivo. A análise de hooks foi manual, sem lint exaustivo. Não houve mudança em código, schema ou dependências.

## Plano incremental e checklist

Manter a aplicação Expo e a fila única. A fronteira mais útil é separar a decisão de tela da gravação e do tratamento do resultado. O padrão de planChanges.ts permite testar decisões sem montar React. Extrair código de storage somente quando houver testes para o contrato da consulta ou transação. Preservar uma única conexão coordenada e evitar filas por módulo.

1. [ ] **A01** — Preservar a base e reproduzir os 28 testes em ambiente limpo.
2. [ ] **A08, A12** — Acrescentar testes de caracterização de falhas, migração e recuperação antes de mexer na navegação.
3. [ ] **A02, A03** — Garantir saída segura, recuperação de leitura e ausência de reenvio após commit. Validar rascunhos antigos sem apagar dados.
4. [ ] **A04, A09** — Medir digitação e conclusão, comparar projeções antes e após reinício e manter o envio em um toque.
5. [ ] **A05, A10, A11** — Registrar decisões sobre nomes, identidade histórica e escopo vigente antes de alterar filtros ou validações.
6. [ ] **A06** — Separar transições de treino e editor em mudanças pequenas. Conferir teclado, modais, retorno e seleção a cada mudança.
7. [ ] **A07** — Medir consultas com volume crescente. Otimizar apenas com custo observado e paridade de resultados.
8. [ ] **Aceite transversal** — Em Android e iOS instalados, abrir em modo avião desde a primeira execução, criar objetivo vazio, renomear, usar fichas homônimas em objetivos distintos, arquivar e restaurar com conflito. Fechar durante descanso ativo e pausado, retomar, concluir com um toque e conferir histórico, recordes, sequência e independência da ficha. Repetir após migração com registros legados.

**Critério para avançar.** Uma falha recuperável deve deixar o usuário em uma tela utilizável, com os dados persistidos preservados, sem duplicar operações e sem acrescentar toques ao fluxo normal.

## Acompanhamento A02 · P1 · recuperação de operações

Base 5aedc7f, com B01 e B02. Implementado e testado em Node, com aceite nativo pendente. O diagnóstico original permanece acima.

### Causa e reprodução anterior

O mesmo catch recebia a rejeição da tarefa e a exceção em accept. retry.current guardava o comando completo e impedia perform e goBack, inclusive pelo listener Android. A fila SQLite podia estar livre. Em ensaio por stdin, transpilei run e goBack originais com setters simulados e a fixture SQLite em memória. Após duplicatePlan(1), forcei uma exceção em accept. Voltar não chamou setScreen. Acionar retry.current produziu Teste (cópia) de ID 2 e Teste (cópia 2) de ID 3. Isso confirmou a hipótese da auditoria sem montar React Native.

### Estratégia e fluxos

| Situação | Comportamento |
|---|---|
| Inicialização | loadWorkout abre e migra se necessário. Sem estado carregado, oferecer nova abertura. Voltar no Android ocioso fica com o sistema. |
| Consultas | loadPlanDraft, listHistory, loadStatistics, loadHistoryEntry, lastTraditionalSet e loadPrevious admitem nova leitura e cancelamento. Voltar invalida a resposta pendente. As consultas locais da biblioteca e de PlanReview mantêm proteção de desmontagem. |
| Validação e regra de negócio | Validação de campo permanece no formulário. WorkoutRuleError identifica mensagens de domínio controladas. CadenceError mantém o aviso específico de B02. Falhas técnicas usam mensagens genéricas. |
| Rejeição antes da gravação ou rollback | Encerrar a espera, manter entradas e permitir ação explícita. Não guardar uma função de repetição da escrita. Preservar o tratamento local da revisão quando a escrita é rejeitada. |
| Resultado incerto | Conferir na fila se a conexão ainda está em transação. Reverter uma transação pendente antes de consultar o recibo temporário. Se a consulta falhar, verificar novamente antes de executar outro trabalho. Recarregar dados repete a verificação. |
| Gravação confirmada | O resultado já contém os IDs da transação. startWorkout publica a sessão antes de consultar referências por ID. Uma falha nessa consulta conserva Retomar treino. |
| Falha em accept após escrita | Recarregar biblioteca, atividade, estado da sessão e bloqueios com loadWorkout. Na mesma sessão ativa, reler referências por ID e abrir a lista sem desmontar o treino. Nos demais casos, voltar ao início. Uma finalização recuperada pode exigir consultar o histórico para ver o resultado. |
| Recuperação persistente | Confirmar a saída quando há risco de perder texto. Após sair de uma verificação ou recarga inconclusiva, restringir alterações até recarregar. Histórico e Evolução podem ser consultados se a fila estiver disponível. Um rascunho que rejeita a leitura permite cancelar sem regravar o conteúdo. |

As escritas incluem objetivos, criação, edição, descarte de rascunho, duplicação, movimentação, atribuição, arquivamento, restauração e exclusão de fichas. No treino incluem início, conclusão e reabertura, etapas, cargas, inclusão, remoção e restauração de séries, exercícios extras, troca, ordem, pulos, observação, descanso, finalização e descarte. A revisão consome a referência na sua própria transação. Edições imediatas e rascunhos usam a mesma fila com indicadores locais. Preferências no AsyncStorage são atribuições separadas e não entram no recibo SQLite.

### Implementação e arquivos

- src/operations.ts controla exclusão de toques, geração, cancelamento e separação entre tarefa e aplicação do resultado. Somente leituras, abertura e recarga podem fornecer retry.
- App.tsx integra as ações, o retorno físico, a recarga e as confirmações. Conserva os painéis de nota, extra, descanso e ordem até receber o resultado. A digitação usa identidade da entrada para ignorar retornos antigos.
- src/storage.ts mantém o esquema persistente v21. Cada comando transacional grava um número exclusivo da fila em uma única linha TEMP na mesma transação. O token anterior permanece se houver rollback. A fila confere o token antes de liberar a próxima operação em caso de erro na confirmação. O recibo permite distinguir duas duplicações legítimas da mesma origem. Sua validade termina com a conexão. Após reiniciar, a fonte de verdade é a base persistida, sem reenvio de comandos. O resultado completo de saveSet é produzido dentro da transação.
- src/PlanReview.tsx encaminha a incerteza para verificação antes de oferecer outra atualização. tests/skip.cjs simula erros antes e depois do commit e indisponibilidade da verificação. AGENTS.md e ANILHO_ESPECIFICACAO.md §4.9 registram o contrato.

### Verificações

Node 22.21.0, adaptador node:sqlite experimental, dados sintéticos em :memory:. Nenhuma dependência adicionada.

| Comando | Resultado |
|---|---|
| npm run typecheck | Sem diagnósticos |
| node --test --test-name-pattern=A02 tests/skip.cjs | 9/9 |
| node --test --test-name-pattern=B01 tests/skip.cjs | 9/9 |
| node --test --test-name-pattern=B02 tests/skip.cjs | 8/8 |
| node --test tests/skip.cjs | 54/54, zero falhas, pulos e cancelamentos |
| npx expo export --platform all --output-dir .expo-export | Saída 0, bundles Hermes Android e iOS |

Os nove casos exercitam leitura permanente e transitória, cancelamento, retorno obsoleto, toque concorrente, falha em accept e na recarga, verificação adiada, rejeição no commit, preservação de entrada no controlador, continuidade da fila, criação e cópia única, arquivo e restauração, retomada, alterações da sessão, série com descanso, finalização única e revisão. A simulação da entrada não monta campos nativos. O ensaio posterior de duplicação resulta em apenas dois IDs, original e cópia.

### Riscos e roteiro de aceite em aparelho

Usar build instalado de teste, dados descartáveis, Android e iOS em modo avião. Injetar falhas somente na cópia de teste. Comparar IDs, contagens e prazos antes e depois de reabrir o processo.

1. Fazer a primeira chamada de loadWorkout rejeitar. Conferir ausência de comandos sobre base vazia e tentar novamente. Inserir conteúdo truncado em plan_draft de uma ficha sintética. Tentar abrir duas vezes, cancelar, usar Voltar físico e abrir outra ficha. Conferir o texto bruto intacto.
2. Atrasar loadHistoryEntry, voltar antes da resposta, abrir Evolução e liberar a leitura. A tela nova deve permanecer. Repetir com falha transitória e Tentar novamente. Conferir cancelamento pelo Android, alertas com TalkBack e VoiceOver e teclado em tela pequena.
3. Lançar erro no início de accept após duplicatePlan. Falhar também a primeira recarga. Tocar duas vezes, recarregar e conferir exatamente uma cópia. Repetir simulando resposta perdida após COMMIT e indisponibilidade do recibo. Sair com confirmação e verificar que só consultas são possíveis até recarregar.
4. Fazer loadPrevious falhar após iniciar. Cancelar, retomar e conferir uma única ativa. Digitar 12,5 kg e 7 repetições, induzir rollback ao inserir rest, conferir os campos, retirar falha e concluir com toque duplo. Repetir com falha após commit. Conferir uma conclusão e o mesmo prazo após reinício, inclusive com descanso pausado.
5. Induzir rejeições ao salvar objetivo, ficha com orientação, rascunho, nota multilinha, exercício extra, ordem e descanso. Conferir texto e seleção, cancelar a saída e salvar. Remover e desfazer série, substituir e conferir cargas e referências. Não oferecer nova execução automática.
6. Falhar a atualização da tela após finalizar. Conferir histórico único e ausência de ativa. Em outro treino, editar metas da revisão, abrir detalhes e voltar, induzir falha ao atualizar a ficha e conferir aplicação única e histórico intacto. Repetir com rascunho conflitante e cadência inválida conforme B02.

Permanecem sem comprovação a ponte Expo, WAL em disco, erro real de E/S, morte do processo, latência da escrita TEMP adicional por comando e interação dos modais com o retorno físico. Uma promessa que nunca termina ainda pode reter a fila. A recuperação cobre exceções na aplicação do resultado, sem capturar falhas posteriores de renderização React. A03 deve validar estruturas de rascunhos, referências e legado, inclusive JSON válido com arrays ou campos ausentes, preservar originais e distinguir ausência de incompatibilidade. Sem reparo automático nesta etapa.

## Acompanhamento da correção A03 · P1

### Causa e alcance

O tipo SavedPlanDraft era atribuído por asserção ou anotação na leitura. O editor e a troca de objetivo percorriam blocos sem comprovar sua forma. A revisão verificava os arrays externos e lia elementos antes de comparePlan. O importador v1 tolerava linhas sem correspondência, usava a primeira duplicata e substituía entradas inválidas por carga vazia ou meta. B01 (cbd9a5f), B02 (5aedc7f) e A02 (ad2a55a) já protegiam, respectivamente, a migração, a cadência e a recuperação de operações.

### Matriz de leitura

| Origem e consumidor | Proteção anterior | Tratamento atual |
| --- | --- | --- |
| plan_draft.content em loadPlanDraft e assignPlan | Parcial, apenas cadência após conversão direta | readDraft distingue linha ausente, sintaxe e estrutura. isSavedDraft valida cabeçalho, objetivo opcional, blocos, IDs, estações, orientações, metas, descanso e métodos. |
| Mesmo escopo em savePlanDraft, savePlan, discardPlanDraft e deletePlan | Sem proteção estrutural do conteúdo anterior | Releitura transacional antes de sobrescrever ou remover. Um erro mantém a ficha e o texto original. |
| Migração 12 → 13 | B01 protegia sintaxe, escopo e campos externos com CASE e json_valid | Mantém a verificação SQL e preserva o modelo se a estrutura interna for desconhecida. |
| plan_baseline.snapshot em readReview e updateFromWorkout | Parcial, forma externa, cadência, IDs e metas sobreviventes | isBaseline verifica cabeçalho, posições, circuitos contíguos sem sobreposição, ocorrências, séries, cargas, repetições, métodos e listas de IDs. comparePlan confere vínculos e metas. A aplicação repete a leitura e verifica a ficha atual. |
| plan_exercise.tempo e session_set.tempo | B02 completa para a cadência | readTempo usa decode e isTempo, mantém a compatibilidade do método, o contexto de CadenceError e a distinção de NULL. |
| AsyncStorage anilho.session.v1 na versão zero | Parcial, cabeçalho e coerções por linha | isPrototype confere data, IDs, pares exercício/série, valores, conclusão e descanso exclusivo ligado a uma conclusão. Importa o lote validado em transação ou avisa e mantém a fonte. |
| AsyncStorage de vibração e incremento em App.tsx | Comparação literal para vibração e lista numérica para incremento | Só o texto true ativa vibração. O incremento exige a representação textual de uma opção disponível. Nenhuma gravação na leitura. |

A produção centraliza JSON.parse em decode com resultado unknown. A ausência da linha ou chave é tratada antes da leitura. Um invólucro diferencia JSON nulo de sintaxe inválida. Os textos do editor podem estar incompletos, inclusive fases de cadência, contagem, carga e repetições. A validação final continua em validatePlan. A carga vazia continua distinta de zero.

JSON.stringify grava rascunhos, cadência e referência. Os demais usos produzem chaves de interface, uma comparação ordenada de estruturas e o parâmetro transitório de json_each na reordenação. Não há conversão direta do JSON persistido com as. Os tipos genéricos das consultas relacionais continuam sendo contratos com o SQLite. A verificação de integridade geral das linhas relacionais permanece fora deste item.

### Arquivos e evidências

- src/persisted.ts concentra os validadores e as classes de erro compartilhadas. src/storage.ts preserva os exports, a fila, o recibo e o esquema v21. App.tsx apresenta o aviso da importação e src/PlanReview.tsx comunica a indisponibilidade da referência sem impedir a saída. AGENTS.md e ANILHO_ESPECIFICACAO.md registram as regras.
- Antes da mudança, três testes A03 em tests/skip.cjs falharam. Um objeto vazio provocou TypeError ao acessar blocks, um exercício nulo provocou TypeError em tempo e a importação ilegível não gerou aviso. Na primeira suíte após a mudança, a mensagem do limite de 500 caracteres perdeu especificidade. A mensagem foi recuperada e o teste original passou.
- Sete testes A03 cobrem formatos incompatíveis, leitura e gravações bloqueadas, isolamento de escopos, reabertura, referências internas, ida e volta dos serializadores, legado esparso, pausa, descanso ativo e falha antes do commit. B01 ganhou um caso com bloco nulo. Todos usam dados sintéticos e DatabaseSync em memória.
- Node 22.21.0. npm run typecheck passou. node --test tests/skip.cjs passou em 62/62. Execuções filtradas com --test-name-pattern passaram em B01 10/10, B02 8/8, A02 9/9 e A03 7/7. Os grupos fazem parte do total. Não há outra suíte em tests. npx expo export --platform all --output-dir .expo-export gerou Android e iOS.

### Riscos residuais e roteiro em aparelho

A compatibilidade v1 segue o modelo e os exemplos disponíveis no repositório. Não há amostra real de cada versão do protótipo. O aviso ocorre na abertura que processa a versão zero. A chave permanece intacta, sem reconciliação automática posterior (B03). Não há reparo automático de registros incompatíveis. A releitura no salvamento automático acrescenta uma consulta e validação por gravação. Reabrir o adaptador em memória não simula a morte do processo, WAL em disco, a ponte Expo ou a navegação nativa.

Pendências em Android e iOS instalados, com bases de teste isoladas e modo avião

1. Criar objetivo vazio, renomear com fichas e abrir homônimas. Salvar campos incompletos, orientação multilinha, circuito vazio, drops, pausa e cadência. Encerrar e retomar. Conferir carga vazia e zero.
2. Abrir um rascunho incompatível, fechar o aviso e usar Voltar. Tentar mudar o objetivo e excluir a ficha. Conferir o conteúdo após reinício e editar outra ficha. Repetir com migração 12 → 13 e sessão com descanso.
3. Finalizar com referência válida, voltar dos detalhes e aplicar uma vez. Repetir com referência incompatível, sair e conferir ficha, histórico e treino. Verificar os avisos de cadência e a recuperação A02 após interrupção.
4. Em instalações separadas, importar sessão v1 com pausa e com descanso ativo. Introduzir linha inválida, verificar aviso, ausência de sessão parcial e preservação da chave. Medir a resposta do salvamento automático em ficha longa.
