# Anilhô

## Prioridades do produto

- Faça o fluxo principal funcionar sem conexão desde a primeira abertura. Mantenha os dados de treino no aparelho.
- Registre séries com poucos toques. Permita editar carga e repetições na tela de treino e concluir em um toque quando os valores já estiverem preenchidos.

## Protótipo atual

- `index.ts` inicia o app Expo com TypeScript. `app.json` define a configuração nativa. `App.tsx` concentra a navegação, Minhas fichas, os editores, o treino ativo, o resumo, o histórico e o detalhe da sessão.
- `src/ui.tsx` reúne os componentes compartilhados, `src/RestTimer.tsx` contém o cronômetro e `src/theme.ts` define os tokens de cor e tipografia. `assets/` contém os PNGs usados pelo app e `brand/` reúne o kit vetorial.
- Minhas fichas lista os cards de objetivos. Ao abrir um card, o usuário vê as fichas do objetivo. Objetivos podem ser cadastrados sem fichas e renomeados. Fichas sem vínculo ficam em **Fichas sem objetivo**. Objetivos diferentes podem ter fichas com o mesmo nome.
- O editor permite criar fichas, editar exercícios individuais e mudar o objetivo associado. O app começa sem objetivos ou fichas cadastrados e permite duplicar fichas.
- As fichas são executáveis diretamente, sem múltiplas divisões. O app já inclui biblioteca local de exercícios, circuitos, drop set, rest-pause, super slow, rascunhos, histórico, gráficos e recordes pessoais.
- O menu da ficha pede confirmação para arquivar e bloqueia a ficha com sessão em andamento. Em **Minhas fichas → Fichas arquivadas**, é possível consultar a prévia, restaurar ou duplicar como nova ficha ativa. A restauração mantém o ID e a posição no objetivo original, ou volta sem objetivo se ele estiver indisponível. Em conflito com um nome ativo no destino, acrescente “(restaurada)” e numere a partir de 2 se necessário. Use o código para conferir o comportamento atual e a especificação para consultar as propostas e decisões D1 a D6.

## Substituição no treino ativo

- Use `canReplaceExercise` na interface e na transação de `replaceExercise`. A troca exige uma ocorrência individual com séries tradicionais, todas pendentes. Bloqueie a ocorrência inteira se houver circuito, drop set, rest-pause, super slow ou série concluída ou interrompida.
- Em **⋯ → Substituir exercício**, reutilize `ExercisePicker` com busca por nome e prioridade para o grupo muscular do exercício atual. Exclua o exercício atual. Voltar cancela. Tocar no substituto confirma.
- Altere apenas a posição escolhida na sessão ativa. Preserve a ficha, as demais ocorrências, as séries, as metas de repetições e o descanso. Limpe as cargas planejadas e digitadas, inclusive nos rascunhos da tela. Recarregue a referência anterior pelo ID do substituto.
- Permita novas trocas enquanto a ocorrência continuar elegível. Mostre “No lugar de…” no treino e no detalhe do histórico quando o ID atual diferir do original.

## Exercícios adicionados no treino ativo

- Siga a seção 4.3. Reserve IDs `extra-` em `session_exercise` para inclusões durante a sessão. Preserve as posições restantes após remover. Use `canRemoveExtra` na tela e na transação.
- Teste inclusões repetidas, remoção intermediária, bloqueio após conclusão, retomada offline com descanso, falha ao inserir séries e finalização parcial. Reinicie a ficha e confira o último registro.

## Séries no treino ativo

- Use `canEditSets` na interface e nas transações. A ocorrência deve ser individual e ter apenas séries tradicionais. Circuitos, drop set, rest-pause e super slow bloqueiam a ocorrência inteira. A conclusão de séries bloqueia a substituição, mas permite adicionar séries e remover as pendentes.
- Em **+ Adicionar série**, acrescente uma avulsa editável ao final em um toque. Copie carga e repetições da conclusão mais recente da ocorrência. Se não houver conclusão, use a última meta planejada restante. Se restarem apenas avulsas pendentes, use os valores salvos da última. Preserve carga em branco e zero como valores distintos.
- Em **⋯ → Remover série**, aceite somente pendentes e mantenha pelo menos uma série. Renumere sem trocar os IDs restantes. Ofereça **Desfazer** com `useActionTimeout(6000)` e restaure ID, posição, metas e valores salvos. A opção é temporária e fica em memória.
- Grave cada operação imediatamente na fila transacional de `src/storage.ts`. Em `addSet`, valide `expectedLastId` além da proteção de 500 ms na tela. Em `removeSet` e na restauração, mantenha a renumeração na mesma transação da alteração. O esquema v16 já comporta essas operações.
- Altere apenas a ocorrência da sessão ativa. Preserve a ficha, as demais ocorrências e o descanso configurado ou em andamento. Recalcule progresso, pendências e finalização a partir da sessão relida. Conte as avulsas concluídas nas métricas do exercício efetivo, inclusive após substituição.

