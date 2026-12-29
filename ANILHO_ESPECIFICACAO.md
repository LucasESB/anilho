# Anilhô — Especificação da primeira versão

**Status:** proposta para validação · **Plataformas:** Android e iOS

O Anilhô permite montar uma ficha de musculação, executá-la na academia e consultar o que foi registrado. A V1 funciona integralmente com dados locais, desde a primeira abertura após a instalação. As regras de produto abaixo são propostas. Os itens **[D1]** a **[D6]** identificam decisões que precisam de validação antes da implementação.

## 1. Escopo

| Área | Entrega proposta |
| --- | --- |
| Início | Atalho para iniciar ficha recente ou retomar uma sessão em andamento. |
| Fichas | Criar, editar, duplicar, arquivar e restaurar. Organizar exercícios, séries, metas, descansos, divisões e circuitos. |
| Biblioteca | Buscar um catálogo inicial incluído no app e cadastrar exercícios locais. |
| Treino ativo | Ver a prescrição e o registro anterior, editar carga e repetições no próprio contexto, concluir ou reabrir séries, adicionar séries avulsas, remover séries pendentes, desfazer a remoção, substituir exercícios individuais elegíveis e controlar o descanso. |
| Resumo e histórico | Consultar sessões por data e os registros concluídos por exercício, com carga e repetições. Exibir duração e contagem de séries no resumo. |
| Ajustes | Definir descanso padrão e preferências de feedback disponíveis no aparelho. |

Ficam para versões futuras conta, nuvem, sincronização, backup e exportação, compartilhamento, prescrição automática, calendário, gráficos avançados e tema claro completo. **[D1]** Validar catálogo inicial, histórico como primeira entrega de evolução e uso exclusivo de quilogramas.

## 2. Identidade e interação

Seguir o [manual de identidade visual](ANILHO_IDENTIDADE_VISUAL.md) e o [kit de marca](brand/README.md). A interface usa fundo escuro #09090B, superfícies neutras e CTA azul #3B82F6 com conteúdo escuro. Títulos usam Montserrat, a interface usa Inter e os números do treino usam algarismos tabulares onde disponível. Fontes e ativos necessários devem acompanhar o app. Objetivos e estados sempre têm rótulo. Usar os tokens semânticos do manual e priorizar contraste, escala de texto, VoiceOver e TalkBack. Áreas de toque têm mínimo de 48 × 48 unidades lógicas, com alvo de 56 para ações frequentes de treino.

O [logo horizontal](brand/02-anilho-logo-horizontal.svg) é a assinatura para superfícies escuras, o [símbolo](brand/08-anilho-simbolo.svg) serve à abertura e o [master quadrado](brand/04-anilho-icone.svg) é a base do ícone de plataforma. Respeitar margens e mínimos do kit. Durante a sessão, priorizar valores e ações na parte inferior, com a finalização sempre acessível. **[D6]** Validar o kit vetorial em dispositivo antes de aprová-lo como arte final.

## 3. Regras de montagem

**Ficha e objetivo.** Ficha é um plano reutilizável com nome, objetivo principal e uma ou mais divisões ordenadas. O objetivo é opcional e serve à classificação e ao filtro. Oferecer Força, Hipertrofia, Potência e Outros, com rótulo livre opcional em Outros. O objetivo fica no nível da ficha e não aplica automaticamente carga, repetições ou descansos. **[D2]** Validar objetivo único e a opção de rótulo livre.

**Divisões.** Uma divisão é a parte executável de uma ficha, como A, B ou Corpo inteiro. A edição começa com uma divisão e pode incluir outras, com nomes distintos dentro da ficha e ordem definida pelo usuário. Cada divisão salva deve conter pelo menos um bloco executável. Com uma divisão, o início pode ser direto. Com várias, o usuário escolhe uma para a sessão. Duplicar cria uma ficha independente, com novos IDs internos e os mesmos exercícios de catálogo. Arquivar retira a ficha da lista de início e permite restaurá-la. **[D3]** Validar seleção manual e ausência de calendário ou rotação automática.

**Exercícios individuais.** Um bloco individual tem um exercício e séries ordenadas. Cada série tem uma meta de repetições inteira positiva e uma carga planejada opcional. Pode haver um descanso explícito no bloco, incluindo zero, ou uso do padrão. O registro anterior é consultado pelo ID do exercício na última sessão finalizada com registros para ele, e aparece separado dos valores atuais. Cada ocorrência do exercício tem sua própria posição e suas próprias séries.

**Circuitos.** Um bloco de circuito reúne pelo menos dois itens de exercício e tem quantidade inteira positiva de voltas. Cada item prescreve uma série por volta. A fila segue os itens na ordem da montagem e reinicia na ordem original a cada volta. A série atual conduz o avanço. O descanso do circuito ocorre após cada volta completa, exceto a última, com duração própria ou herdada do padrão. Exercícios externos ao circuito seguem a ordem dos blocos da divisão. O circuito é plano e tem estrutura fixa durante a sessão. **[D4]** Validar uma série por item por volta, descanso entre voltas e desenho da execução guiada.

