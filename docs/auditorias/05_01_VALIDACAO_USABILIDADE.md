# Anilhô — 05.1 · Validação integrada de usabilidade

## Resumo executivo

**Parecer: reprovado para o aceite integrado de E01 a E11.** A revisão da ficha perdeu a comparação antes/depois exigida pela seção 4.8. Há caminhos centrais de treino em que a nova coordenação de foco sequer é acionada. O destino do registro ganhou um lugar fixo, mas pode perder a identificação visual com nome longo e fonte ampliada. O registro tradicional com valores prontos conserva um acionamento pelo código.

O typecheck, os testes Node e o empacotamento Android/iOS passaram. O aceite de leitura, foco, ergonomia, retomada offline e descoberta segue pendente em aparelho.

## Escopo e evidências

- **Estática** significa leitura da árvore local e comparação com `ce79e93ce6735d5cbd34a25433b79be983d6978b`. Os toques abaixo são estimativas para o mesmo estado inicial. Rolagem, digitação, espera e navegação assistiva são observações separadas.
- **Executada** abrange comandos no Windows com Node 22.21.0, dependências existentes e fixtures SQLite isoladas. A exportação gera bundles e ativos.
- **Pendente em aparelho** abrange interação e renderização nativas. ADB e variáveis de SDK Android estavam indisponíveis, a enumeração da classe Android USB retornou zero dispositivos e o host Windows não oferece simulador iOS. Não houve medida física, validação offline do build instalado ou execução de TalkBack e VoiceOver.
- Referências do produto e dos critérios. [AGENTS](../../AGENTS.md) · [Especificação](../../ANILHO_ESPECIFICACAO.md) · [Identidade visual](../../ANILHO_IDENTIDADE_VISUAL.md) · [Auditoria 05](05_USABILIDADE_EXPERIENCIA_ACESSIBILIDADE.md)
- Precedentes consultados para recuperação A02/A03, integridade B01/B02, regras C01–C06 e escala do Histórico RD01. [01](01_ARQUITETURA_E_QUALIDADE.md) · [02](02_BANCO_DE_DADOS.md) · [02.01](02_01_REGRESSAO_ESTABILIZACAO.md) · [03](03_REGRAS_DE_NEGOCIO.md) · [04](04_DESEMPENHO_E_RECURSOS.md) · [04.01](04_01_REGRESSAO_DESEMPENHO.md)

## Revisão das alterações

| Arquivo | Mudança sobre HEAD e alcance |
|---|---|
| [App.tsx](../../App.tsx) | Rodapé e leitura de valores no treino, atalho de finalização, foco e anúncios, entrada de cadastro, navegação da prévia e Histórico montado sob o detalhe. O maior acoplamento novo está entre referências de foco, revisão, teclado e ciclo de vida dos painéis. |
| [ui.tsx](../../src/ui.tsx) | Refs encaminhadas pelos componentes base, foco de entrada em painéis que fornecem um alvo e fila de anúncios no iOS. Componentes compartilhados merecem verificação transversal em telas de edição e treino. |
| [PlanReview.tsx](../../src/PlanReview.tsx) | Seleção vazia, rótulos de checkbox, borda e erro por campo, resumo e ordem final. O domínio de comparação e aplicação conserva o contrato anterior. |
| [ReorderList.tsx](../../src/ReorderList.tsx) | Área de detalhe explicitamente acionável em ambas as ordenações, com setas preservadas. A altura da linha segue calculada pela escala. |
| [RestTimer.tsx](../../src/RestTimer.tsx) e [restClock.ts](../../src/restClock.ts) | Tempo em linguagem natural, métrica maior, vencido como expansível sem controles de ajuste. Prazo absoluto e relógio derivados do estado existente. |
| [regression.cjs](../../tests/regression.cjs) | O diff original já verificava duração falada e props do timer. Nesta etapa foram acrescentadas asserções de rejeição da aplicação vazia sem perda da revisão ou do histórico e presença/ausência de controles conforme o estado do descanso. |

A auditoria adiciona este relatório e asserções à suíte existente. A comparação cobre as alterações locais, inclusive a auditoria 05 que já estava fora do índice. Paleta, fontes locais, ativos de marca e tokens centrais seguem os mesmos no diff. O controle da sessão, a navegação por pendências e as operações de escrita continuam apoiados no código de domínio existente.

## Matriz de validação E01–E11