## Exercícios pulados

- Siga a seção 4.4. Use `canSkipExercise` na tela e em `setExerciseSkipped`. Altere apenas a ocorrência individual com pendências. Preserve as séries, a ficha e o cronômetro. Não pule estações de circuito.
- Use `nextSessionSet` para a navegação automática. Conte todas as pendências na finalização e mantenha os pulados no detalhe. Sessões sem execução com pulados ficam no histórico sem avançar a sequência.
- Execute `node --test tests/skip.cjs` e confira CA-22 a CA-25 em aparelho.

## Ordem do treino ativo

- Em **Opções do treino → Reordenar exercícios**, use o ReorderList com rascunho local e um bloco por circuito. Ao salvar, envie os IDs das ocorrências para reorderExercises e preserve a seleção pelo ID.
- Mantenha position estável para séries e circuitos. Ordene por displayOrder, com os nulos no fim por position. Para extras, use a maior position existente mais um. A fila segue os blocos e, dentro de circuitos, a volta e a estação.
- Execute node --test tests/skip.cjs e confira CA-26 a CA-28 em aparelho.

## Observações na sessão

- Siga a seção 4.6. Use saveExerciseNote com o ID da sessão e o ID estável da ocorrência. Confira o libraryId efetivo. A substituição exige confirmação quando há texto e limpa a observação na mesma transação.
- Em readPrevious, consulte a última ocorrência com série completa, inclusive circuitos e métodos especiais. Não filtre por texto preenchido nem misture observações com séries de gráficos. Execute node --test tests/skip.cjs e confira CA-29 a CA-31 em aparelho.

## Orientação da ficha

- Siga a seção 4.7. Mantenha guidance por ocorrência no editor e no rascunho, inclusive por estação. Limite a 500 caracteres e salve texto em branco como NULL.
- Copie guidance ao duplicar a ficha e ao iniciar a sessão. Em readSession, oculte a cópia enquanto o exercício for substituto. Preserve o valor armazenado para o retorno ao original. Não use note, readPrevious ou configurações anteriores para propagar orientações.
- Execute node --test tests/skip.cjs e confira CA-32 a CA-36 em aparelho, incluindo retomada em modo avião.

## Atualização opcional da ficha

- Preserve a seleção e as metas editadas ao voltar dos detalhes. Confira os IDs e as metas das séries capturadas, o conteúdo atual da ficha e a existência de rascunho no escopo da própria ficha. Em conflito, preserve ficha, rascunho e histórico.
- Siga a seção 4.8. Use src/planChanges.ts para comparar a referência imutável com a sessão final e montar a prévia. Use src/PlanReview.tsx apenas no resumo. Não derive metas dos registros executados.
- A migração 20 → 21 cria plan_baseline e gatilhos de invalidação. Capture a ficha e os IDs das séries na abertura. Não reconstrua referências antigas. Em updateFromWorkout releia a sessão finalizada e valide a referência na fila transacional. Reutilize writePlanBlocks e consuma a referência na mesma transação.
- Execute node --test tests/skip.cjs e confira CA-37 a CA-42 em aparelho, inclusive em modo avião.

## Leitura segura da cadência

- Em plan_exercise.tempo e session_set.tempo, só NULL do SQLite representa ausência. Use readTempo e isTempo. Valide as quatro fases e a compatibilidade do método antes de expor uma ficha ou sessão. Rascunhos mantêm as fases como texto, inclusive campos em edição.
- Isole CadenceError apenas na listagem e na abertura. Mantenha o aviso com a identificação do registro. Não enfileire nova tentativa automática nem converta uma ocorrência inválida em tradicional. Uma sessão bloqueada continua ativa no banco e impede novo início.
- Em comandos, releia a entidade inteira na transação e recuse alterações destrutivas ou cópias de dados inválidos. Não repare o JSON durante a leitura. Execute node --test --test-name-pattern=B02 tests/skip.cjs.

## Recuperação de operações (A02)