**Métodos.** A V1 propõe Série simples e Pirâmide como métodos de exercício. Série simples permite metas por série. Pirâmide usa o mesmo registro e permite editar carga e repetições de cada degrau, com duas ou mais séries planejadas e sem inferência automática de valores. Circuitos usam séries simples. O protótipo permite escolher drop set ou rest-pause na última série planejada de um exercício individual. No rest-pause, a ficha define a duração da pausa curta e o número de blocos adicionais. Cada confirmação grava o bloco e, se houver outro, o prazo da pausa. Ao vencer a pausa, o próximo bloco fica editável com a carga do anterior. O último bloco inicia o descanso normal configurado. Todos os blocos confirmados aparecem juntos no histórico da série. **[D4]** Validar catálogo de métodos e se Pirâmide deve exigir uma progressão específica.

**Entrada e validação.** Nomes são aparados e obrigatórios nos itens nomeados. Posições são únicas no contêiner e as quantidades planejadas são positivas. Descanso é um inteiro não negativo em segundos. Carga aceita zero e valores positivos com até três casas decimais em kg, normalizando a vírgula decimal. Ausência de carga é permitida para exercícios sem carga informada e é distinta de zero. Concluir exige repetições inteiras positivas e carga válida quando preenchida.

## 4. Treino ativo

1. **Iniciar.** Selecionar ficha e divisão. Em uma transação, capturar os dados planejados da divisão, gerar a fila de séries e abrir a sessão. Permitir uma sessão em andamento no aparelho. Se já houver uma, direcionar para “Retomar treino”.
2. **Registrar.** Mostrar progresso, exercício, série atual, metas, valores editáveis e referência anterior. A carga e as repetições previstas preenchem os campos iniciais. Salvar edições válidas confirmadas no campo. Em “Concluir série”, gravar os valores efetivos, o estado, o avanço e a mudança no descanso em uma única transação. Confirmar visualmente depois da gravação. Toques repetidos sobre uma mesma série concluída não geram registros adicionais.
3. **Avançar e descansar.** O próximo alvo é a primeira série pendente disponível na ordem da fila, respeitando etapas em andamento e a seção 4.4. Em bloco individual, o descanso é acionado ao concluir a série se houver outra etapa pendente. No circuito, vale a regra de voltas. Com duração zero, avançar sem abrir o cronômetro. O painel de descanso permite pausar, continuar, ajustar e pular. Descanso e navegação não bloqueiam consulta ou edição. Concluir outra série substitui o descanso anterior conforme a regra da nova série. Reabrir uma série cancela o descanso se tiver sido iniciado por ela. A seção 4.2 define quando adicionar e remover séries.
4. **Sair e retomar.** Voltar à navegação mantém a sessão aberta. Na próxima abertura, a tela inicial oferece “Retomar treino” e recupera a fila, os valores gravados, a próxima pendência e o descanso. Descanso correndo usa um prazo de término. Se o prazo tiver passado, mostrar “Concluído” e zero. Descanso pausado conserva o restante salvo. A duração da sessão inclui o tempo fora do app. Alertas em segundo plano ficam fora da V1. Em falha de gravação, preservar a entrada em tela e manter o último estado confirmado. Após rejeição confirmada, permitir corrigir e acionar novamente o comando.
5. **Finalizar.** Com séries pendentes, explicar quantas faltam e oferecer “Continuar treino” ou “Finalizar mesmo assim”. Com pelo menos uma série concluída, salvar resumo e histórico na mesma transação, remover o atalho de retomada e encerrar o descanso. Séries pendentes já capturadas ficam como contexto do plano e não entram nas métricas. Com exercícios pulados, aplicar a seção 4.4. Para uma sessão vazia sem pulados, oferecer “Descartar treino” com confirmação e sem criar histórico. **[D5]** Validar sessão única, encerramento parcial, descarte de sessão vazia e duração incluindo tempo fora do app.

### 4.1. Substituição de exercício implementada

**Disponibilidade.** Em **⋯ → Substituir exercício**, permitir a troca de uma ocorrência individual com pelo menos uma série, todas tradicionais e pendentes. Uma série concluída ou interrompida bloqueia a ocorrência inteira. Circuitos, drop set, rest-pause e super slow ficam protegidos, mesmo quando só a última série usa o método. Reabrir todas as séries concluídas torna um exercício tradicional elegível novamente.

**Escolha.** A biblioteca local permite buscar pelo nome, filtrar por grupo e consultar o histórico antes de escolher. O exercício atual fica fora dos resultados. Quando seu grupo muscular é conhecido, os exercícios desse grupo aparecem primeiro. Voltar cancela sem alterar os valores. Se houver observação, avisar antes de abrir a lista e permitir cancelar. Tocar no nome do substituto confirma a troca e exclui a observação da ocorrência.

**Efeito na sessão.** Manter a posição, a quantidade e a ordem das séries, as metas de repetições, o descanso configurado e o cronômetro em andamento. Restaurar as repetições planejadas e conservar as repetições salvas nas séries avulsas sem meta. Limpar as cargas planejadas e digitadas de todas as séries da ocorrência, inclusive as avulsas. Descartar os rascunhos dessa ocorrência. A ficha e as demais ocorrências do mesmo exercício permanecem intactas.

**Referência e evolução.** Mostrar separadamente o último registro tradicional concluído do substituto em uma sessão finalizada, quando existir. A carga fica em branco até o usuário informar um valor ou escolher usar a referência. Atribuir as séries realizadas, os gráficos e os recordes pessoais ao ID efetivo.

