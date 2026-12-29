# Anilhô · Auditoria 05 · Usabilidade, experiência e acessibilidade

## Resumo executivo

Iniciar a ficha sugerida, retomar uma sessão e registrar uma série tradicional com valores válidos exigem um toque cada, segundo o código. Registro no rodapé, alvos de 56 unidades, retorno visual e vibração configurável atendem ao cenário de academia. A primeira abertura leva às fichas, com biblioteca local e objetivo opcional.

Os riscos prioritários são perder de vista o exercício que receberá o registro durante o descanso em tela compacta e perder a posição de foco ao navegar com leitor de tela. A finalização parcial e a revisão da ficha também merecem atenção. Foram classificados dois P1, sete P2 e dois P3. Nenhum P0 foi identificado no recorte estático.

## Metodologia

Base: commit `ce79e93`. Foram consultados [AGENTS.md](../../AGENTS.md), [especificação](../../ANILHO_ESPECIFICACAO.md), [manual visual](../../ANILHO_IDENTIDADE_VISUAL.md), [arquivos do kit vetorial](../../brand/README.md) e os seis relatórios das etapas 01 a 04.01, incluindo os acompanhamentos. A02/A03 e C01–C06 orientaram cenários de recuperação e treino. RD01 orienta testes com histórico extenso.

- **C, código:** condição, propriedade ou fluxo demonstrável no fonte.
- **A, automatizado:** Metro iniciou com Expo em modo offline na porta 8097. Windows, Node 22.21.0. `node --test tests/skip.cjs` aprovou 62 testes em ambiente isolado, sem falhas. O ensaio verifica regras e recuperação, sem renderizar a interface.
- **V, execução visual/interativa:** nenhum resultado. Não havia destino Android detectável via ADB/SDK nem simulador iOS no host Windows. Sem capturas, medições de toque ou observações com leitores.
- **R, risco:** consequência provável a validar. **D, design:** hipótese de melhoria. Os roteiros são verificações pendentes.