- Use Operations para comandos da tela. Declare explicitamente as leituras repetíveis. Separe gravações de consultas posteriores e de accept. Nunca guarde um comando de escrita em Tentar novamente. Cancele leituras antigas por geração e bloqueie toques concorrentes durante a gravação.
- Mantenha a fila única de access. O recibo em temp.write_receipt pertence à conexão, participa da transação e nunca substitui os dados de domínio. Na dúvida, verifique o fim da transação e o recibo antes do próximo acesso. A verificação de UnconfirmedWrite deve devolver a mesma forma de resultado do comando. Monte o resultado dentro da transação.
- Preserve formulários até confirmação, confirme saídas com perda de edição e mantenha avisos de cadência identificáveis. Se accept falhar após a gravação, recarregue o estado persistido. Não libere comandos com estado desatualizado. Não mostre mensagens do driver.
- Execute node --test --test-name-pattern=A02 tests/skip.cjs e a suíte completa. Teste Voltar no Android, painéis, encerramento e retomada em modo avião conforme o acompanhamento A02 da auditoria 01.

## Dados serializados (A03)

- Em src/persisted.ts, trate a saída de decode como unknown. Diferencie ausência de linha ou chave, erro de sintaxe e formato incompatível. Nunca use asserção de tipo para aceitar dados externos.
- Valide o rascunho completo com isSavedDraft. Preserve textos em edição, séries ocultas, circuitos em construção e campos opcionais. Releia o escopo com readDraft na transação antes de substituir, mover ou apagar. Preserve o modelo na migração 12 → 13 em caso de dúvida.
- Valide a referência com isBaseline antes de comparePlan, inclusive na aplicação. Não reconstrua referências. Mantenha CadenceError e os avisos do resumo. Use WorkoutRuleError para falhas locais identificáveis.
- Valide a sessão v1 inteira com isPrototype antes de importar. Aceite linhas esparsas do modelo original. Preserve a chave do AsyncStorage e recuse o lote se houver duplicatas, valores incompatíveis ou descanso sem conclusão correspondente.
- Execute node --test --test-name-pattern=A03 tests/skip.cjs e a suíte completa. Confira também B01, B02 e A02, a saída dos avisos e a retomada offline em aparelho.

## Dados locais

- `src/workout.ts` reúne tipos, validações e formatação. A interface usa kg e aceita vírgula ou ponto como separador decimal. O banco armazena a carga em gramas inteiros, com `null` para carga em branco.
- `src/storage.ts` usa `expo-sqlite` com o banco `anilho.db`. Reaproveite a fila de acesso e as transações desse módulo. O AsyncStorage é usado para importar a sessão do protótipo anterior.
- O esquema atual é a versão 21 de `PRAGMA user_version`. A migração 19 → 20 adiciona guidance TEXT anulável em plan_exercise e session_exercise, sem preenchimento retroativo. A migração 18 → 19 adiciona `session_exercise.note` como texto opcional. A migração 17 → 18 acrescenta `session_exercise.displayOrder` anulável. A migração 16 → 17 adiciona `session_exercise.skipped` com padrão 0. A versão 16 adiciona `session_exercise.originalLibraryId` e `originalName`, ambos inicialmente nulos. Preencha-os na primeira troca e preserve-os nas seguintes. Use `libraryId` e `name` para o exercício efetivo. Histórico, gráficos e recordes pessoais seguem o `libraryId` efetivo.
- A versão 15 adiciona `plan.archivedAt` (milissegundos UTC, `NULL` para fichas ativas). Mantenha a posição das arquivadas reservada no índice único. Considere apenas fichas ativas ao listar para treino, reordenar e calcular a sequência automática. Preserve todas as sessões nas consultas de histórico, gráficos e recordes. A versão 14 salva autoSequence por objetivo e registra o objectiveId da sessão no início. A ordem das fichas usa objectivePosition. Os objetivos são entidades próprias ligadas às fichas por `objectiveId`. Use o ID para identificar o objetivo e a normalização de `objectiveKey` ao comparar nomes. A versão 5 adiciona a configuração do rest-pause e reaproveita as etapas do drop set para armazenar os blocos adicionais.
- O banco permite uma sessão ativa por vez. Ao iniciar, copie os dados da ficha para a sessão. Preserve essa cópia ao editar fichas ou renomear objetivos, para manter a sessão em andamento e o histórico como foram registrados.

## Comandos na raiz