**Trocas sucessivas.** Em A → B → C, mostrar “No lugar de A” junto a C na tela do exercício, na lista do treino e no detalhe do histórico. Se o usuário voltar a A, retirar a indicação e manter as cargas em branco. A próxima sessão começa com a prescrição da ficha.

### 4.2. Adição e remoção de séries implementadas

**Disponibilidade.** Durante a sessão ativa, permitir alterações em cada ocorrência individual com pelo menos uma série e todas tradicionais, inclusive após substituir o exercício. Bloquear a ocorrência inteira em circuitos ou se qualquer série usar drop set, rest-pause ou super slow. Manter a ficha e as demais ocorrências intactas, mesmo quando repetem o mesmo exercício.

**Adicionar.** Mostrar **+ Adicionar série** abaixo das séries. Um toque acrescenta uma avulsa pendente ao final da sequência, mesmo se o exercício ou todo o treino já estiver concluído e a sessão ainda estiver aberta. Permitir editar e concluir como nas demais séries. Preencher carga e repetições usando a primeira referência disponível na própria ocorrência da sessão, nesta ordem de prioridade.

1. Valores realizados da série concluída mais recentemente por horário de conclusão, independentemente do número da série.
2. Metas da última série planejada restante na ordem do exercício, mesmo que seus campos de execução tenham sido editados.
3. Valores salvos da última avulsa, se só restarem avulsas pendentes.

Uma carga em branco é uma referência válida. Manter o campo vazio sem buscar outra carga. Preservar zero quando informado. A avulsa recebe valores de execução e continua sem meta planejada.

**Remover.** Oferecer **⋯ → Remover série** na própria série pendente, planejada ou avulsa, quando houver mais de uma série na ocorrência. Aplicar a ação sem confirmação adicional. Proteger séries concluídas, interrompidas e a única série restante. Renumerar a partir de 1, mantendo a ordem relativa, os IDs, as metas, os valores e os estados das demais séries.

**Desfazer.** Após salvar a remoção, oferecer **Desfazer** por 6 segundos por padrão, com pelo menos 15 segundos para leitor de tela e possível extensão pelo Android. Restaurar a série pendente com o mesmo ID, posição, metas e valores salvos. Uma nova remoção substitui a opção anterior. Adicionar ou concluir uma série ou substituir um exercício encerra a opção. Fechar o app conserva a alteração gravada e descarta a opção temporária.

**Progresso e descanso.** Após cada operação, recalcular total, progresso, próxima pendência, indicação de exercício concluído e ação de finalização. Adicionar uma série a um exercício concluído volta a marcá-lo como pendente. Remover a última pendência permite finalizar diretamente se não houver outras no treino. Aplicar as regras de finalização parcial e descarte da seção 4. Preservar o descanso configurado, a série de origem e o prazo ou tempo pausado do cronômetro, sem iniciar ou reiniciar a contagem.

**Substituição e resultados.** Manter as regras da seção 4.1, inclusive a limpeza de cargas das avulsas ao trocar o exercício. Incluir avulsas concluídas no resumo, histórico, gráficos e recordes segundo as regras do exercício efetivo. Excluir pendentes das métricas de execução. Uma nova sessão começa com as séries da ficha.

### 4.3. Exercícios adicionados durante o treino

Em **Exercícios → + Adicionar exercício**, pesquisar ou cadastrar na biblioteca local. Configurar de 1 a 100 séries tradicionais com metas iniciais iguais, repetições, carga opcional e descanso em segundos. Começar com uma série de dez repetições, carga vazia e descanso padrão. **Usar último registro** copia carga e repetições da última série tradicional concluída em sessão finalizada, pelo ID da biblioteca.

**Adicionar ao treino** grava a ocorrência e as séries em uma transação e abre o exercício no fim da sessão. Permitir repetições do mesmo exercício. Aplicar as regras das seções 4.1 e 4.2. **Editar descanso** afeta apenas os próximos intervalos. Em **⋯ → Remover exercício**, pedir confirmação e aceitar apenas ocorrências adicionadas com todas as séries pendentes. Preservar a ficha, o cronômetro e as posições das demais ocorrências.

O esquema v16 reserva o prefixo `extra-` para IDs de ocorrência gerados na sessão. A substituição preserva esse ID. A remoção exclui as séries em cascata e pode deixar lacunas nas posições. Sem reordenação, a exibição segue as posições existentes. Após reordenar, novas inclusões entram no fim. O progresso inclui as novas séries e as métricas seguem as regras de conclusão do exercício efetivo.

### 4.4. Pular e retomar exercícios

Em **⋯ → Pular exercício**, adiar sem confirmação uma ocorrência individual com série ou etapa pendente. Vale para exercícios adicionados, substituídos, parcialmente feitos e com métodos especiais. Manter os valores válidos salvos, o descanso e as etapas registradas. A pausa curta do rest-pause continua valendo. Estações de circuito ficam fora desta entrega porque a sequência e o descanso dependem de todas as estações da volta.

Avançar para a próxima série disponível pela fila normal. Se só restarem pulados, abrir **Exercícios** e aguardar a decisão do usuário. Exibir os pulados primeiro na lista, sem mudar a ordem de execução. Tocar no cartão ou usar **Retomar exercício** para voltar à pendência daquela ocorrência. A retomada remove a marca.