WCAG 2.2 AA serve de referência para a aplicação nativa. Usam-se 44 × 44 pt no iOS, 48 × 48 dp no Android e a meta do produto de 48 × 48 em geral, 56 × 56 em ações frequentes de treino. A WCAG 2.5.8 usa 24 × 24 CSS px e exceções próprias. [W3C](https://www.w3.org/TR/WCAG22/) · [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/buttons) · [Android](https://developer.android.com/guide/topics/ui/accessibility/views/apps-views) · [Nielsen Norman Group](https://www.nngroup.com/articles/ten-usability-heuristics/)

## Inventário e mapa dos fluxos

| Superfície | Entrada e conteúdo | Volta e contexto |
|---|---|---|
| Abertura e Minhas fichas | Marca, sugestão, retomada, objetivos, arquivo, avisos e primeira ficha | Raiz. Android delega ao sistema quando disponível |
| Objetivo e Fichas sem objetivo | Fichas, prévia, início, sequência e menus | Volta à raiz. Salvar ficha abre o objetivo de destino |
| Editor de objetivo | Cadastro ou renomeação | Confirma saída se houver edição |
| Editor de ficha | Nome, objetivo, blocos, circuitos, métodos, metas e orientação | Volta próprio, rascunho e descarte |
| Biblioteca | Busca, grupos, recentes, seleção, cadastro, edição de grupo e histórico contextual | Fecha subfluxo e volta à seleção ou ao editor/treino |
| Arquivadas | Prévia, restaurar, duplicar | Volta à raiz. Restauração abre destino |
| Treino ativo | Exercício, série, referências, progresso, descanso e registro | Lista volta à série. Série volta às fichas com sessão recuperável |
| Subfluxos do treino | Lista, menus, extras, substituição, nota, descanso, recentes e ordenação | Painéis têm fechamento próprio. Ordenação conserva a ocorrência por ID |
| Resumo e revisão | Métricas, recordes, detalhes, atualizar/manter ficha | Detalhe volta ao resumo preservando seleção e metas editadas |
| Histórico e detalhe | Lista, filtros, calendário, séries, pulados e notas | Detalhe retorna à origem. Medir restauração de posição |
| Evolução e exercício | Frequência, períodos, recordes, gráfico e registros | Volta à Evolução ou à biblioteca conforme a origem |

[Navegação e back](../../App.tsx#L289) · [Rotas](../../App.tsx#L475) · [Biblioteca](../../App.tsx#L1346) · [Editor](../../App.tsx#L1839) · [Treino](../../App.tsx#L2515)

**Primeiro uso.** Abrir → Criar ficha → nome e exercício da biblioteca → Salvar ficha → Iniciar treino → Registrar série → Finalizar treino. O editor inicia com uma série de 10 repetições, carga vazia e descanso padrão por exercício adicionado. O objetivo vazio fica em Meus objetivos → + → Cadastrar objetivo. Se o nome procurado estiver ausente, o cadastro local reaproveita a busca. O grupo principal determina a classificação na Evolução. A descoberta dos atalhos, dos valores padrão e do objetivo opcional é mais importante que um tutorial de entrada. Testar ajuda breve junto ao termo “avulsa” e às opções de métodos, explicando quando se aplica a última série, volta, estação e etapa. [Estado vazio](../../App.tsx#L1054) · [Cadastro](../../App.tsx#L1487) · [Metas iniciais](../../App.tsx#L2325)

**Treino recorrente.** Sugestão ou retomada → exercício e série → registro → descanso/etapa → próxima pendência → resumo. Lista de exercícios dá acesso a pulados e extras. Menu global organiza e finaliza. Menus próximos da ocorrência e da série delimitam o escopo das ações. Histórico abre registros de sessão. Evolução abre recortes por período e exercício.

## Matriz de toques

Todas as contagens são **C, estimadas pelo código**, sem medição visual/interativa. Contam acionamentos, foco de campo e confirmações. Teclas, arrasto, rolagem, espera e eventual gesto para fechar teclado ficam separados. Considera dados válidos e elementos já alcançados por rolagem. O potencial é hipótese para o mesmo ponto de partida, preservadas as confirmações importantes.

| Fluxo | Ponto de partida | Toques C | Digitação e gestos | Potencial | Dificuldade estimada | Melhoria |
|---|---|---:|---|---:|---|---|
| Criar objetivo | Início | 4 | Nome, rolagem eventual | 3 | Média | Acesso textual no vazio |
| Criar primeira ficha com exercício existente | Início vazio | 6 | Nome, busca opcional +1 foco e texto | 6 | Média | Objetivo opcional e seleção claros |
| Editar nome de ficha | Objetivo | 4 | Digitar nome | 4 | Baixa | Nome contextual no menu |
| Duplicar e editar ficha ativa | Objetivo | 3 | Renomear opcionalmente após abrir | 3 | Média | Esclarecer quando a cópia é salva |
| Adicionar exercício existente | Editor | 3 | Rolagem ou busca +1 foco e texto | 3 | Baixa | Preservar seleção em lote |
| Cadastrar exercício novo | Editor | 5 | Nome e possível rolagem, grupo contado | 5 | Média | Explicitar cadastro e inclusão |
| Configurar séries e reps | Editor, bloco fechado | 3 | Dois valores digitados | 3 | Média | Manter ajustes globais |
| Ativar método especial | Editor, bloco fechado | 3 | Ajustes específicos somam 1 foco por campo | 3 | Média/alta | Explicar escopo junto à escolha |
| Criar circuito com duas estações | Editor | 5 | Rolagem ou busca opcional | 5 | Alta | Sinalizar circuito incompleto |
| Iniciar sugerido | Início | 1 | — | 1 | Baixa | Preservar identidade da sugestão |
| Retomar treino | Início | 1 | — | 1 | Baixa | Manter a prévia da pendência |
| Registrar com valores preenchidos | Série pronta | 1 | — | 1 | Baixa | Manter destino do CTA visível |
| Alterar carga e reps e registrar | Série ativa | 3 | Dois valores. Alternativa com um ajuste por campo também soma 3 | 3 | Média | Validar teclado e ajustes |
| Adicionar série | Exercício elegível | 1 | Rolagem até fim da tabela | 1 | Média | Facilitar alcance |
| Remover série pendente | Linha elegível | 2 | Desfazer +1 | 2 | Média | Preservar desfazer |
| Substituir exercício | Exercício elegível | 3, ou 4 com nota | Busca opcional +1 foco e texto | 3/4 | Média | Preservar proteção da nota |
| Pular exercício | Exercício elegível | 2 | — | 2 | Média | Nomear ação e ocorrência |
| Retomar pulado | Lista de exercícios | 1 | Da série, abrir lista soma 1 | 1 | Baixa | Manter rótulo explícito |
| Reordenar | Série ativa | 3 com arrasto ou 3 + N setas | Arrasto separado, N posições movidas | 3 + gesto ou 3 + N | Média | Manter setas e anúncio |
| Adicionar observação | Exercício atual | 4 | Texto | 4 | Média | Melhorar foco de ida e volta |
| Adicionar extra | Série ativa | 4 | Valores padrão. Busca opcional +1 foco e texto | 4 | Média | Manter “Só neste treino” |
| Finalizar completa | Última série registrada | 1 | — | 1 | Baixa | Preservar acesso direto |
| Finalizar parcial | Série ativa, com execução | 3 | Menu, finalizar e confirmar | 2 | Média | Tornar saída parcial descobrível |
| Atualizar ficha original | Resumo apto | 1 + N escolhas | Rolagem e um foco por meta editada. N pode ser zero hoje | 1 + N | Alta | Resumir mudanças antes de aplicar |
| Histórico / detalhe | Início | 1 / 2 | Filtros opcionais | 1 / 2 | Baixa | Restaurar posição ao voltar |
| Evolução / gráfico individual | Início | 1 / 2 | +1 por métrica ou ponto, possível rolagem horizontal | 1 / 2 | Média | Associar gráfico e dados textuais |

Primeira ficha: Criar ficha, focar nome, Adicionar exercício, tocar no item, confirmar seleção e Salvar ficha. O cadastro no editor passa por seletor, cadastrar, focar nome, escolher grupo e cadastrar/adicionar. [Início](../../App.tsx#L1063) · [Menu de ficha](../../App.tsx#L1226) · [Editor](../../App.tsx#L1963) · [Seletor](../../App.tsx#L1484) · [Treino](../../App.tsx#L2945) · [Revisão](../../src/PlanReview.tsx#L48)

## Treino ativo e ergonomia

- **Identificação e edição.** Título, série/volta, meta, valor editável, referência anterior, substituição e progresso usam texto. Concluída, pendente, parcial e pulado têm rótulos, além dos sinais visuais. “Usar” copia carga e reps de referência para conferência antes de registrar. Orientação, notas, etapa e extras disputam espaço com a série quando o conteúdo rola. Testar qual valor o usuário acredita que será gravado. [Corpo do treino](../../App.tsx#L3066) · [Último registro](../../App.tsx#L3225)
- **Uma mão.** CTA inferior e controles de carga/reps com mínimo de 56 favorecem alcance. As opções globais e parte da navegação ficam no topo. Medir desvios do polegar com ambas as mãos e toques vizinhos em −/+, menus e descanso. O bloqueio de gravação e a guarda de 500 ms na adição de série ajudam quando há toques repetidos. [Controles](../../App.tsx#L2394) · [Registro](../../App.tsx#L2723) · [Adição](../../App.tsx#L3263)
- **Progresso, circuito e descanso.** Progresso informa concluídas e parciais, e pulados têm revisão. Temporizador inferior tem controles claros com nome acessível. “A seguir” está recolhido no descanso comum. Pausa curta mostra a próxima etapa e condiciona o registro. Quando tempo, desfazer, teclado e CTA competem, identificar exercício, estágio e ação com uma olhada é a prioridade. Testar mudança de volta e última estação. [Próximo passo](../../App.tsx#L2847) · [Rodapé](../../App.tsx#L3277) · [Temporizador](../../src/RestTimer.tsx#L47)
- **Teclado, áreas seguras e fontes.** Carga usa decimal-pad e reps usa number-pad. Há avanço de campo, rolagem ao foco e padding do KeyboardAvoidingView no iOS. Android depende da janela e rolagem programática. O modo compacto entra em largura abaixo de 360, altura abaixo de 650 ou escala acima de 1,3. Com teclado aberto, o timer deixa de ser exibido. Safe areas existem na raiz e painéis. Verificar cobertura de campos e CTA, fontes grandes e aparelho alto com recortes e navegação por gestos. [Campos](../../App.tsx#L2394) · [Layout](../../App.tsx#L2528) · [Keyboard](../../App.tsx#L2647)
- **Feedback e finalização.** Registro recente pode indicar recorde, com confirmação no histórico. Conclusão completa é direta e parcial pede confirmação. “Encerrar esta série” de método especial salva etapas como parcial e difere de finalizar sessão. Testar descoberta sem dependência da vibração e retorno de chamada, bloqueio de tela e modo avião. [Confirmações](../../App.tsx#L361) · [Feedback](../../App.tsx#L2755) · [Série parcial](../../App.tsx#L2822)

## Interface e identidade visual

A implementação usa a paleta escura do kit, azul elétrico e a divisão Montserrat para títulos e Inter para texto, dados e operações. O cabeçalho tem PNG local com 168 × 62,4 e contain, acima da largura de referência de 160 do kit horizontal. Conferir recorte e legibilidade em aparelho. Splash, ícone, versões horizontais, símbolo e aplicações monocromáticas têm papéis distintos no kit. A variante clara do kit não implica requisito de tema claro.

Bordas de 12 em botões, 16 em cards e 24 em painéis seguem os tokens. Controles base de 52, compactos de 48 e de treino de 56 materializam a hierarquia. Ícones Lucide de 20 nos botões e indicadores de pressão, seleção, carregamento e desabilitado aparecem de forma recorrente. Espaçamentos misturam tokens e valores locais. A revisão de consistência deve preservar quebras e alinhamentos que protegem a leitura em telas pequenas. O estado focado usa contorno azul claro mesmo no primário, onde o manual prevê branco. O cronômetro usa 22/28 no recolhido e 40/44 quando expandido com espaço. A diferença só justifica ajuste se comprometer leitura de relance. [Manual](../../ANILHO_IDENTIDADE_VISUAL.md#L342) · [Tokens](../../src/theme.ts#L1) · [Controles](../../src/ui.tsx#L102) · [Estilos](../../App.tsx#L3321)

Contraste calculado para pares opacos do código por luminância relativa sRGB. Linearização por canal no limiar 0,04045 e razão (Lmais clara + 0,05)/(Lmais escura + 0,05). Texto comum tem alvo 4,5:1. Texto grande conforme a definição WCAG e indicadores essenciais não textuais têm alvo 3:1. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

| Uso | Primeiro plano / fundo | Razão |
|---|---|---:|
| Texto principal no canvas | #FFFFFF / #09090B | 19,90 |
| Secundário em canvas, superfície, elevado e pressionado | #A1A1AA / #09090B, #18181B, #232329, #303038 | 7,76 / 6,91 / 6,10 / 5,10 |
| Primário normal e pressionado | #09090B / #3B82F6, #3779E6 | 5,41 / 4,77 |
| Branco sobre azul oficial, comparação do manual | #FFFFFF / #3B82F6 | 3,68 |
| Preenchimento da barra sobre trilho | #3B82F6 / #232329 | 4,25 |
| Azul claro em elevado e cartão de descanso | #60A5FA / #232329, #172A46 | 6,15 / 5,67 |
| Sucesso e objetivo em fundos semânticos | #4ADE80 / #153526, #C4B5FD / #302640 | 7,68 / 7,70 |
| Erro na superfície e texto escuro no destrutivo | #FF667A / #18181B, #09090B / #FF667A | 6,27 / 7,04 |
| Borda sutil na superfície | #34343C / #18181B | 1,44 |
| Borda de controle em elevado e pressionado | #71717A / #232329, #303038 | 3,23 / 2,71 |
| Borda de campo ativo sobre azul suave | #82828D / #172A46 | 3,80 |
| Anel azul claro e preenchimento primário | #60A5FA / #3B82F6 | 1,45 |
| Campo de revisão versus elevado e botão secundário versus superfície | #09090B / #232329, #232329 / #18181B | 1,27 / 1,13 |

O primário usa texto escuro. Pares de superfícies e bordas abaixo de 3 merecem ajuste quando necessários para identificar um controle, como na edição de meta da revisão. O anel tem afastamento de 2, portanto a adjacência efetiva depende da renderização. As razões não incluem antialiasing, opacidade transitória, elementos nativos, condições físicas do visor ou scrim. [Revisão](../../src/PlanReview.tsx#L111) · [Foco e estados](../../src/ui.tsx#L102) · [Cores](../../src/theme.ts#L1)

## Acessibilidade móvel

| Aspecto | Evidência e pendência | WCAG de referência |
|---|---|---|
| Nome, papel e estado | Button fornece label, role, selected, expanded, busy e disabled. Campos de treino nomeiam carga/reps. Tabs, chips e seleção têm estado. Conferir nomes que dependem do conteúdo filho, hints de erro e títulos que encurtam | 4.1.2, 2.4.6 |
| Ordem e foco | Cabeçalhos têm role. Sheet usa accessibilityViewIsModal e modais têm onRequestClose. Falta coordenação explícita de foco assistivo na transição. Testar TalkBack e VoiceOver na ida e na volta, inclusive botão removido | 2.4.3, 2.4.7, 2.4.11 |
| Cor e contraste | Estado de série tem texto/check, seleção tem marca, calendário tem legenda e nomes. Testar indicadores de foco, contornos de campo e luz intensa | 1.4.1, 1.4.3, 1.4.11 |
| Texto ampliado | Há compactação por escala, mas também linhas limitadas, campos de nota com altura definida e linhas virtualizadas de ordenação. Verificar truncamento e controles cobertos com nomes longos e fonte a 200% ou maior ajuste disponível | 1.4.4, 1.4.10 |
| Alvos | Button compacto 48, registro e ajustes 56. Detalhe textual da reordenação sem tamanho mínimo. Medir área e adjacências reais | 2.5.8 e guias nativos |
| Valores, erros e anúncios | Campos trazem quilogramas e repetições. Resumo usa abreviações. Há anúncios de registro e fim de descanso e região polida para alguns feedbacks. Verificar pronúncia, duplicidade e associação do erro com o campo | 3.3.1, 3.3.2, 4.1.3 |
| Gráficos | Pontos e barras expõem data, resumo/medida e seleção. Há registros em texto. Validar cronologia no foco, descoberta da região horizontal e associação ponto/registro | 1.1.1, 1.3.1, 4.1.2 |
| Alternativas a gestos e tempo | ReorderList tem setas e anúncio da posição. Desfazer usa timeout do Android e pelo menos 15 s com leitor detectado. Testar acesso a tempo, inclusive Switch Access ou Controle Assistivo | 2.5.7, 2.2.1 conforme aplicável |

[Componentes](../../src/ui.tsx#L12) · [Ordenação](../../src/ReorderList.tsx#L101) · [Gráfico](../../src/ExerciseHistoryChart.tsx#L64) · [Calendário](../../src/ProgressViews.tsx#L72). A inspeção não estabelece conformidade integral com WCAG nem comportamento idêntico entre tecnologias assistivas.

## Prevenção e recuperação de erros

| Situação | Proteções existentes | Validação necessária |
|---|---|---|
| Arquivar, excluir e duplicar | Confirmações, arquivo reversível, bloqueio de ficha ativa em treino. Cópia passa a existir antes de abrir editor | Cancelar preserva registros. Confirmar que voltar do editor não parece cancelar a cópia |
| Remover série e corrigir registro | Apenas pendentes elegíveis, mantém uma série, desfazer e reabertura explícita | Testar toques concorrentes, diferença entre desfazer e reabrir, foco no aviso |
| Edição e interrupção | Rascunho local, saída protegida, descanso e sessão persistidos | Reabrir offline com edição pendente, descanso ou rascunho e conferir contexto e dados |
| Falha local | Leituras repetíveis separadas de escrita, recarga para gravação incerta, mensagens sem driver e avisos identificáveis de cadência | “Tentar novamente”, “Recarregar dados” e “Voltar” indicam o próximo passo com formulário preservado |
| Atualização da ficha | Revisão opcional depois de salvar treino. Conflito e rascunho bloqueiam aplicação | Alternar resumo/detalhe, testar meta inválida e confirmar que histórico continua salvo |

[Operações](../../src/operations.ts) · [Mensagens](../../App.tsx#L197) · [Rascunho](../../App.tsx#L1784) · [Revisão](../../src/PlanReview.tsx#L41)

## Heurísticas de Nielsen

| Heurística | Evidência no Anilhô | Oportunidade |
|---|---|---|
| Visibilidade do estado | Contagem, descanso, confirmação de série e recorde | Expor destino da próxima ação, E01 |
| Correspondência com o mundo real | Kg, ficha, volta e estação | Distinguir planejado, anterior e atual, E06 |
| Controle e liberdade | Voltar, desfazer, retomar pulado e manter ficha original | Preservar foco e posição, E02/E09 |
| Consistência e padrões | Botões compartilhados, setas e fechamento de painéis | Tornar previsível retorno entre painel e prévia, E09 |
| Prevenção de erros | Bloqueios, confirmações e guarda de gravação | Dar controle explícito na revisão, E05 |
| Reconhecimento em vez de memorização | Último registro, recentes e sugestão | Mostrar alvo da ação perto do CTA, E01 |
| Flexibilidade e eficiência | Registro rápido, −/+, seleção múltipla e setas | Descobrir saída parcial sem procurar no topo, E04 |
| Estética e design minimalista | Tema sóbrio e ação inferior dominante | Priorizar identificação e valores operacionais, E06 |
| Diagnóstico e recuperação | Erros de campo, recuperação de rascunho e recarga | Manter foco no contexto que requer correção, E02/E10 |
| Ajuda e documentação | Orientação por ocorrência e explicação do grupo muscular | Ajuda breve no momento da escolha, E03/E06 |

[Dez heurísticas de Jakob Nielsen](https://www.nngroup.com/articles/ten-usability-heuristics/)

## Perfis e hipóteses

| Perfil | Tarefa | Dificuldade potencial |
|---|---|---|
| Iniciante | Criar ficha e executar primeiro treino | Entender objetivo opcional, termos e origem dos valores |
| Intermediário | Repetir ficha e usar referência | Distinguir meta, última série e gráfico |
| Avançado | Circuitos e métodos especiais | Identificar fase, estação e por que ações ficam indisponíveis |
| Pouco tempo | Retomar, substituir e finalizar parcial | Alcançar opção correta e evitar registrar no exercício errado |
| Baixa visão | Identificar série, timer e histórico | Fonte ampliada, campo escuro, abreviações e foco modal |
| Limitação motora | Ajustar e registrar com uma mão ou tecnologia assistiva | Espaçamento, tempo de desfazer e alternativas a arrasto |
| Uso por vários anos | Buscar sessões e interpretar evolução | Fichas homônimas, retorno ao scroll, filtros e séries extensas |

Estas são hipóteses de avaliação especializada, sem pesquisa com participantes.

## Problemas encontrados

### E01 · P1 · Rodapé compacto perde o contexto do registro durante o descanso

- **Categoria e fluxo:** ergonomia e prevenção de erro, treino ativo.
- **Evidência C/R:** em modo compacto com descanso em execução, o texto de contexto do CTA é ocultado. O descanso comum recolhido omite “A seguir”. O exercício pode ter avançado e seu título está no corpo rolável. Há risco de registrar a série seguinte tomando a anterior como referência. [App.tsx](../../App.tsx#L2855) · [App.tsx](../../App.tsx#L3277) · [RestTimer.tsx](../../src/RestTimer.tsx#L82)
- **Impacto e frequência:** alto, potencialmente a cada avanço com descanso em tela compacta.
- **Solução D:** manter exercício e número da série/volta próximos do CTA com acomodação para nomes longos.
- **Complexidade e regressão:** média, com risco médio de reduzir espaço dos campos ou interferir na pausa curta.
- **Aceite:** com descanso, registro recente, troca de estação e rolagem, o destino do CTA permanece identificável sem toque adicional. Registro válido continua em um toque.

### E02 · P1 · Transições dependem do foco assistivo padrão do sistema

- **Categoria e fluxo:** acessibilidade, abrir e fechar painéis e avançar no treino.
- **Evidência C/R:** o sheet declara isolamento modal e o app faz anúncios e foca campos. Não existe rotina explícita de foco assistivo de entrada/retorno, inclusive quando a linha acionadora é removida. Depende do comportamento nativo. [ui.tsx](../../src/ui.tsx#L46) · [App.tsx](../../App.tsx#L909) · [App.tsx](../../App.tsx#L2755)
- **Impacto e frequência:** alto para leitores, a cada transição pertinente.
- **Solução D:** coordenar foco inicial e retorno ao acionador ou sucessor lógico. Preservar a distinção entre foco assistivo e teclado.
- **Complexidade e regressão:** média, risco médio de roubar foco ou duplicar fala.
- **Aceite:** TalkBack e VoiceOver percorrem menus, nota, substituição, avanço e finalização, sem escapar do modal nem reiniciar o percurso sem contexto.

### E03 · P2 · Objetivo vazio e cadastro de exercício têm entradas pouco explícitas

- **Categoria e fluxo:** descoberta, primeiro acesso.
- **Evidência C/R:** o vazio prioriza Criar ficha. Objetivo vazio é cadastrado pelo menu do +. Exercício próprio aparece como ação da biblioteca e varia com a busca. [App.tsx](../../App.tsx#L1063) · [App.tsx](../../App.tsx#L1119) · [App.tsx](../../App.tsx#L1539)
- **Impacto e frequência:** médio na primeira montagem e cadastros ocasionais.
- **Solução D:** testar acesso textual ao objetivo no vazio e explicação curta de que ele é opcional. Manter o nome buscado na ação de cadastro.
- **Complexidade e regressão:** baixa, risco baixo de poluir o vazio.
- **Aceite:** usuário encontra ficha sem objetivo, objetivo sem ficha e cadastro de exercício ausente sem instrução externa.

### E04 · P2 · Finalização parcial exige menu ou troca de tela

- **Categoria e fluxo:** navegação, saída de treino com pendências.
- **Evidência C:** a ação inferior prioriza registro enquanto há série disponível. Finalizar está no menu do topo ou na lista de exercícios. O fluxo parcial pede confirmação. [App.tsx](../../App.tsx#L387) · [App.tsx](../../App.tsx#L2954) · [App.tsx](../../App.tsx#L3304)
- **Impacto e frequência:** médio em interrupções e treinos com pouco tempo.
- **Solução D:** expor saída próxima ao progresso quando já existe execução.
- **Complexidade e regressão:** baixa a média, risco médio de competir com registro.
- **Aceite:** ação descoberta na própria tela, confirmação conserva contagem e revisão de pulados, cancelamento restaura a série corrente.

### E05 · P2 · Todas as alterações da ficha vêm selecionadas

- **Categoria e fluxo:** prevenção de erro, revisão pós-treino.
- **Evidência C/R:** a seleção inicial cobre todas as mudanças. Antes e depois imprimem listas sequenciais de toda a ficha. Um toque aplica o conjunto efetivo. [PlanReview.tsx](../../src/PlanReview.tsx#L48)
- **Impacto e frequência:** médio a alto quando uma sessão mudou várias ocorrências. Pode aplicar extra, troca ou ordem inadvertidamente.
- **Solução D:** testar seleção deliberada e resumo das consequências ao lado do CTA, com comparação por ocorrência.
- **Complexidade e regressão:** média, risco médio em dependências e conservação de metas.
- **Aceite:** aplicar uma mudança escolhida, retornar de detalhes com seleção intacta e confirmar que conflito ou rascunho protege o original e o histórico.

### E06 · P2 · Meta, valor de registro e referência anterior disputam atenção

- **Categoria e fluxo:** carga cognitiva, treino ativo e aprendizado de métodos.
- **Evidência C/R:** orientação, notas, método, meta, controles e referência aparecem em módulos separados. A referência está após os controles, com rolagem possível. [App.tsx](../../App.tsx#L3066) · [App.tsx](../../App.tsx#L3153) · [App.tsx](../../App.tsx#L3225)
- **Impacto e frequência:** médio, recorrente em fichas com notas, circuito ou método.
- **Solução D:** aproximar “Agora”, “Meta” e “Último registro” quando diferentes, com ajuda junto ao estágio do método.
- **Complexidade e regressão:** média, risco médio de ocultar orientação ou misturar referência após troca.
- **Aceite:** identificar antes de tocar qual valor será gravado e de onde veio. Cobrir carga em branco, zero, substituição e pausa curta.

### E07 · P2 · Limite de campo de meta na revisão é pouco distinguível

- **Categoria e fluxo:** contraste não textual, edição de meta.
- **Evidência C:** fundo canvas de campo sem borda explícita vs card elevado tem 1,27:1 antes do foco. [PlanReview.tsx](../../src/PlanReview.tsx#L111) · [ui.tsx](../../src/ui.tsx#L78)
- **Impacto e frequência:** médio para baixa visão e luz forte, a cada edição nessa superfície.
- **Solução D:** usar limite de controle perceptível com 3:1 em relação à cor adjacente relevante.
- **Complexidade e regressão:** baixa, risco baixo localizado.
- **Aceite:** identificar campo com e sem valor antes do foco. Medir adjacência e conferir estado de erro e foco.

### E08 · P2 · Detalhe de circuito na ordenação usa área de texto

- **Categoria e fluxo:** acessibilidade motora, ordenação.
- **Evidência C:** título com detalhes tem role de botão e onPress no texto com linha 22, sem mínimo declarado. Setas oferecem alternativa ao arrasto. [ReorderList.tsx](../../src/ReorderList.tsx#L124)
- **Impacto e frequência:** médio quando é necessário consultar a composição do circuito.
- **Solução D:** oferecer área de ação de 48 × 48 sem sobrepor setas.
- **Complexidade e regressão:** baixa, risco baixo no cálculo do layout virtualizado.
- **Aceite:** medir alvo em ambas as plataformas e abrir detalhes via toque e foco sem arrastar nem mover a linha.

### E09 · P2 · Ao fechar prévia de troca, perde-se a lista de origem

- **Categoria e fluxo:** continuidade da navegação, comparação de fichas e retorno de detalhe.
- **Evidência C/R:** prévia substitui o painel Trocar treino, e fechar faz o fechamento geral. Histórico preserva rota de origem, mas a restauração da posição da lista e do calendário depende de ensaio. [App.tsx](../../App.tsx#L306) · [App.tsx](../../App.tsx#L678) · [App.tsx](../../App.tsx#L1123)
- **Impacto e frequência:** médio, em comparações e consultas repetidas.
- **Solução D:** voltar ao painel original com item em vista e verificar posição/filtros após detalhes.
- **Complexidade e regressão:** média, risco médio de abrir painel indevido depois de iniciar.
- **Aceite:** botão visual e Voltar Android restauram a lista que abriu a prévia. Abrir registros próximos sem refazer filtros ou rolagem extensa.

### E10 · P3 · Anúncios e desfazer transitórios precisam de validação

- **Categoria e fluxo:** feedback acessível, tempo de descanso e registro.
- **Evidência C/R:** anúncios explícitos de registro e fim do descanso, região polida em alguns avisos e timeout adaptado. Tempo é formatado no nome do controle. Fluência, duplicidade e acesso à ação não foram medidos. [App.tsx](../../App.tsx#L2596) · [App.tsx](../../App.tsx#L2767) · [App.tsx](../../App.tsx#L3277) · [RestTimer.tsx](../../src/RestTimer.tsx#L60)
- **Impacto e frequência:** potencialmente recorrente durante o treino com leitor.
- **Solução D:** ajustar anúncios por evento e verbalizar unidades se os ensaios mostrarem dificuldade. Reforçar acesso à revisão da série.
- **Complexidade e regressão:** baixa a média, risco médio de duplicar ou interromper fala.
- **Aceite:** registro e fim são entendidos uma vez por evento, sem fala por segundo. Dá tempo de descobrir o desfazer. Zero, vírgula, kg e duração são inteligíveis.

### E11 · P3 · Temporizador recolhido abaixo da escala de destaque do manual

- **Categoria e fluxo:** interface e legibilidade, descanso.
- **Evidência C/D:** 22/28 por padrão, 40/44 expandido em largura suficiente. É uma escolha de densidade. Falta validar leitura de relance. [RestTimer.tsx](../../src/RestTimer.tsx#L86) · [Manual](../../ANILHO_IDENTIDADE_VISUAL.md#L471)
- **Impacto e frequência:** desconforto potencial a cada pausa com reflexo ou baixa visão.
- **Solução D:** testar ampliação onde houver espaço, preservando contexto e áreas de toque.
- **Complexidade e regressão:** baixa, risco baixo a médio de quebra do rodapé.
- **Aceite:** ler o tempo sem expandir em ambientes claro e escuro, com controles íntegros e fonte grande.

## Impacto versus esforço

| Impacto potencial | Esforço baixo | Esforço médio |
|---|---|---|
| Alto | E07 para edição com baixa visão | E01 e E02 |
| Médio | E03 e E08 | E04, E05, E06 e E09 |
| Condicionado a ensaio | E11 | E10 |

Melhorias rápidas: fortalecer o limite do campo na revisão, ampliar o alvo dos detalhes da ordenação e tornar explícito o objetivo opcional no vazio. Ordem recomendada: E01/E02 com validação física, E07/E08 e E04 na sequência, E05 antes de ampliar uso da revisão, E03/E06 com teste de compreensão, E09 após medir perda de contexto. E10/E11 dependem de medição. Impacto e frequência são estimativas sem telemetria.

## Roteiro Android e iOS

Usar build instalado e base descartável. Registrar modelo, SO, build, largura, escala, tecnologia assistiva e conectividade. Cobrir aparelho compacto e grande, fonte padrão e ampliada, luz forte e brilho baixo. Coletar captura com dados fictícios caso disponível.

| Ensaio | Critério observável |
|---|---|
| Primeira abertura em modo avião, cadastro de objetivo vazio, ficha com exercício existente e novo, primeiro treino | Sem dependência de conexão, tarefa descoberta e registro preenchido em um toque |
| Fichas homônimas, prévia, duplicação, arquivamento/restauração | Origem distinguível, voltar previsível, confirmação preserva dados |
| Tradicional, circuito, drop set, rest-pause e super slow | Exercício, série, volta e etapa reconhecíveis. Testar descanso, refocus, troca automática, recorde e tela compacta |
| Editar com ambas as mãos em rodadas de uma mão, carga vazia/zero/2,5/2.5 | Distinção preservada. Teclado, campos e CTA visíveis. Medir alvos, espaçamento e alcance |
| Extras, troca com nota, remover/desfazer, pulados, ordem e saída parcial | Critérios CA-07 a CA-42 aplicáveis, confirmações e feedback compreensíveis. Setas equivalentes ao arrasto |
| Android Voltar com teclado, Modal, Alert, editor e treino. iOS Voltar e escape com VoiceOver | Volta ao nível esperado, foco consistente e perda protegida |
| TalkBack, VoiceOver e controle por varredura | Nome, papel, unidade e seleção claros. Foco contido no modal, alternativas aos gestos e gráficos navegáveis |
| Encerrar e retomar offline durante descanso, edição e rascunho. Falhas isoladas A02/A03 | Dados recuperados, feedback correto, recarregar sem gravar de novo |
| Revisão → detalhe → voltar, aplicar parte ou manter original | Metas e seleção preservadas, conflito e rascunho protegem ficha, histórico recuperável |
| Histórico longo, filtros, calendário e gráfico | Medir retorno ao contexto, navegação e leitura. Cobrir RD01 da etapa 04.01 |

## Roteiro de usabilidade com usuários reais

Recrutar pessoas que cubram os sete perfis, permitindo sobreposição. Incluir quem usa leitor de tela, texto ampliado e interação assistiva no próprio aparelho. Usar consentimento e dados fictícios. Simular treino sem esforço físico obrigatório.

1. Pedir que monte e execute uma ficha para dois exercícios a partir da primeira abertura. Observar descoberta de objetivo opcional e de cadastro próprio.
2. Interromper brevemente. Pedir retomada e um registro com uma mão quando confortável. Antes de tocar após o descanso, perguntar qual exercício e série receberão o registro.
3. Simular equipamento ocupado e pouco tempo. Solicitar substituição, retomada de pulado, nota, reordenação sem arrasto e saída parcial. Para avançados, adicionar circuito e rest-pause.
4. Pedir que aplique só uma mudança da sessão à ficha e encontre o último registro de um exercício. Usar base representativa para quem consulta histórico antigo.
5. Medir sucesso independente, ajuda, abandono, tempo de descoberta, tempo de execução, toques, rolagens, erros de alvo e entendimento do resultado. Registrar dificuldade percebida logo após cada tarefa. Comparar com a matriz estática somente após obter dados observados.

## Limitações e parecer final

O ambiente verificou a inicialização do Metro e regras automatizadas, sem validação visual e interativa em aparelho. Permanecem pendentes medições reais de toques, foco, teclado, brilho, área efetiva e escala. A primeira abertura offline ainda precisa ser confirmada em build instalado. A prioridade dos achados pode mudar após tarefas assistivas e uso em situação de atenção dividida.

A base do treino é compatível com o uso rápido e local. Preservar o registro em um toque e as confirmações de perda ou encerramento parcial. As primeiras correções devem reforçar a identificação do destino da próxima ação e a continuidade de foco.

## Acompanhamento após as correções E01–E11

**Situação em aparelho: pendente em Android e iOS.** A revisão abrangeu a árvore de trabalho com as correções sobre `ce79e93`. O host Windows não disponibilizou ADB, SDK Android ou ferramentas de acesso a iOS. O `pnputil` não encontrou dispositivos conectados nas classes Android USB e WPD acessíveis. A consulta complementar de dispositivos via CIM foi bloqueada no ambiente. Não havia APK ou IPA no workspace para instalação. Sem acesso a um dispositivo com o build instalado, não foi possível ativar modo avião, usar TalkBack ou VoiceOver, executar toques reais ou capturar telas.

**Evidência automatizada:** `node --test --test-reporter=spec tests/skip.cjs tests/regression.cjs` passou com 105 testes, zero falhas e zero ignorados. A suíte inclui validação do tempo falado, tempo pausado, zero no vencimento e regras de treino e persistência. Esses resultados não observam o foco nativo, a fala produzida pelos leitores, a conectividade do aparelho nem o número de toques reais.

| Achado | Android com TalkBack, em modo avião | iOS com VoiceOver, em modo avião | Evidência a registrar no aparelho |
|---|---|---|---|
| E01 | Pendente | Pendente | No descanso em layout compacto, exercício e número de série ou volta visíveis junto à ação. Conferir mudança de estação e fonte ampliada. |
| E02 | Pendente | Pendente | Na abertura e saída de nota, seleção, consulta e ordenação, observar foco inicial, contenção e retorno. Repetir quando a origem tiver sido removida. |
| E03 | Pendente | Pendente | Em instalação limpa, encontrar objetivo vazio, criar ficha sem objetivo e cadastrar um nome ausente da biblioteca. |
| E04 | Pendente | Pendente | Com execução e pendências, acionar a finalização, conferir contagem e cancelar. Repetir confirmando e verificar o registro parcial no histórico. |
| E05 | Pendente | Pendente | No resumo, conferir seleção inicialmente vazia, marcar uma mudança, editar uma meta, voltar de detalhes e aplicar somente o escolhido. |
| E06 | Pendente | Pendente | Distinguir a meta, o último registro e os valores a registrar. Conferir carga em branco, zero e referência após substituição. |
| E07 | Pendente | Pendente | Identificar o limite do campo de meta antes do foco e nos estados focado e inválido, incluindo luz forte. |
| E08 | Pendente | Pendente | Medir o alvo de detalhes do circuito e abrir com leitor de tela sem mover o bloco. Repetir junto às setas. |
| E09 | Pendente | Pendente | Voltar da prévia para a escolha na mesma posição. No histórico, abrir detalhe e retornar com mês, dia, filtros e posição preservados. |
| E10 | Pendente | Pendente | Ouvir registro, recorde e fim do descanso. Conferir carga e duração faladas, ausência de fala por segundo, término natural e pausa pulada. Acionar Desfazer antes de expirar. |
| E11 | Pendente | Pendente | Ler o tempo recolhido de relance e conferir `00:00`, alvos e ação de registro em tela compacta com fonte ampliada. |

**Registro em um toque:** continua estimado pela rota da tela na análise de código. A confirmação em aparelho requer uma série tradicional pronta com carga e repetições válidas. Sem leitor de tela, tocar uma vez em **Concluir série** e verificar uma única gravação, avanço e descanso. Com TalkBack ou VoiceOver, focar o botão e ativá-lo uma vez com o gesto padrão do leitor. Contabilizar navegação pelo foco separadamente da ativação. Repetir em modo avião após fechar e reabrir o aplicativo e conferir a série salva no histórico. Nenhum toque foi medido nesta rodada.