- `npm ci` instala as dependências do lockfile. `npm start` abre o servidor Expo para uso com o Expo Go.
- Use Node.js 22.21 ou mais recente e Expo Go compatível com o SDK 58 para desenvolvimento em aparelho.
- `npm run typecheck` verifica os tipos. `npm run test:node` executa `tests/skip.cjs` e `tests/regression.cjs`, incluindo o SQLite do Node. `npm run test:regression` roda a mesma suíte, pois há regressões nos dois arquivos.
- `npm run test:ui` executa o Jest em `tests/ui/**/*.test.tsx`. Use `npm run test:ui -- --detectOpenHandles` para investigar recursos que impedem a saída.
- Durante o desenvolvimento, restrinja o escopo com `node --test --test-name-pattern=A02 tests/skip.cjs tests/regression.cjs` (troque o ID conforme o caso) ou `npm run test:ui -- workout-recovery` para o arquivo de recuperação do F02.
- `npm test` executa Node e Jest. Rode `npm run check` após alterações relevantes de código ou testes para verificar também os tipos.
- `npm run check:export` exporta os bundles de Android e iOS para `.expo-export`. Rode `npm run check:release` antes de publicar e após mudanças que afetem o empacotamento. Esse comando executa `check` seguido de `check:export`.
- `npm run test:performance` seleciona as guardas estruturais F07 e D02 no SQLite do Node. Elas também rodam em `test:node` e `check`. Use escopo, volume e crescimento do trabalho como critérios, sem limites de latência no CI.
- `npm run benchmark` roda os ensaios sintéticos de desktop sob demanda. `npm run benchmark:history` isola o RD01 com 5.000 sessões, 100.000 séries e páginas de 30. Compare revisões na mesma máquina, com o mesmo Node e SQLite, em rodadas seriais e sem instrumentação de cobertura. Consulte o acompanhamento F07 na auditoria 06 para o roteiro em aparelho.
- `npm run coverage:node` e `npm run coverage:ui` geram relatórios em `coverage/node` e `coverage/ui`. `npm run coverage` roda as duas medições. Os relatórios incluem HTML, JSON e LCOV. Os comandos de checagem habituais continuam sem instrumentação.
- Inclua `App.tsx`, `index.ts` e os módulos `.ts` e `.tsx` de `src/` nos relatórios. No Node, use `loadSource` para executar módulos inteiros com dependências simuladas e estado isolado. Recortes textuais ficam sem contadores. Preserve os arquivos com zero execuções e mantenha os resultados das duas suítes separados. Ao mudar o carregador ou o transformador, repita a prova de mapeamento no acompanhamento F04 da auditoria 06.
- Preserve os testes de domínio e de interface. Ao corrigir um defeito, adicione um teste de regressão quando houver infraestrutura adequada. Não enfraqueça testes para fazê-los passar. Informe falhas e validações não executadas e mantenha os testes em aparelho para comportamentos nativos.

## Testes de interface

- Consulte os guias da versão instalada em `node_modules/@testing-library/react-native/docs/`, começando por `guides/llm-guidelines.md`. Aguarde as APIs assíncronas do RNTL, inclusive na desmontagem.
- Exercite o App e Operations reais. Consulte a tela por papel, nome acessível, rótulo ou texto. Use promessas controladas para gravações pendentes e erros sintéticos para recuperação. Confira o estado visível e a quantidade de chamadas. Conte separadamente ajustes persistidos durante a edição e comandos de conclusão.
- Mantenha os testes de transações, recibos e migrações na suíte Node/SQLite. A remontagem com a fixture de interface simula a releitura de uma sessão. Para validar encerramento do processo e retomada em modo avião, use um build instalado.

## Como evoluir o app

- Reaproveite componentes, padrões de interação e tokens existentes. Siga o manual visual, com Montserrat nos títulos, Inter na interface e ações de treino fáceis de alcançar.
- Em mudanças de persistência, preserve os registros já salvos e use migrações versionadas quando o esquema mudar. Em um build instalado, verifique o fluxo afetado em modo avião, incluindo fechar e reabrir o app para conferir a recuperação dos dados.
- Em mudanças nas fichas ou objetivos, confira o cadastro de um objetivo vazio, a renomeação com fichas vinculadas e a abertura de fichas com o mesmo nome em objetivos diferentes. Ao testar uma migração, inclua fichas sem objetivo, histórico e uma sessão ativa com descanso. Confira também a sequência após arquivar, a restauração com nome em uso e a independência da cópia ativa de uma ficha arquivada.
- Ao testar substituições, cubra a migração 15 → 16 com sessão ativa, trocas sucessivas, falha entre as duas atualizações, retomada offline e isolamento das cargas e dos recordes. Veja CA-07 a CA-11 na especificação.
- Ao testar séries no treino ativo, siga a seção 4.2 e os critérios CA-12 a CA-21. Cubra conclusão fora de ordem, toques repetidos, desfazer, falha na renumeração, retomada em modo avião e histórico após substituição.

## Referências

- [Especificação da primeira versão](ANILHO_ESPECIFICACAO.md)
- [Manual de identidade visual](ANILHO_IDENTIDADE_VISUAL.md)