Manter o total planejado e contar somente as conclusões no progresso. Com pulados, exibir em uma única confirmação a quantidade de ocorrências puladas e o total de séries pendentes, com **Revisar exercícios** e **Finalizar treino**. No detalhe, mostrar **Pulado** inclusive sem séries realizadas e preservar registros parciais. Somente execuções registradas alimentam volume, referências e recordes. Se não houver execução, a finalização com pulados cria histórico sem avançar a sequência automática ou contar como treino nas estatísticas.

### 4.5. Reordenar exercícios durante o treino

Em **Opções do treino → Reordenar exercícios**, mover blocos pela alça ou pelas setas. Cada bloco mostra posição, nome e estado. Tocar no nome de um circuito mostra as estações e seus estados. Mover o circuito inteiro, mantendo as voltas e a sequência interna. Aceitar todos os estados, inclusive após concluir a última série da sessão aberta.

Cancelar ou voltar descarta o rascunho. Salvar mantém a ocorrência selecionada pelo ID e atualiza a navegação e a fila, respeitando etapas em andamento e a prioridade de consulta dos pulados da seção 4.4. Preservar valores, progresso, métodos, descanso e ficha. Usar a ordem salva ao retomar e no detalhe do histórico.

### 4.6. Observações por ocorrência

Em **⋯ → Adicionar observação**, editar até 500 caracteres em várias linhas, com contador. Salvar remove espaços nas pontas. Desconsiderar entradas vazias. Cancelar preserva o texto salvo. Para apagar, confirmar **Excluir observação**. Permitir expansão de textos longos no treino, no detalhe finalizado e no histórico individual da biblioteca. Cada estação compartilha seu texto entre voltas. A observação não altera progresso, descanso, ficha ou métricas.

**Observação anterior** começa recolhida e nunca preenche o editor. Consultar pelo ID efetivo da biblioteca a sessão finalizada mais recente com série completa de qualquer método. Se houver repetições, usar a ocorrência da última série completa, com desempate por ID da série. Se não houver texto nessa ocorrência, ocultar a referência. O histórico mantém inclusive anotações de exercícios pulados.

### 4.7. Orientação da ficha

No editor, cada ocorrência individual ou estação de circuito tem um campo opcional multilinha com contador de até 500 caracteres. Preservar o rascunho. Ao salvar, remover espaços nas pontas e apagar a orientação se o texto ficar vazio. Manter as orientações ao reordenar, arquivar e restaurar. Duplicar cria uma cópia independente.

No início do treino, copiar a orientação de cada ocorrência, inclusive nos métodos especiais. Exibir **Orientação da ficha** em bloco próprio perto do nome, antes das séries, somente para leitura. Mostrar até duas linhas e permitir expandir e recolher quando necessário. Omitir o bloco vazio. Exibir a mesma cópia no detalhe finalizado. Edições posteriores da ficha não alteram a sessão.

Ao substituir, ocultar a orientação até o retorno ao exercício original. A exclusão prevista na seção 4.1 vale apenas para a observação da sessão. Extras começam sem orientação. Pular, retomar e reordenar preservam a cópia. Não usar a orientação como observação anterior, configuração sugerida ou dado de desempenho.

### 4.8. Atualizar ficha de treino?

Após persistir o treino, exibir a revisão somente no resumo e apenas com diferenças estruturais líquidas. Comparar ocorrências por ID, substituições pelo ID de biblioteca e séries pelos IDs capturados. Ignorar execução, pulos, notas, cronômetro e ações desfeitas. Exibir antes e depois, identificando os blocos pela numeração original.

Permitir escolher trocas, inclusões, adições e remoções de séries e ordem. Incluir extras com todas as séries e descanso configurado. Sem reordenação, acrescentar extras no fim. Filtrar da ordem os extras desmarcados. Manter circuitos inteiros. Preservar metas, métodos e orientações das ocorrências mantidas. Na troca, limpar carga e orientação. Para avulsas, sugerir carga vazia e repetições planejadas, ou 10 se não houver meta. Revisar as novas metas e validar o conjunto antes de salvar.

Somente **Atualizar ficha** grava as escolhas. Exibir confirmação. **Manter ficha original** e sair do resumo preservam a ficha. Em conflito, informar a indisponibilidade. Em falha de escrita, permitir tentar novamente ou sair. O histórico permanece independente.

### 4.9. Recuperação de falhas locais

Na abertura, permitir tentar carregar novamente sem oferecer comandos sobre uma base desconhecida. Em consultas posteriores, permitir cancelar ou repetir a leitura. Voltar no Android pode cancelar a espera por uma consulta. Uma resposta cancelada não muda a tela. Se o treino já foi iniciado e falhar a consulta da referência anterior, manter a sessão disponível para retomada.

Durante uma gravação, impedir comandos concorrentes. Manter os campos de edição em caso de rejeição e pedir confirmação antes de sair com alterações não salvas. Em dúvida sobre o resultado, oferecer **Recarregar dados** para verificar a gravação. Se falhar a atualização da tela após gravar, recarregar os dados locais sem repetir o comando. Se a recuperação continuar indisponível, permitir sair com confirmação e consultar Histórico e Evolução quando disponíveis. Exigir recarga antes de liberar alterações. Preservar os bloqueios específicos de cadência.

### 4.10. Dados locais incompatíveis