| ID | Causa e aceite pelo código | Toques, impacto, identidade, acessibilidade e complexidade | Situação |
|---|---|---|---|
| E01 | Contexto sai do conteúdo rolável do timer e aparece junto ao CTA, inclusive no compacto e na pausa curta. Série/volta precede o nome. CTA acessível recebe o contexto completo e, na pausa curta, o próprio texto é acessível. | Registro continua com 1 acionamento. Nome limitado a duas linhas, aviso de registro e contexto fora da área com altura limitada. Pode reduzir o corpo visível com fontes grandes. Mantém tipografia e hierarquia do CTA. | Parcial. RE03. Medir nome longo, estações e rodapé. |
| E02 | `Panel.onShow` cobre alvos declarados. Nota, consulta, ordenação e seletor têm entrada. O treino tenta devolver o foco ao acionador ou a um sucessor, evita interferir com teclado e foca o título no resumo. | Sem toques visuais adicionados. Temporização fixa de 350 ms e dependências entre painel, operação e foco fragilizam o retorno. A troca de subpágina do seletor depende do sistema. A ordem de fala e a contenção são nativas. Identidade visual preservada no código. | Incompleto. RE02. TalkBack e VoiceOver pendentes. |
| E03 | Vazio oferece “Criar objetivo” e explica ficha sem objetivo. Busca sem resultado nominal oferece cadastrar o termo. A seleção de grupo e o cadastro continuam locais. | Objetivo vazio estimado 4→3 acionamentos incluindo foco e salvar. Ficha e exercício mantêm o caminho, com ação de cadastro antes dos recentes. Componentes e hierarquia existentes. Releitura do cabeçalho na troca para o formulário depende do sistema. Complexidade baixa. | Atendido estruturalmente. Descoberta independente pendente. |
| E04 | Com execução e próxima série disponível, botão ao lado do progresso abre a mesma confirmação. Contagem inclui pendências puladas. “Continuar treino” mantém a série, e “Revisar exercícios” leva à lista. | Parcial pelo novo atalho 3→2, quando alcançável. Completa conserva 1. Nova ação outline preserva a primazia visual do registro, mas pode sair da vista ao rolar. Lista segue oferecendo finalização, inclusive com sessão vazia, sujeita à confirmação de descarte. | Atendido estruturalmente. Verificar teclado, pulados e alcance. |
| E05 | Inicial vazia, aplicação desabilitada, escolhas e metas no estado do app, com validação de rascunho/conflito no domínio. O resumo substitui a comparação exigida na seção 4.8. | Aplicar N mudanças exige N seleções + confirmação. Sem custo novo para seguir com a original. Menos leitura repetitiva, mas a lista de efeitos repete os rótulos e omite o estado resultante de combinações. Checkbox agora nomeado e com estado habilitado/desabilitado. | Reprovado no contrato da prévia. RE01. Preservação nativa ao voltar pendente. |
| E06 | Meta, último registro e valores editáveis têm rótulos distintos. Referência sobe para antes dos campos. Carga nula ganha indicação textual. Troca limpa rascunhos e recarrega referência efetiva. | Usar e registrar continuam separados, 2 acionamentos. Alterar os dois campos e registrar continua em 3, sem contar teclado. Em sessão com referência os campos ficam mais abaixo. A separação visual segue tokens. Etapas, origem do preenchimento e distinção nulo/zero precisam de ensaio de compreensão. | Parcial. Verificar cadência, troca, pausa curta e valores predefinidos. |
| E07 | Borda de controle e erro ao lado do campo. Rótulo acessível identifica mudança, meta e unidade. | Nenhum acionamento a mais. Usa cor semântica e mínimo vertical de 48. A validação por campo replica parte de regras do domínio, ainda que use `validateSet`. Anel externo, mensagens e campos lado a lado exigem inspeção ampliada. | Atendido para o par estático principal. Estados de foco e erro em aparelho pendentes. |
| E08 | Detalhe em Pressable com mínimo 48 × 48, nome, posição e estado desabilitado durante movimento. As setas seguem disponíveis. | Um acionamento para o detalhe. Alvo separado de alça e setas. Azul e sublinhado sinalizam ação. Nome visual limitado a duas linhas. Altura virtualizada e leitura do estado no circuito merecem ensaio. | Atendido na declaração da área. Medição e leitura nativas pendentes. |
| E09 | Prévia e lista de troca viram páginas do mesmo painel. Botão de volta, X e `onRequestClose` voltam à escolha. Offset tem captura e restauração. Histórico permanece montado atrás do detalhe com entrada e acessibilidade desativadas. | Retorno da prévia 1 acionamento, sem reabrir Trocar treino. Filtros e janela persistem em memória. Foco de retorno no item não é explícito e o histórico oculto pode continuar carregando relatórios. Componentes visuais reaproveitados. | Parcial. RE04. Posição real, foco e custo em lista longa pendentes. |
| E10 | Rótulo e valor do timer separados, duração verbalizada, região sem atualização falada a cada tick, anúncio por prazo observado e ação explícita de pular. Desfazer mantém o tempo adaptável. | Sem toque obrigatório. iOS enfileira mensagens. Substituição do controle ao vencer e transferência de foco podem disputar a fala e o acesso ao CTA. Mudança alcança também descanso consultado em painel. Identidade visual preservada. | Parcial. RE02. Fluência, repetição, latência e janela do desfazer pendentes. |
| E11 | Recolhido muda de 22/28 para 32/36, ou 28/32 no estreito, e preserva 40/44 expandido quando há largura. `00:00` usa o mesmo componente, com estado concluído e sem controles de ajuste. | A leitura de relance não exige abrir o painel pelo código. O vencido ganha foco acionável para expandir, mesmo quando basta ler o zero. Mantém Inter tabular e estados semânticos. Timer maior em área rolável pode cortar a prévia e exigir gesto. | Melhoria estática. RE03. Luz, escala e espaço pendentes. |

## Regressões e problemas encontrados

### RE01 · P2 · Prévia da ficha perde a comparação de estado