Ao abrir uma ficha ou criar uma nova, recuperar os textos ainda em edição, inclusive campos em branco e circuitos incompletos. Se não for possível interpretar o rascunho, informar o problema e permitir fechar o aviso. Preservar o rascunho e bloquear operações que o substituiriam ou apagariam. Manter as outras fichas acessíveis.

No resumo, se a referência armazenada for incompatível, informar que o treino foi salvo e manter a ficha original. Permitir sair sem aplicar mudanças. Sessões antigas sem referência continuam sem oferta de atualização.

Na primeira importação do protótipo, se houver dados incompatíveis, avisar que o treino anterior foi preservado sem importação. Permitir continuar usando o aplicativo. Não importar apenas parte dos registros recebidos.

## 5. Modelo de dados local

Proposta inicial de **Expo (React Native), TypeScript e SQLite via expo-sqlite**. SQLite é a fonte de verdade, e o estado de tela é reconstituído a partir dele. Tipar entradas e estados no TypeScript, validar também no limite de persistência e versionar o esquema com migrações que preservem dados existentes.

| Entidade | Campos e vínculos principais |
| --- | --- |
| exercício | ID estável, nome, categoria opcional, origem catálogo/local e estado de arquivamento. |
| ficha | ID, nome, código de objetivo opcional, rótulo livre opcional, criação, alteração e arquivamento. |
| divisão | ID, ID da ficha, nome e posição na ficha. |
| bloco | ID, ID da divisão, posição, tipo individual/circuito, voltas quando circuito e descanso opcional em segundos. |
| item do bloco | ID, ID do bloco, ID do exercício, posição e código do método. Bloco individual tem um item. |
| série planejada | ID, ID do item, posição, meta de repetições e carga planejada opcional. Circuito tem uma série planejada por item, replicada por volta no início. |
| sessão | ID, ID de origem da ficha e da divisão, cópia dos nomes e do objetivo, estado em andamento/finalizada, início e fim. |
| bloco da sessão | ID, ID da sessão, tipo, posição, voltas e descanso efetivo resolvido no início. |
| série da sessão | ID, ID do bloco da sessão, posição na fila do bloco, item, volta quando aplicável, ID e nome capturado do exercício, código do método, origem planejada/avulsa, metas capturadas, valores atuais, estado pendente/concluída e instante de conclusão. |
| descanso da sessão | ID da sessão como chave única, ID da série que acionou o descanso, estado correndo/pausado/concluído, prazo ou restante pausado. |
| preferências | Registro único com descanso padrão em segundos e preferência de feedback. |

- Usar IDs estáveis, instantes em milissegundos UTC e cargas em gramas inteiras, convertidas para kg na interface. Usar chaves estrangeiras, unicidade nas posições dos contêineres e restrição no banco para no máximo uma sessão em andamento.
- A ficha atual e seu plano capturado pela sessão têm ciclos de vida independentes. Editar ou reordenar uma ficha altera apenas futuras sessões. A sessão já iniciada usa seus próprios nomes, posições, métodos, descansos e metas. Guardar os IDs de origem para rastreio e usar os campos capturados na leitura do histórico. Arquivar ficha ou exercício preserva as sessões. A atualização da ficha completa é atômica.
- Desde a v14, a abertura do treino captura o ID e o nome do objetivo da ficha. Ao migrar da v13 ou anterior, manter o texto histórico e deixar `session.objectiveId` nulo em sessões finalizadas ou em andamento. O nome histórico e o vínculo atual da ficha são insuficientes para comprovar a identidade do objetivo original. Em bases que já passaram pela migração, preservar os IDs gravados porque a origem de cada valor é indeterminada.
- A sequência automática de cada objetivo considera sessões finalizadas com pelo menos uma série concluída, ID de objetivo correspondente e ficha atualmente ativa no mesmo objetivo. Uma sessão com ID de objetivo nulo permanece no histórico e pode alimentar métricas de execução, mas não avança a rotação de nenhum objetivo.
- Durante o treino, permitir alterações nos campos de execução, a substituição da seção 4.1 e as operações sobre séries da seção 4.2. Após finalizar, congelar os registros. Indexar histórico por fim da sessão e registros por ID de exercício para localizar resultados anteriores.
- Persistir início, edições confirmadas, conclusão/reabertura, inclusão, remoção e restauração de séries, controles do descanso e finalização sem depender do encerramento do app. Serializar alterações da sessão e usar transações, inclusive para impedir duplicação de início e finalização. Se o processo fechar durante uma gravação, a próxima abertura encontra o estado anterior completo ou o novo estado completo.

### 5.1. SQLite versão 16

A migração 15 → 16 acrescenta duas colunas opcionais a `session_exercise` na mesma transação que atualiza `PRAGMA user_version`. Os registros existentes mantêm seus dados e recebem `NULL` nas duas colunas.

| Coluna | Uso |
| --- | --- |
| `originalLibraryId` | Inteiro com referência a `exercise_library(id)`. Guarda o ID anterior à primeira troca, se disponível. |
| `originalName` | Texto com o nome capturado antes da primeira troca. Permite identificar a origem mesmo se a ficha mudar. |
| `libraryId` e `name` | Campos existentes que identificam o exercício efetivo da ocorrência. |

Na fila de acesso ao SQLite, validar novamente a sessão ativa, a elegibilidade da ocorrência e a existência de um substituto diferente. Na mesma transação, guardar a origem apenas na primeira troca, atualizar o exercício efetivo e ajustar `session_set` por sessão e posição. Definir `targetGrams` e `grams` como `NULL` e aplicar `reps = COALESCE(targetReps, reps)`. Reler a sessão e as referências antes de confirmar a transação. Uma falha deve desfazer todas as alterações.

### 5.2. Persistência das alterações de séries

O esquema v16 atende às operações sem migração. Usar a fila do SQLite, revalidar a sessão ativa e a elegibilidade da ocorrência com `canEditSets` e reler a sessão na mesma transação de cada operação.

- **Inclusão.** Ignorar toques repetidos em menos de 500 ms. Em `addSet`, conferir se o ID da última série ainda corresponde a `expectedLastId` antes de inserir em `session_set`. Gravar a avulsa com `targetGrams` e `targetReps` nulos.
- **Remoção.** Em `removeSet`, localizar pelo ID, validar pendência e quantidade mínima, excluir e deslocar as séries seguintes em ordem crescente para respeitar a unicidade de `(sessionId, exercise, number)`.
- **Restauração.** Manter os dados removidos em memória. Validar o exercício efetivo e a sequência de IDs restantes antes de restaurar. Abrir espaço em ordem decrescente e reinserir a série na mesma transação. Em falha, reverter toda a operação, inclusive a renumeração.

### 5.3. SQLite versão 17

A migração 16 → 17 adiciona `session_exercise.skipped INTEGER NOT NULL DEFAULT 0 CHECK(skipped IN (0, 1))` na transação de atualização da versão. Registros existentes e novas sessões começam com zero. Pular grava 1 e retomar grava 0. Revalidar sessão ativa e posição na fila transacional, reler a sessão e só então navegar. A marca independe da biblioteca e dos horários de conclusão.

### 5.4. SQLite versão 18

Adicionar session_exercise.displayOrder inteiro anulável. Manter position como chave das séries e estações. Ordenar primeiro os valores explícitos e depois os nulos por position. Assim, sessões antigas conservam a ordem e novos extras entram no fim. Validar na transação da sessão ativa a permutação completa dos IDs de ocorrência e a continuidade e ordem das estações. Atualizar somente displayOrder e reler a sessão.

### 5.5. SQLite versão 19

A migração 18 → 19 adiciona session_exercise.note TEXT anulável e atualiza a versão na mesma transação. Registros antigos e novas ocorrências começam com NULL. Gravar na fila da sessão ativa por sessionId e id da ocorrência, conferindo libraryId. Revalidar o texto confirmado antes de limpar na substituição.

### 5.6. SQLite versão 20

Adicionar guidance TEXT anulável em plan_exercise e session_exercise e atualizar PRAGMA user_version na mesma transação. Manter NULL nos registros existentes. Copiar na transação de início da sessão, sem consultar a ficha ao ler o histórico. Manter session_exercise.note independente.

### 5.7. SQLite versão 21

A tabela plan_baseline associa a sessão à ficha e guarda a configuração inicial e os IDs das séries por ocorrência em JSON. Não há preenchimento retroativo. Gatilhos nas tabelas da ficha invalidam a referência mesmo após edição revertida. A remoção da sessão descarta a referência em cascata. Uma transação própria verifica vínculo, finalização, disponibilidade e validade, recalcula a seleção, grava os blocos com IDs permanentes e consome a referência. Não altera o cabeçalho da ficha nem a sessão.

## 6. Critérios de aceitação

Executar em Android e iOS com um build instalado que inicie sem servidor de desenvolvimento. Usar aparelhos com banco limpo quando indicado.