**Confirmado por diff e especificação.** A seção 4.8 pede antes/depois com identificação pela posição original. Marque troca, adição de série e ordem para uma ocorrência. O resumo repete os rótulos de mudança, incluindo o nome original no rótulo da adição mesmo se a troca fizer a série pertencer ao substituto. A nova ordem, quando exibida, informa nome e contagem, sem pares anterior/resultante de metas ou orientação. É possível aplicar uma seleção válida com compreensão incompleta do resultado. O cálculo e a escrita da seleção continuam protegidos em `previewPlan` e `updateFromWorkout`. [Interface](../../src/PlanReview.tsx#L53) · [Comparação](../../src/planChanges.ts#L97) · [Contrato](../../ANILHO_ESPECIFICACAO.md#L116)

### RE02 · P1 · Transições centrais ainda dependem do foco nativo

**Lacuna confirmada no código, efeito assistivo pendente.** O efeito depende de painel, lista, revisão, estado de gravação e teclado. Ao registrar uma série e avançar normalmente, não há solicitação de foco. Ele pode ficar no CTA reutilizado com rótulo novo, sem teste de como cada leitor recebe a mudança. Na pausa curta, o CTA desaparece, e o foco pode ir ao texto de contexto. Ao vencer ou pular a pausa, o texto perde a exposição assistiva e o CTA volta sem solicitar foco. O término é anunciado, mas esse anúncio não move o foco. Cadastro/consulta dentro do seletor também alteram seu conteúdo sem novo `onShow`. Reproduzir lendo em voz alta o foco antes e depois de cada transição e confirmar se o próximo controle pode ser ativado sem reconstruir o percurso. [Foco no treino](../../App.tsx#L2745) · [Registro](../../App.tsx#L2870) · [Rodapé](../../App.tsx#L3428) · [Seletor](../../App.tsx#L1530)

### RE03 · P2 · Identificação do exercício e área útil do treino podem se perder em escala alta

**Limite confirmado no código, impacto visual pendente.** O contexto fixo tem duas linhas e põe número e etapa antes do nome. Com nomes longos e semelhantes, o trecho que distingue o exercício pode ficar após a elipse. O aviso do último registro e o contexto ficam fora da rolagem limitada. Somados a timer, CTA e eventual aviso de remoção, podem comprimir a área dos campos ou os controles do descanso. O nome acessível completo reduz o risco para quem usa leitor. O caso também afeta quem usa fonte grande sem leitor. [Rodapé](../../App.tsx#L3409) · [Timer](../../src/RestTimer.tsx#L50)

### RE04 · P2 · Posição de rolagem e foco de retorno não são equivalentes

**Lacuna confirmada no código, efeito assistivo pendente.** Voltar da prévia recria o ScrollView pela chave da página, tenta reposicioná-lo por `contentOffset` e pede foco no título. Não há ID/ref do item acionador para retomar a leitura. Voltar do detalhe do Histórico mantém a lista montada e a torna acessível de novo, sem ação explícita de foco para a entrada de origem. Com uma lista longa, é possível manter o trecho na tela e ainda perder o ponto de leitura. Como a lista permanece montada sob o detalhe, há também custo potencial de relatórios pendentes e memória. [Painel](../../App.tsx#L924) · [Escolha](../../App.tsx#L1166) · [Histórico](../../App.tsx#L618)

Nenhum P0 foi identificado. RE01 é uma regressão frente ao HEAD. RE02 combina lacunas anteriores com a transição nova da pausa curta. RE03 e RE04 registram impactos a confirmar em execução.

## Regressão dos fluxos principais

| Fluxo | Revisão estática e cobertura executada | Aceite físico |
|---|---|---|
| Primeiro acesso, objetivos e fichas | Vazio e atalhos locais, objetivo opcional. Suíte cobre carga inicial D05, fichas homônimas, rascunhos, restauração e sequência. | Instalação limpa offline, descoberta e fluxo de salvamento. |
| Cadastro de exercícios | Busca e formulário seguem no seletor existente, com nome buscado repassado. D12 cobre índice, acentos e precedência de grupo, sem montar a biblioteca nativa. | Abrir, cadastrar nome inexistente, conferir grupo e inclusão. |
| Início, retomada e registro | Caminho de 1 acionamento para iniciar/retomar na home e registrar com valores válidos. A02/S/F conferem gravação única, recuperação, pendências e reabertura. | Toque único, repetição rápida, fechamento e modo avião. |
| Carga, reps, referência e descanso | Referência movida e validação de registro reaproveitada. F/T e relógio D08/C06/E10 cobrem nulo/zero, prazos, pausa curta, duração e vencimento. | Teclado, vírgula, ponto, alvo do CTA e contexto sob descanso. |
| Métodos e circuitos | Gravações por etapa e fila por volta/estação continuam baseadas no domínio. T, B02 e C01/C03 cobrem métodos, bloqueios e avanço. | Conferir redução, pausa obrigatória, guia de cadência, troca de estação e última volta. |
| Substituição, ordem e extras | Mesmas guardas e IDs. F/X/D02/N cobrem dados limpos, referência por exercício efetivo, ordem, remoção e desfazer. | Foco ao trocar, confirmação com nota, setas, arrasto, cancelamento, posição após retomar. |
| Pulados, observações e orientações | C01/C03/C05 e casos CA-22 a CA-36 cobrem histórico de pulados, nota por ocorrência e orientação preservada. | Conferir lista filtrada de pendências, volta da nota e retorno ao original. |
| Finalização completa, parcial e revisão | Atalho chama confirmação anterior e mesmo comando. F/C03/C05/A02 e casos CA-37 a CA-42 cobrem contagem de domínio, conflito, rascunho, seleção e atomicidade. | Contagens no alerta, cancelamento, resumo, seleção após voltar e compreensão da prévia. |
| Histórico, gráficos e recordes | D01/D10, C02/C04 e F cobrem paginação, filtros no domínio, calendário, cronologia, zero e marca. A lista montada sob o detalhe é mudança de UI. | Posição e foco ao voltar, gráficos com leitor, recorde e tempo com histórico longo. |

## Acessibilidade transversal

| Aspecto | Verificação estática | Pendente em aparelho |
|---|---|---|
| Foco e ordem | Cabeçalhos semânticos, modais com alvos selecionados, isolamento da lista encoberta e retorno tentado após fechar. “Último registro” e “Usar” agora precedem os campos. | Ordem por gestos e exploração por toque, foco inicial, escape do modal, retorno ao item removido, depois de alerta e após períodos de espera. |
| Nome, papel e estado | CTA inclui exercício/série, campos nomeiam unidade, checkbox nomeia mudança e indica checked/disabled, timer expõe expanded e duração. | Pronúncia pt-BR de zero, decimal, unidades, número de volta e estados. Conferir o anúncio da validação e se é ouvido com dicas desativadas. |
| Contraste | Proporções sRGB aproximadas para cores opacas. Borda `#71717A` em `#232329` dá 3,23:1 e em `#09090B` cerca de 4,12:1. Erro `#FF667A` sobre elevado cerca de 5,53:1. Texto escuro no azul normal 5,41:1. Borda sobre fundo pressionado chega a 2,71:1 quando adjacente, e o anel azul claro sobre preenchimento azul teria 1,45:1 se adjacente. | Conferir adjacência do outline afastado, erro e foco juntos, contraste em luz intensa e cores durante transição. Não há medição de pixels nativos nesta rodada. |
| Alvos e escalonamento | Botões compactos e detalhe de ordenação têm mínimos do produto. CTA e ajustes frequentes de treino usam 56. Texto admite escala, com exceções de linhas truncadas e geometria calculada. | Medir alvos efetivos e separação, inclusive com 200% ou máximo do aparelho, 320–359 unidades lógicas se disponível, teclado, recortes e navegação por gestos. |
| Anúncios e alternativas | Região do timer declarada sem anúncio por tick, eventos explícitos, desfazer temporário adaptado e setas como alternativa à alça. | Ouvir fim natural, pular e vencimento durante suspensão. Medir tempo para descobrir Desfazer e testar setas, também com Controle Assistivo/Switch Access quando disponível. |

## Decisões pendentes do proprietário

1. **Seleção vazia e prévia.** A seleção explícita aumenta o custo em revisões grandes e reduz aplicação acidental. Validar o custo observado com mudanças reais. Alterar o contrato de comparação antes/depois exige decisão explícita e atualização da seção 4.8.
2. **Finalização parcial.** Validar a saída junto ao progresso, o nome “Finalizar treino” compartilhado com a completa e a prioridade visual em telas estreitas. Definir se deve ser descobrível sem rolar depois de editar uma série.
3. **Meta e último registro.** Validar a ordem “Meta da série”, “Último registro” e “Valores a registrar”. Observar se a pessoa entende a origem do preenchimento e o efeito de “Usar”, inclusive após troca e com carga vazia ou zero.
4. **Contexto durante o descanso.** Validar a prioridade entre nome distinguível, número/etapa, prévia “A seguir”, tempo e feedback. O botão opera a série selecionada, enquanto a prévia descreve a fila. Conferir compreensão quando esses destinos diferirem.
5. **Continuidade de navegação.** Validar se a volta deve restaurar o item em foco, além da posição visual, em Histórico e na troca de fichas. Confirmar que X voltando à escolha em uma prévia corresponde à expectativa de fechamento da pessoa.

## Resultados dos testes e cobertura

| Comando executado | Resultado |
|---|---|
| `npm run typecheck` | Aprovado, `tsc --noEmit` saiu com código 0. |
| `node --test tests/skip.cjs tests/regression.cjs` | 105 aprovados, zero falhas e zero ignorados antes e depois das asserções adicionais, que estendem casos existentes. |
| `npx expo export --platform all --output-dir .expo-export` | Aprovado. Gerou bundles Hermes Android e iOS e oito ativos, incluindo marca e fontes. Metro emitiu avisos sobre NO_COLOR/FORCE_COLOR. |

Os testes acrescentados verificam que aplicar seleção vazia deixa ficha e histórico intactos e permite a aplicação seguinte, e que o timer substituído em teste oferece ações enquanto corre ou está pausado e as retira no vencimento. A primeira asserção testa o contrato de persistência que protege a nova seleção vazia. A segunda verifica a árvore de elementos e suas props com substitutos, inclusive as condições já cobertas de texto visual e falado.

**Lacunas.** A infraestrutura atual pode testar domínio, relógio e elementos isolados com substitutos. Ela não demonstra permanência do destino no rodapé (E01), gerenciamento do foco (E02), descoberta (E03), ergonomia e cancelamento do novo atalho (E04), navegação entre resumo/detalhe com seleção e edição (E05), compreensão das referências (E06), borda, hitbox e quebra efetivas (E07/E08), offset real e retorno do foco (E09), fala nativa ou leitura ambiental do timer (E10/E11). Conferência de rótulos produzidos por código e exportação não substituem essa execução.

## Checklist em aparelho físico

Usar build instalado e base descartável. Anotar aparelho, SO, build, largura, escala de texto, leitor, conectividade, mão dominante e navegação do sistema. Repetir em Android e iOS, com fonte padrão e 200% ou maior ajuste disponível. Para toques, contar ativações, rolagens e teclas separadamente. Com leitor, contar o percurso até o controle e a ativação separadamente. Registrar o item focado e a frase ouvida. Marcar **A** (aprovado), **R** (reprovado) ou **P** (pendente) em cada coluna, com observação em caso de R.

| Tela e ensaio | Pré-condições | Passos | Esperado | Android | iOS |
|---|---|---|---|---|---|
| Minhas fichas · primeira abertura (E03) | Instalação limpa, modo avião antes de abrir. | Abrir, criar ficha sem objetivo, voltar e criar objetivo vazio. Renomear objetivo, vincular uma ficha e cadastrar outra de mesmo nome em outro objetivo. | Ações descobertas sem orientação. Fichas distinguíveis pelo objetivo. Dados persistem ao reabrir offline. | ___ | ___ |
| Minhas fichas · troca (E09) | Vários objetivos e fichas, lista rolável, duas fichas homônimas. | Rolar até um item; abrir prévia. Voltar pelo botão, X e Voltar do Android, quando aplicável. Com leitor, observar foco. Abrir outra prévia e iniciar. | Mesma posição e item alcançável. O detalhe corresponde ao objetivo selecionado. Iniciar fecha o painel e abre o treino correto. | ___ | ___ |
| Editor e biblioteca (E02/E03) | Ficha nova, teclado aberto, modo avião. | Buscar nome inexistente, cadastrar com grupo, selecionar junto a um exercício existente, editar metas e orientação. Reabrir o app durante rascunho e salvar. | Nome reaproveitado, inclusão correta, foco coerente a cada troca, formulário legível e recuperação do rascunho. | ___ | ___ |
| Série tradicional (E01/E06) | Ficha com referência anterior, carga vazia em uma série e zero em outra, tela pequena. | Iniciar/retomar, editar com vírgula e ponto em rodadas separadas, abrir/fechar teclado, usar referência. Registrar uma vez com cada mão em rodadas distintas. Conferir sessão e histórico. | Campos e CTA utilizáveis com teclado, uma gravação por ativação, carga vazia distinta de zero, meta e referência identificáveis. | ___ | ___ |
| Descanso normal (E01/E10/E11) | Exercícios longos com prefixo semelhante, fonte ampliada, tela pequena, vibração desligada. | Registrar com avanço, rolar o corpo, ajustar ±15, pausar/retomar, deixar acabar. Repetir pulando. Medir legibilidade em luz clara e escura, repetir com teclado. | Exercício e série distinguíveis junto ao CTA. Alvos íntegros. Zero ao vencer. Um anúncio por evento e silêncio a cada tick. | ___ | ___ |
| Descanso e retomada offline (E01/E10/E11) | Build instalado, modo avião, sessão ativa. | Fechar durante contagem, reabrir antes do fim. Repetir após o fim e com timer pausado. Abrir e fechar histórico contextual. | O prazo real continua, a pausa conserva o tempo, sessão e seleção executável são recuperadas, sem gravação duplicada ou fala repetitiva. | ___ | ___ |
| Métodos e circuito (E01/E02/E06/E08/E10) | Drop set, rest-pause de vários blocos, super slow e circuito de duas estações e duas voltas. | Concluir base e reduções, encerrar uma série especial parcialmente, esperar e pular pausas curtas em rodadas distintas, seguir guia de cadência e atravessar uma volta. | Valores e estágio reconhecíveis. Bloqueio durante pausa curta, foco útil quando volta o registro, avanço de volta/estação correto, método preservado no histórico. | ___ | ___ |
| Menus, nota e troca (E02/E06) | TalkBack ou VoiceOver, orientação e nota na ocorrência, substituto com histórico. | Abrir opções e nota, cancelar, salvar, tentar trocar e cancelar a confirmação; repetir e confirmar. Consultar histórico do substituto, voltar, trocar de volta. | Foco contido e retorno lógico, texto protegido até confirmação, dados só da ocorrência efetiva, referência correta e orientação recuperada no original. | ___ | ___ |
| Lista e ordenação (E02/E08/E10) | Circuito, extra removível, séries pendentes, fonte ampliada. | Abrir detalhes do circuito, mover por setas e por arrasto em rodadas distintas, cancelar e salvar, remover extra e série separadamente, acionar Desfazer. | Detalhe abre sem mover. Bloco mantém estações, seleção por ID e cronômetro preservados. Foco encontra sucessor quando a origem desaparece. Desfazer recupera a série a tempo. | ___ | ___ |
| Pular e finalizar (E04) | Sessões separadas sem execução, com execução parcial e com tudo concluído. | Pular exercício, tentar finalizar e revisar pulados. Retomar um, cancelar alerta de parcial, confirmar em outra rodada. Finalizar completa. Em sessão vazia testar desistência e descarte. | Contagem inclui pulados, cancelamento mantém contexto, histórico distingue parcial/completo e sessão só com pulados não avança a sequência. Treino completo finaliza em uma ativação. | ___ | ___ |
| Resumo e ficha (E05/E07) | Sessão com troca, avulsa, extra e ordem alterada. | Conferir seleção inicial. Marcar uma, editar meta inválida e corrigir, abrir detalhe e voltar. Aplicar só a escolhida. Repetir mantendo original e com rascunho ou conflito, quando disponível. | Aplicar só com seleção válida. Borda e erro identificáveis. Seleção e metas sobrevivem à volta. Prévia permite identificar estado original e resultante. Conflito preserva ficha, rascunho e histórico. | ___ | ___ |
| Histórico e Evolução (E09/E10) | Histórico com mais de uma página, vários meses e dias com pulados. | Filtrar, rolar, abrir detalhe, voltar visualmente e pelo sistema, repetir pelo calendário. Abrir gráfico e percorrer pontos e lista textual. | Mesma posição, dia, mês e filtros. Foco regressa ao contexto. Notas, pulados, registros, métricas e recordes conferem com a sessão. | ___ | ___ |

Para E02/E10, repetir abertura, saída e avanço com TalkBack e VoiceOver ligados durante todo o fluxo. Testar Voltar primeiro com teclado, depois com modal e finalmente no nível da tela. Usar o gesto de escape no iOS quando disponível. Para descoberta em E03/E04, apresentar a tarefa antes de indicar o local da ação e registrar pedidos de ajuda.

## Riscos residuais e parecer final

O modo avião em build instalado, o processo de encerramento/retomada, a ativação por leitores, a adaptação a telas compactas e a descoberta sem orientação permanecem sem evidência nativa. RD01 continua pertinente com histórico volumoso. Manter a lista atrás do detalhe merece medição em aparelho de memória limitada. Os testes de recuperação A02/A03 e C01–C06 protegem regras, mas as novas transições podem alterar o acesso a essas regras pela tela.

**Reprovado.** A adequação da comparação da ficha ao contrato está pendente e a coordenação de foco ainda tem lacunas no fluxo de registro. Para encerrar o aceite, resolver ou deliberar sobre RE01, verificar RE02–RE04 em aparelho e registrar as decisões de produto e os resultados Android/iOS do checklist. Os resultados automatizados sustentam o domínio local e a exportação nas condições verificadas.

## Acompanhamento RE02 · P1

**Situação.** Correção implementada. Aceite com TalkBack e VoiceOver pendente em aparelho físico.

**Causa confirmada por inspeção.** A versão anterior desta árvore já incrementava a revisão de foco após um registro aceito. O mesmo efeito tratava avanço, pausa curta e retorno de painel com uma espera fixa de 350 ms. A espera não acompanhava a montagem do destino, o fechamento nativo nem o tempo disponível para agir. O botão de registro podia ser reutilizado para outra série enquanto o anúncio repetia o contexto que o novo botão já informava. Cadastro e histórico no seletor substituíam a página dentro do mesmo modal, sem novo `onShow`.

| Transição | Gerenciamento adotado |
|---|---|
| Início e retomada de treino | Solicita foco após montar o treino. O destino é a ação disponível, o contexto de pausa curta ou o título da lista quando há pulados a revisar. No iOS, iniciar de uma prévia aguarda o fechamento nativo. |
| Registro, avanço de série e exercício | A gravação aceita solicita foco na próxima ação montada. A identidade do botão de registro acompanha a série e a etapa. A fala do registro descreve o que foi salvo e o botão informa o destino seguinte. |
| Descanso normal | Ao iniciar com um registro, o foco acompanha a próxima ação. Ajustes que preservam os controles e vencimento natural usam a interação nativa. Pular ou encerrar pelo ajuste, quando o controle desaparece, solicita foco na ação disponível. |
| Pausa curta | O início expõe o texto de pausa e o próximo bloco. Quando o botão volta, o foco acompanha a ação disponível se o treino estiver exposto e sem edição. Se outro painel estiver aberto, o retorno desse painel resolve o destino. |
| Drop set, rest-pause, super slow e circuitos | O mesmo caminho de registro cobre mudanças de etapa, exercício, estação e volta, inclusive encerramento de série parcial. Expandir a cadência ou ajustar valores conserva o comportamento nativo. |
| Painéis e seletor | A entrada usa `onShow`. No seletor, cadastro, classificação, histórico e retorno à biblioteca focam o título da página montada. Busca, filtros e seleção múltipla usam a navegação nativa. Ao fechar um painel do treino, o destino é o acionador ou uma ação da tela atual. No iOS, o modal fica montado até `onDismiss`. No Android, a solicitação usa o quadro seguinte ao commit da remoção do modal. |
| Revisão de pulados e finalização | A lista recebe foco no título e a retomada volta à ação da série. O resumo recebe foco no título montado. O cancelamento de alertas e a volta após descarte continuam sob controle nativo. |
| Falhas e recuperação | Alertas nativos recebem a atenção durante falha e recuperação. As transições de sucesso aguardam a aceitação da operação. O seletor e o menu de exercício permanecem disponíveis quando a operação que os fecharia falha. Falhas de validação mantêm o foco de teclado no campo indicado. |

A solicitação assistiva reutiliza `AccessibilityInfo.sendAccessibilityEvent` do React Native 0.88.2. Ela é cancelada se a transição for substituída ou o componente desmontar. A tela protege campos em edição e não usa os ticks do cronômetro como gatilho. A fila de operações e as transações continuam responsáveis pela confirmação da gravação.

**Arquivos alterados**

- [App.tsx](../../App.tsx) coordena os destinos do treino, do seletor, das prévias e do resumo.
- [src/ui.tsx](../../src/ui.tsx) agenda pedidos canceláveis e permite aguardar o fechamento nativo dos painéis envolvidos.
- [tests/regression.cjs](../../tests/regression.cjs) cobre o agendamento e a seleção de destino com substitutos para os eventos nativos.
- [05_01_VALIDACAO_USABILIDADE.md](05_01_VALIDACAO_USABILIDADE.md) registra resultados e o roteiro em aparelho.

**Verificação automatizada.** A suíte verifica entrada no treino, registros consecutivos, pausa curta, troca rápida do destino, ausência de leitor, teclado, painel em fechamento, desmontagem e recuperação sem avanço indevido. Os casos existentes de relógio, persistência e A02 exercitam vencimento normal, falha antes e depois do commit, gravação única e retomada da sessão.

| Comando | Resultado |
|---|---|
| `npm run typecheck` | Aprovado. |
| `node --test tests/skip.cjs tests/regression.cjs` | 107 testes aprovados, zero falhas e zero ignorados. |
| `npx expo export --platform all --output-dir .expo-export` | Aprovado. Exportou bundles Hermes para Android e iOS e oito ativos. Metro emitiu avisos sobre `NO_COLOR` e `FORCE_COLOR`. |

### Roteiro RE02 para TalkBack e VoiceOver

Usar um build instalado com base descartável. Preparar duas fichas, uma tradicional com três séries preenchidas no primeiro exercício e dois exercícios seguintes, e outra com drop set, rest-pause, super slow e circuito de duas estações e duas voltas. Incluir descanso normal e um exercício elegível para pular. Fazer uma rodada em modo avião. Registrar SO, versão do leitor, modalidade de navegação, alvo antes/depois e frase ouvida. Contar gestos de navegação separadamente das ativações.

No **TalkBack**, deslizar para a direita/esquerda para navegar, ativar com duplo toque e repetir o fechamento com **Voltar** do Android. Com teclado aberto, conferir a ordem teclado → painel → tela. No **VoiceOver**, usar os mesmos gestos de navegação e ativação, repetir com os botões de fechar e testar o gesto de escape de dois dedos onde estiver disponível. Em ambos, repetir um registro com leitor desligado e verificar uma única gravação por toque.

| Ensaio | Passos e evidência esperada | TalkBack | VoiceOver |
|---|---|---|---|
| Entrada e retomada | Iniciar pelo atalho e pela prévia. Sair e retomar, inclusive fechando o app em modo avião durante descanso correndo, pausado e já vencido. Conferir foco no próximo destino executável ou na lista de revisão. | Pendente | Pendente |
| Séries consecutivas e rápidas | Registrar as três séries e atravessar a troca de exercício. Ativar rapidamente, voltar durante uma transição e reabrir. O foco corresponde à última tela e série confirmadas. Conferir gravações e contexto no histórico. | Pendente | Pendente |
| Teclado | Editar carga e repetições, corrigir valores inválidos e registrar com teclado aberto. Abrir e fechar busca e formulário. Conferir que digitar mantém o campo ativo e que o foco só avança depois do registro aceito. | Pendente | Pendente |
| Descanso normal | Deixar vencer enquanto explora o treino e enquanto usa os controles. Repetir com pausa/retomada, pular e reduzir até encerrar. O leitor fica silencioso a cada tick. Ao remover o controle pela ação explícita, o foco volta ao treino. Observar o que ocorre quando o controle focado desaparece no vencimento natural. | Pendente | Pendente |
| Pausa curta e métodos | Registrar etapas de drop set e rest-pause. Deixar uma pausa vencer, pular outra e testar uma terceira sob um painel. Conferir contexto durante a pausa e foco no bloco certo quando disponível. Encerrar uma série parcialmente. Consultar a cadência e atravessar estação e volta de circuito. | Pendente | Pendente |
| Painéis e seletor | Abrir, fechar e reabrir rapidamente opções, nota, histórico, ordenação e extras. Trocar do menu para outro painel, abrir consulta e cadastro no seletor, salvar ou cancelar e voltar à busca. Conferir contenção e retorno ao acionador ou sucessor, inclusive depois de remover um extra. | Pendente | Pendente |
| Pulados e finalização | Pular um exercício, registrar até a lista de revisão, retomar um pulado, abrir e cancelar a confirmação parcial. Repetir finalização parcial e completa. Conferir foco na lista, na ação de retomada e no título do resumo. | Pendente | Pendente |
| Erro e recuperação | Em build de teste com falhas controladas, simular rollback e confirmação perdida. Fechar o alerta e usar a recuperação oferecida. Conferir que o alerta toma o foco, que a tentativa recusada preserva valores e que a recuperação confirmada avança apenas uma vez. Repetir ao escolher um substituto. | Pendente | Pendente |

**Limitações.** Os testes usam substitutos para as referências, o leitor e o quadro de interface. Permanecem pendentes a entrega real do foco, a ordem entre anúncio e leitura do destino, o retorno de alertas, o fim natural do descanso com um controle focado e o comportamento dos modais durante a animação. O host não disponibilizou ADB nem ferramentas de simulação iOS para esta rodada. O parecer integrado acima registra a validação anterior. O RE02 ainda depende da execução deste roteiro para aceite.

## Acompanhamento RE01 · P2

**Situação.** A versão analisada já havia restaurado a comparação Antes e Depois da seção 4.8. Restavam uma associação ambígua no controle de adição de série durante uma troca e uma diferença entre a numeração dos blocos e a posição real dos exercícios quando há circuitos. O diagnóstico integrado acima registra a versão anterior.

| Requisito | Situação encontrada | Evidência e resultado |
|---|---|---|
| Estado original | Atendido | Antes usava os blocos da referência capturada na abertura do treino. |
| Estado resultante | Atendido | Depois usava `previewPlan` para compor a ficha com a seleção, inclusive em mudanças combinadas. Na seleção vazia, informava que a ficha continuava igual. |
| Posição original por ocorrência | Parcialmente atendido | Blocos individuais e início de circuito já tinham posição original. Cada estação agora mostra sua posição original. |
| Nova posição após reordenação | Parcialmente atendido | A numeração anterior era por bloco. Depois agora mostra a posição de cada exercício e estação na ordem resultante, contando todas as estações do circuito. |
| Exercícios substituídos | Atendido | O controle informa a troca e o Depois mostra o substituto na ocorrência correspondente, com carga herdada e orientação limpas. |
| Exercícios adicionados | Atendido | A inclusão tem número de extra estável. O Depois mostra o exercício incluído com séries, metas, descanso e posição resultante. |
| Séries adicionadas e removidas | Parcialmente atendido | A composição já aplicava ambas pelo ID da série. A adição ainda citava o exercício original quando a troca estava selecionada. O rótulo visual e acessível agora identifica a ocorrência pela posição original, e o Depois mostra a série sob o exercício resultante. |
| Carga e repetições | Atendido | As metas permanecem editáveis e acompanham a seleção. A prévia distingue carga vazia de zero e usa metas planejadas ou revisadas, sem derivação dos registros executados. |
| Orientações permanentes | Atendido | A prévia mostra as orientações das ocorrências mantidas, inclusive por estação, e a remoção da orientação na troca. |
| Métodos e circuitos | Atendido | Circuitos aparecem inteiros com estações, voltas e descanso. A comparação já exibia drop set, rest-pause e as quatro fases do super slow. |
| Seleção vazia, atualização e retorno dos detalhes | Atendido por inspeção | A aplicação começa desabilitada. A seleção e as metas ficam no estado do aplicativo e alimentam a prévia ao retornar dos detalhes. A navegação nativa permanece pendente de ensaio. |
| Equivalência e integridade | Atendido | A tela e a transação usam `previewPlan`. A aplicação relê a sessão finalizada, a referência, a ficha atual e o estado de rascunho. O teste compara ordem, metas, orientação e descanso com a ficha reaberta e confere a independência do histórico. |

A correção reaproveita as linhas da comparação, seus títulos e o checkbox rotulado. Os números foram incorporados às linhas existentes. O estado da revisão, a transação, a recuperação de falhas e o fluxo de foco do RE02 seguem pelos mesmos pontos de entrada.

### Testes e resultados

| Comando | Resultado |
|---|---|
| `npm run typecheck` | Aprovado. |
| `node --test tests/skip.cjs tests/regression.cjs` | 108 aprovados, zero falhas e zero ignorados. |
| `npx expo export --platform all --output-dir .expo-export` | Aprovado para Android e iOS, com oito ativos e avisos de ambiente sobre `NO_COLOR` e `FORCE_COLOR`. |

### Critérios de aceite do RE01

| Critério | Evidência automatizada | Ensaio pendente em aparelho |
|---|---|---|
| CA-37 · Diferenças | Casos sem mudança líquida e revisão indisponível na suíte. | Executar, pular, anotar, trocar e voltar ao original, remover e desfazer. Conferir que a revisão só aparece com diferença estrutural líquida. |
| CA-38 · Seleção | Nova regressão cobre seleção vazia, parcial e total, exercícios repetidos, remoção, troca, adição, metas editadas e desmarcação. A suíte cobre zero séries e metas inválidas. | Combinar troca, adição e ordem, editar meta, visitar detalhes e voltar. Desmarcar a troca e conferir o nome, as metas e a orientação resultantes. |
| CA-39 · Blocos | Nova regressão confere posições de estações e extras, ordem persistida e desmarcação de extra. A suíte cobre métodos, IDs novos e circuitos inteiros. | Mover um circuito e desmarcar um extra. Conferir a ordem, as posições e a leitura do circuito como bloco. |
| CA-40 · Independência | Seleção vazia não grava. Confirmação preserva histórico, metas mantidas e separação entre realizado e planejado. A suíte cobre métricas e sequência. | Finalizar parcialmente, sair, manter a original e confirmar em outro treino. Reabrir a ficha e o histórico. |
| CA-41 · Conflito | Casos existentes cobrem edição concorrente, rascunho da própria ficha, arquivamento, exclusão e referência ausente ou incompatível. | Verificar a mensagem no resumo após criar conflito e conferir a ficha, o rascunho e o histórico. |
| CA-42 · Atomicidade | Casos existentes cobrem rollback, tentativa posterior, aplicação única e confirmação perdida. | Em build instalado e modo avião, retomar o treino, testar falha controlada e acionamento repetido, conferir a confirmação e reabrir o app. |

No Android e iOS, testar com fonte ampliada, tela compacta, TalkBack e VoiceOver. Ler os títulos Antes e Depois, identificar duas ocorrências do mesmo exercício pelas posições e conferir a série editada sob o substituto. Avaliar a ordem de leitura, a quebra dos nomes e o esforço de rolagem. A renderização simulada no teste verifica texto e propriedades de acessibilidade declaradas.