| Cenário | Procedimento | Resultado esperado |
| --- | --- | --- |
| CA-01 — Modo avião | Após instalar, ativar modo avião e confirmar Wi-Fi e dados móveis desligados antes da primeira abertura. Buscar exercício, criar uma ficha com bloco individual e circuito, executar uma divisão, finalizar e consultar o histórico. Fechar e reabrir ainda offline. | App abre com fontes, marca e catálogo disponíveis. Permite criar e registrar sem login ou conexão. Resumo e histórico mostram as mesmas séries, cargas e repetições após reabrir. |
| CA-02 — Retomada após fechar | Iniciar uma divisão, concluir uma série com carga alterada, confirmar a edição de uma série pendente e fechar o processo pelo seletor do sistema durante o descanso. Reabrir antes do prazo e depois repetir o teste após o prazo. Repetir com descanso pausado. | “Retomar treino” abre a mesma sessão, com a conclusão uma única vez, edição confirmada, ordem e próxima pendência corretas. Descanso correndo desconta o tempo fora do app, vencido mostra zero e pausado conserva o restante. |
| CA-03 — Histórico após editar | Finalizar uma sessão e anotar nome e objetivo da ficha, divisão, ordem, metas e valores executados. Renomear ficha e divisão, mudar objetivo, remover ou reordenar exercícios e editar metas. Iniciar a divisão editada e, após encerrá-la, arquivar a ficha. | A nova sessão usa o plano editado. A primeira mantém os nomes, objetivo, ordem, metas e resultados originais. Ambas seguem consultáveis após arquivar a ficha e reabrir o app. |
| CA-04 — Edição com sessão em curso | Iniciar sessão, sair para editar a ficha, voltar por “Retomar treino” e tentar iniciar outra ficha antes de finalizar. | A sessão mantém a ordem e as metas do início, e a tentativa de iniciar outra sessão leva à retomada. |
| CA-05 — Circuito e finalização parcial | Executar um circuito com dois exercícios e duas voltas. Concluir a primeira volta, verificar o descanso, iniciar a segunda e finalizar com uma série pendente. | Fila segue A, B, A, B. O descanso começa após o primeiro B. A confirmação indica uma pendência e o histórico computa três séries realizadas. |
| CA-06 — Falha e repetição | Induzir falha de escrita ao concluir uma série e, após restabelecer a gravação, repetir a ação com dois toques rápidos. | A falha preserva a entrada em tela e não avança o progresso. A recuperação grava uma única conclusão com os valores escolhidos. |
| CA-07 — Escolha e cancelamento | Buscar por nome, consultar o histórico de uma opção e voltar sem selecionar. | O grupo atual tem prioridade quando conhecido. O exercício atual não aparece e os valores permanecem intactos. |
| CA-08 — Trocas sucessivas | Usar uma ficha com A em duas posições. Editar cargas, adicionar uma série avulsa e trocar apenas a primeira ocorrência de A para B e depois C. | C mostra “No lugar de A” e sua própria referência. Cargas vazias, metas e descanso preservados. A outra ocorrência e a ficha permanecem intactas. |
| CA-09 — Bloqueios | Conferir circuitos, métodos especiais e um exercício tradicional com uma série concluída. Reabrir essa série. | A troca fica bloqueada nos três casos e volta a aparecer no tradicional quando todas as séries estão pendentes. |
| CA-10 — Migração e retomada | Atualizar um banco v15 com ficha sem objetivo, histórico e sessão ativa em descanso. Em modo avião, substituir um exercício pendente, fechar e reabrir. Concluir uma série e finalizar. | A versão 16 preserva os dados e recupera a troca e o descanso. Histórico, gráfico e eventual recorde refletem o substituto. Reiniciar a ficha recupera o exercício e as cargas originais. |
| CA-11 — Falha de escrita | Induzir falha após atualizar o exercício e antes de limpar as cargas. Reabrir o banco e repetir a troca sem a falha. | A primeira tentativa preserva exercício e cargas anteriores. A segunda salva a troca completa. |
| CA-12 — Referência planejada | Sem conclusões, edite a última série de meta sem carga e 12 repetições para 8 kg e 9 repetições. Adicione uma série. Repita com meta de 0 kg. | A avulsa aparece ao final, editável, com 12 repetições e carga vazia no primeiro caso e zero no segundo. |
| CA-13 — Ordem de conclusão | Conclua a série 3 e depois a 1 com 32,5 kg e 9 repetições. Toque duas vezes em Adicionar série em menos de 500 ms. | Surge uma única avulsa com 32,5 kg e 9 repetições. A série 2 permanece intacta. |
| CA-14 — Apenas avulsas | Adicione uma avulsa, remova todas as planejadas pendentes, edite e salve a avulsa. Adicione outra. | A nova série recebe os valores salvos da avulsa anterior. A última série restante nunca pode ser removida. |
| CA-15 — Progresso e finalização | Conclua todas as séries de um treino de três séries. Adicione uma, tente finalizar, continue o treino e remova a pendência. | O progresso passa de 3/3 a 3/4 e volta a 3/3. O exercício volta a ficar pendente, a finalização avisa que falta uma série e a remoção libera a finalização direta. |
| CA-16 — Remover e desfazer | Com quatro séries, edite e salve a segunda, conclua a terceira e remova a segunda. Toque em Desfazer no prazo. Repita deixando o prazo expirar. | A antiga terceira passa a segunda e continua concluída. Desfazer recupera a ordem, os IDs, as metas e os valores. Após o prazo, a remoção permanece. |
| CA-17 — Bloqueios | Confira uma série concluída, uma única pendente, um circuito e ocorrências com drop set, rest-pause ou super slow apenas na última série. | Concluída e única pendente ficam protegidas contra remoção. Circuitos e ocorrências com métodos especiais não exibem ações de inclusão ou remoção e mantêm a execução habitual. |
| CA-18 — Descanso e retomada | Em modo avião, adicione e edite uma avulsa, remova outra pendente e feche o app durante o descanso. Reabra e repita com descanso pausado e remoção desfeita. | A sessão recupera séries, ordem e valores confirmados. O prazo continua correndo e o tempo pausado permanece igual. Desfazer não reaparece após reabrir. |
| CA-19 — Substituição e isolamento | Com A em duas posições, adicione uma avulsa à primeira e substitua por B. Remova uma pendente, desfaça e adicione outra. Finalize e reinicie a ficha. | A primeira ocorrência conserva a indicação de origem e as cargas limpas após a troca. A segunda permanece intacta. A nova sessão recupera a prescrição original de A. |
| CA-20 — Métricas | Após substituir A por B, conclua uma avulsa com novo recorde de B. Deixe outra pendente com carga maior e finalize parcialmente. | Resumo e histórico contabilizam a concluída. Gráfico e recorde refletem a carga realizada em B. A pendente não gera resultado e os dados de A permanecem intactos. |
| CA-21 — Falha na renumeração | Induza falha após excluir uma série intermediária e antes de concluir a renumeração. Repita durante o desfazer, após deslocar as séries e antes da reinserção. Reabra o banco após cada falha. | A falha na remoção mantém a série original. A falha no desfazer mantém a remoção confirmada. Em ambos os casos, a sequência fica íntegra, sem lacunas ou duplicações. |
| CA-22 — Retomada offline | Atualize da v16 com histórico, ficha sem objetivo e sessão ativa. Em modo avião, conclua uma série, edite outra, pule durante o descanso e reinicie. | O descanso continua, as séries e o histórico persistem. Retomar abre a pendência com os valores salvos. |
| CA-23 — Revisão | Pule vários exercícios, incluindo um extra substituído. Revise e depois finalize. Repita sem executar séries. | Sem encerramento automático. Um aviso mostra as quantidades. O detalhe distingue pulados e realizados. A ficha e a última carga válida permanecem intactas. |
| CA-24 — Métodos e bloqueios | Pule e retome entre etapas de drop set e rest-pause e entre séries super slow. Confira um circuito e um exercício concluído. | Etapas e cadência preservadas. Circuito e exercício concluído não oferecem a ação. |
| CA-25 — Transação | Induza falha ao gravar a marca, reabra e tente novamente. | A falha mantém o estado anterior. A nova tentativa altera só a ocorrência escolhida. |
| CA-26 — Movimentação | Em tela pequena, arrastar pela alça até a borda, usar setas e cancelar. Repetir e salvar durante descanso. | Cancelar preserva a ordem. Salvar mantém seleção, entradas, progresso e prazo. A fila segue a nova ordem. |
| CA-27 — Blocos | Mover circuito parcial, métodos especiais, pulados, extras e substituídos. Retomar um pulado. | Circuito indivisível, voltas e etapas preservadas. Cada ocorrência mantém seus registros. |
| CA-28 — Persistência | Salvar offline, fechar e reabrir, finalizar e iniciar a mesma ficha. | Retomada e histórico seguem a ordem salva. A nova sessão segue a ficha original. |
| CA-29 — Editor | Salvar texto multilinha, cancelar edição, testar espaços, limite e exclusão em tela pequena. | Contador, teclado e ações acessíveis. Cancelar preserva o texto e excluir pede confirmação. |
| CA-30 — Isolamento | Anotar ocorrências repetidas, extra, circuito e métodos especiais. Reordenar, pular, retomar e reabrir offline durante descanso. | Cada ocorrência mantém seu texto entre voltas e após retomada. Progresso e prazo preservados. |
| CA-31 — Referência | Cancelar e confirmar substituição com texto. Finalizar, consultar ambos os históricos e reiniciar. | Só a troca confirmada limpa o texto. Referência anterior recolhida, sem cópia e sem recuperar ocorrência totalmente pulada. |
| CA-32 — Editor | Repetir exercício, salvar rascunho multilinha, reabrir, testar 500 caracteres e apagar com espaços. | Cada ocorrência mantém seu texto. Campo vazio não ocupa espaço no treino. |
| CA-33 — Fichas | Duplicar, editar a cópia, reordenar, arquivar e restaurar. | Original intacta e orientações acompanham as ocorrências. |
| CA-34 — Treino | Testar todos os métodos e estações com fonte ampliada, observação anterior e atual. Pular e reordenar quando permitido. | Orientação distinta, duas linhas expansíveis, sem edição. Registro em um toque e descanso preservados. |
| CA-35 — Trocas | Substituir, voltar ao original, adicionar extra e finalizar com outra ocorrência substituída. | Orientação só no original, inclusive no detalhe. Extra sem orientação. |
| CA-36 — Persistência | Migrar da v19 com histórico, notas, rascunho e descanso ativo. Iniciar novo treino com orientação, editar a ficha e reabrir offline. | Registros antigos sem orientação, dados preservados. Sessão e histórico mantêm a cópia inicial. Apenas novo treino recebe a alteração. |
| CA-37 — Diferenças | Executar, pular, anotar, trocar e voltar ao original, remover e desfazer. | Sem revisão quando não sobrar mudança estrutural. |
| CA-38 — Seleção | Remover a primeira série, criar avulsa, substituir uma ocorrência repetida e desmarcar a troca. | Metas restantes e orientação intactas. A avulsa usa a meta revisada. Impedir zero séries e metas inválidas. |
| CA-39 — Blocos | Inserir extras com séries, mover circuito e desmarcar uma inclusão. | Ordem válida, IDs novos, estações juntas, voltas, métodos e descansos intactos. |
| CA-40 — Independência | Finalizar parcialmente, sair ou manter a original. Em outro treino confirmar uma troca. | Só a confirmação altera a ficha. Substituto sem carga nem orientação herdadas. Histórico, métricas e sequência preservados. |
| CA-41 — Conflito | Editar a ficha durante a sessão, deixar um rascunho da mesma ficha ou arquivar/excluir antes da confirmação. Migrar sessão ativa v20. | Informar conflito sem sobrescrever ficha ou rascunho. Sessão antiga ou referência incompleta sem oferta. |
| CA-42 — Atomicidade | Retomar offline, simular falha de escrita, repetir e tocar duas vezes. Reabrir. | Treino salvo, falha sem alteração parcial, aplicação única e confirmação visual. |
| CA-43 — Revisão | Incluir dois extras iguais, desmarcar um, editar metas, abrir Ver detalhes e voltar. | Identificar cada extra na comparação. Manter seleção e metas editadas até sair do resumo. |
