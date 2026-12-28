# Anilhô — Auditoria 03 · Regras de negócio e consistência das funcionalidades

28/12/2026 · Windows, PowerShell · HEAD `7650be32fdad7c686eecec427465e5e509949447` · Git inicial limpo (`git status --short` sem saída).

## Parecer executivo

**Atualização posterior — C01 a C06 corrigidos com testes em Node.** O diagnóstico, as contagens e a matriz abaixo registram o estado original de 7650be3.

### Acompanhamento de C06 · Cronômetro vencido

O cronômetro exibe **00:00** junto de **Descanso concluído** ou **Pausa curta concluída**. A indicação acompanha o descanso salvo, inclusive após retomar a sessão. O painel deixa de ocultar a mensagem após dois segundos e a pausa curta vencida passa pelo mesmo componente.

O teste C06 em `tests/regression.cjs` executa o componente com substitutos dos módulos nativos. Confirma **01:00** para prazo futuro, **00:31** para descanso pausado, **00:00** para prazo já vencido e **00:00** para pausa curta no instante do vencimento.

- `node --test --test-name-pattern=C06 tests/regression.cjs` — aprovado.
- `npm run typecheck` — saída 0.
- `node --test tests/skip.cjs tests/regression.cjs` — 91/91 aprovados.

O aceite de CA-02 em Android e iOS permanece pendente. Em aparelho, conferir a retomada em modo avião, a leitura de 00:00 com TalkBack e VoiceOver e a troca para um novo intervalo.

### Acompanhamento de C05 · Descarte com exercícios pulados

`finishWorkout` agora exige que a sessão relida na transação esteja sem séries registradas e sem exercícios pulados antes de executar o descarte. Um pedido incompatível retorna `WorkoutRuleError` e preserva a sessão ativa.

Os dois casos com pulados falharam antes da correção porque o descarte era aceito. Depois da correção, a primeira tentativa e a repetição foram recusadas tanto com um exercício pulado quanto com todos pulados. A reabertura do SQLite confirmou a sessão intacta. A finalização parcial preservou as notas e as marcas no histórico, com zero séries registradas, sem avanço do último treino, da sequência ou das estatísticas. O caso de controle confirmou que uma sessão vazia sem pulados ainda pode ser descartada sem gerar histórico. Os bancos de teste passaram nas verificações de integridade e de chaves estrangeiras.

- `node --test --test-name-pattern=C05 tests/regression.cjs` — 3/3 aprovados.
- `npm run typecheck` — saída 0.
- `node --test tests/skip.cjs tests/regression.cjs` — 90/90 aprovados.

Os testes cobrem a transação e a reabertura no adaptador SQLite. O aceite em aparelho permanece pendente.

### Acompanhamento de C04 · Recorde sob recuo do relógio

Em `src/storage.ts`, o cálculo dos novos recordes percorre as sessões pelo ID crescente. O ID autoincrementado representa a ordem de execução porque o banco aceita uma única sessão ativa por vez. As datas gravadas continuam determinando a apresentação do histórico e os recortes de período. A primeira marca estabelece a referência. Uma carga maior ou mais repetições na mesma carga superam a marca. Empate exato conserva a marca anterior.

A regressão C04 em `tests/regression.cjs` registra 5 kg × 8, recua o relógio em um minuto e registra 6 kg × 8, 6 kg × 9 e um empate de 6 kg × 9 no mesmo instante. Antes da correção, o aviso da segunda sessão indicou recorde e o resumo devolveu zero. Após a correção, aviso, resumo e histórico reaberto concordaram com a sequência de zero, um, um e zero novos recordes. A Evolução contou os dois recordes no período mesmo com a marca de referência fora dele. O teste também conferiu as datas persistidas e a integridade do SQLite.

- `node --test --test-name-pattern=C04 tests/regression.cjs` — 1/1 aprovado após a correção.
- `npm run typecheck` — saída 0.
- `node --test tests/skip.cjs tests/regression.cjs` — 87/87 aprovados.

O aceite em aparelho permanece pendente. A consulta da última série tradicional, o cronômetro e os atalhos continuam usando seus critérios temporais próprios.

### Acompanhamento de C03 · Revisão quando só restam pulados

No cenário E4, concluir B depois de pular A deixava a fila sem alvo e a tela no exercício B. Em `src/workout.ts`, `sessionNavigation` consulta `nextSessionSet` e indica revisão quando não há alvo disponível e há ocorrências puladas. Em `App.tsx`, a retomada e os retornos de conclusão, interrupção e remoção de série usam a sessão relida para decidir se devem abrir Exercícios. A decisão ocorre nesses eventos, sem efeito contínuo que impeça consultar outra ocorrência. Não há finalização automática nem alteração de persistência.

| Regressão em tests/regression.cjs | Evidência no SQLite temporário e no domínio |
|---|---|
| Pular A e concluir B | Revisão indicada com uma pendência e descanso originado em B. Reabrir o arquivo preservou a sessão ativa. Finalização completa recusada. Retomar A preservou o descanso e concluir A liberou o fim sem revisão |
| Interromper drop set em B | A redução pendente manteve B como alvo. Encerrar a série parcial indicou revisão, preservou o descanso e permitiu finalizar parcialmente com um registro |
| Remover a última pendência disponível de B | A remoção indicou revisão. Desfazer recuperou o ID da série como próximo alvo e manteve o mesmo descanso |

- `node --test --test-name-pattern=C03 tests/regression.cjs` — 3/3 aprovados.
- `npm run typecheck` — saída 0.
- `node --test tests/skip.cjs tests/regression.cjs` — 86/86 aprovados, sem omissões.

**CA-23 permanece parcialmente conforme.** Os testes exercitam a decisão de navegação. A chamada de abertura da lista foi conferida no código. Falta verificar em Android e iOS, em modo avião, a abertura automática nos três caminhos, os pulados no topo, o anúncio, a consulta manual sem redirecionamento contínuo, Desfazer e o aviso de finalização com as quantidades corretas.

### Acompanhamento de C02 · Frequência do calendário

Em `src/progress.ts`, `calendarFrequency` conta uma sessão por execução com `registered > 0`, seguindo o critério de Evolução. Uma data com apenas pulados permanece no mapa com zero. Somente datas com contagem positiva somam dias de treino. Em `src/ProgressViews.tsx`, o calendário mantém essas datas selecionáveis e usa um traço com legenda e rótulo acessível “Registro sem execução”. Os pontos continuam reservados aos treinos realizados. Nenhuma alteração de persistência ou de filtros do histórico.

Antes de corrigir, a lógica original foi extraída sem mudança de comportamento. Os três testes C02 de `tests/regression.cjs` falharam nessa versão e passaram após a correção.

| Cenário | Resultado observado após a correção |
|---|---|
| Duas sessões sem execução na mesma data | Zero treinos e zero dias de treino. Data presente no mapa, duas entradas no histórico e nota preservada após reabrir o SQLite. Evolução sem treinos |
| Dia misto com sessão sem execução, drop interrompido após a base e tradicional sem carga | Dois treinos em um dia, em acordo com Evolução. Antes eram três. Filtro da ficha 1 contabilizou apenas uma execução |
| Virada de dezembro para janeiro | Início incluído, fim exclusivo. Data só com pulados tem valor zero, dia vazio não tem chave e uma sessão com três séries vale um treino |

- `node --test --test-name-pattern=C02 tests/regression.cjs` — 3/3 aprovados.
- `npm run typecheck` — saída 0.
- `node --test tests/skip.cjs tests/regression.cjs` — 83/83 aprovados, sem omissões.

**Aceite em aparelho pendente.** Em Android e iOS, comparar Calendário e Evolução com os mesmos filtros. Tocar na data com traço, conferir notas e pulados, testar o rótulo com leitor de tela e repetir em dia misto. CA-23 permanece parcialmente conforme.

### Acompanhamento de C01 · Observação anterior

Em `src/storage.ts`, a consulta de observação em `readPrevious` agora considera a conclusão da última etapa por ordem de execução (maior `step` de `session_drop`). Em séries sem etapas usa `session_set.completedAt`. Permanecem a prioridade da sessão finalizada mais recente, o filtro de série completa e o desempate pelo maior ID da série. A consulta de carga e repetições tradicionais continua independente. Nenhuma migração ou regravação do histórico foi necessária.

Os cinco casos C01 em `tests/regression.cjs` usam duas ocorrências do mesmo exercício. Iniciam o método em A, pulam A, concluem B com 5 kg × 4, retomam A e finalizam o treino. Depois reabrem o arquivo SQLite temporário e consultam a referência em uma nova sessão.

| Cenário | Antes | Após a correção | Resultado esperado |
|---|---|---|---|
| E1, drop set concluído após B | B | A | Nota da última redução concluída em A |
| Rest-pause com dois adicionais, último após B | B | A | Nota de A após o último bloco |
| A termina por último sem texto | B | NULL | Ocultar a referência sem buscar texto antigo |
| A e B terminam no mesmo milissegundo | B | B | Maior ID de série |
| A interrompida antes da redução | B | B | Somente B tem série completa |

Em todos os casos corrigidos, a referência tradicional permaneceu em 5.000 g × 4. Os bancos reabertos passaram em `integrity_check` e `foreign_key_check` na versão 21.

- `node --test --test-name-pattern=C01 tests/regression.cjs` — antes, 3 falhas e 2 aprovações. Depois, 5 aprovações.
- `npm run typecheck` — saída 0.
- `node --test tests/skip.cjs tests/regression.cjs` — 80 aprovados, nenhuma falha ou omissão.

**CA-31 após a correção — parcialmente conforme.** A regressão intercalada foi resolvida no adaptador SQLite. Falta repetir em Android e iOS em modo avião, fechar e reabrir, expandir Observação anterior e conferir que Usar aplica 5 kg × 4. Repetir sem texto em A e verificar a ausência do painel anterior.

A suíte passou, mas a integração de fluxos expôs cinco defeitos e um risco de perda de registro por chamada indevida. Há **0 P0, 1 P1, 4 P2 e 1 P3**. A prioridade é impedir que a observação de outra ocorrência seja apresentada como a mais recente. Também há divergências de frequência, navegação entre pulados, recordes com relógio regressivo e exibição do descanso vencido.

Recomendo avançar para a auditoria 04 como diagnóstico independente. Antes de aprovar a versão para uso, tratar C01, fechar a divergência de frequência e executar o aceite nativo. Não há evidência de atualização automática da ficha pelo fluxo normal do resumo. O risco de descarte C05 foi demonstrado na API interna, sem caminho normal identificado na tela.

**Pontos fortes.** A captura separa ficha e execução, a fila protege operações compostas e o banco impõe uma única ativa. O app distingue carga ausente de zero e separa esforço parcial, série completa e desempenho tradicional. A revisão recalcula o resultado na transação e não depende dos valores realizados. Os testes de falha cobrem inclusive confirmação perdida e reabertura de arquivos.

### Base e alcance

Fontes locais consideradas em conjunto — AGENTS.md, ANILHO_ESPECIFICACAO.md §§1–6, package.json, auditorias 01, 02 e 02_01, testes e implementação. A especificação se declara proposta. Para o protótipo usei as seções implementadas, AGENTS e os critérios explícitos. Descrições da interface e testes documentam comportamento onde falta decisão. Uma expectativa inferida só da implementação não foi tratada como requisito aprovado.

Avaliação integrada de B01 cbd9a5f, B02 5aedc7f, A02 ad2a55a, A03 201c17b e regressão 7650be3. Sem comparação de binários. Anilhô 0.1.0, Expo ~58.1.5, React Native 0.88.2, TypeScript ~6.0.3 e expo-sqlite ~58.0.20 conforme manifesto. Banco v21. Sem instalação, alteração de código, esquema de produção ou testes. Apenas o relatório foi criado.

Referências de linha do HEAD — A = App.tsx, S = src/storage.ts, W = src/workout.ts, P = src/planChanges.ts, R = src/PlanReview.tsx, V = src/ProgressViews.tsx, H = src/ExerciseHistoryChart.tsx, Tm = src/RestTimer.tsx. Linhas de testes sem caminho usam K = tests/skip.cjs e G = tests/regression.cjs.

## Verificações e evidências

Node 22.21.0, dependências existentes. `npm run typecheck` executou tsc --noEmit sem diagnóstico. `node --test tests/skip.cjs tests/regression.cjs` retornou 75 aprovados, zero falhas, cancelamentos, ignorados ou pendentes, 6,315 s. Inclui migrações interrompidas, isolamento de dados incompatíveis, recibos, rollback e reabertura. O adaptador tests/sqlite.cjs usa node:sqlite experimental. Não equivale à ponte Expo, ao AsyncStorage real ou ao ciclo nativo.

Ensaios adicionais via entrada padrão do Node, cada grupo em SQLite :memory: isolado, API de produção pelo mesmo adaptador, exercícios locais E1–E3, relógio sintético crescente de 1 ms por consulta salvo indicação. Fábricas equivalentes a G82–97 e extração de historyPoints como G100–111. Quatro execuções completas com integrity_check = ok. Duas tentativas preliminares interrompidas por identificadores ausentes no roteiro temporário (f e assert) foram descartadas e repetidas. Nenhum banco de usuário. Valores esperados abaixo calculados por aritmética direta.

| Ensaio | Construção e expectativa | Retorno observado |
|---|---|---|
| E1 · esforço e nota | E1 duas vezes. Drop A com 4 × 8, pular A, tradicional B com 5 × 4, retomar A e reduzir para 3 × 2. Esperados 32 + 20 + 6 = 58 kg, 14 repetições, última tradicional B e texto A | 58.000 g·rep, 14, tradicional 5 × 4, texto B incorreto. Ver C01 |
| E1 · gráfico e recordes | Depois da anterior, três sessões de E1 na ordem das séries 3, 2, 1. Em cada uma, vazio × 20, zero × 12 e respectivamente 5, 6, 6 kg × 4. Cada total tem 36 reps. Somente a subida de 5 para 6 supera a marca | Totais 20.000, 24.000, 24.000 g·rep. Aviso e novo recorde só no segundo desses três treinos. Incluindo a primeira sessão, pontos cronológicos de carga [5000,5000,6000,6000], reps [4,4,4,4], volume [20000,20000,24000,24000]. Recorde individual e última tradicional 6000 × 4, data do empate mais recente |
| E1 · conversão | Vazio, 0, 0.001, 32,500, −1, 1.0001 e fronteira de inteiro seguro | null, 0, 1, 32500 g, rejeição dos dois inválidos. 9007199254740.991 kg aceito no domínio, .992 rejeitado |
| E2 · sequência | Objetivo vazio Base, ativar sequência, criar A/B/C. Iniciar A e pedir B durante A. Finalizar A parcial, arquivar B, restaurar B, arquivar todas | Primeira A, mesma sessão 1 na segunda tentativa, sugestões B → C → B → nenhuma. Duplicar A arquivada gerou ID 4 ativo. Ocupar A e A (restaurada) e restaurar gerou A (restaurada 2) com ID 1. Descarte direto com pulado em C05 |
| E3 · frequência e tempo | Pular os dois sem executar e finalizar parcial. Em outra sessão pausar 60 s, avançar 100 s, reler com outro adaptador, estender 15 s e continuar. Recuar 1 h | Histórico [(done 0, registered 0)], zero relatórios estatísticos, last nulo. Pausa manteve 59.999 ms. Após recuo, 3.674.999 ms. Releitura da mesma conexão em memória |
| E3 · interrompida | Único drop, registrar 4 × 8, encerrar antes da redução e usar complete | done 0, registered 1, volume 32.000, lastPlanId 1. Execução existe mesmo sem série completa |
| E4 · relógio e fila | A 5 × 8 e B 6 × 8 com recuo entre sessões. Depois pular primeira ocorrência e concluir a segunda. Arquivar e restaurar A após finalizar | C04 e C03. Fila sem alvo, uma pendência e descanso de 60 s. SQL final confirmou objectivePosition 1 e 2 para A e B |

## Mapa das regras e comparação entre camadas

### Objetivos, fichas e arquivo

- A1185–1237, W23–26,123–125, S658–681,871–919. Objetivo vazio é independente. Renomear altera o mesmo ID. Trim, NFC e caixa pt-BR aproximam formas canônicas, preservam acentos e espaços internos. “ FORÇA ” coincide com “Força”, “Forca” é distinto. A biblioteca remove diacríticos e compacta espaços. Objetivo tem nameKey único. Fichas são identificadas por ID, inclusive homônimas em objetivos distintos ou sem vínculo. Cadastro e movimentação não impõem unicidade no mesmo destino (A05). Não encontrei exclusão de objetivo exposta.
- A298–316,434–450,1588–1729, S732–770,791–807,886–968. Abrir lê plan:ID ou new:destino, inclusive unassigned. Voltar tenta preservar o rascunho, descartar pede confirmação. Rascunho válido guarda campos intermediários e séries ocultas. O ID resolve o objetivo renomeado. Mover fora do editor ajusta também o destino no rascunho. Salvar revalida, troca blocos e remove o escopo informado na mesma transação. A03 protege material incompatível. Duplicar já salva a cópia antes de abrir a edição. Cancelar a edição não desfaz a duplicação.
- A899–926,1145–1171, S772–869,1027–1050. Arquivar exige confirmação e recusa a própria ativa. Exclusão definitiva confirmada remove ficha e rascunho, permite manter a sessão capturada e preserva histórico. nextPlanId considera sessões órfãs. Arquivadas reservam posição, setas trocam as das ativas. Restauração mantém ID e posição ou usa NULL nos dois campos de vínculo se o objetivo não existir, por LEFT JOIN. Esse último caminho foi inspecionado, sem exclusão de objetivo pela tela. Sufixos seguem a chave normalizada do destino. Duplicação copia estações, séries, métodos e orientação com novos IDs de ocorrência e mesmos IDs de catálogo.

### Sequência e atalhos

W76–90, S656–717, A124,319–342,934–993,1066–1093. Com sequência ligada usa a próxima ativa executável na ordem persistida do objetivo, módulo quantidade. Sem anterior começa na primeira, com uma repete, sem nenhuma não há sugestão naquele grupo. Mover ou reordenar muda o conjunto futuro. A consulta requer objetivo da sessão e vínculo atual coincidentes. Arquivar a última executada pode fazer uma anterior voltar a ser a âncora. Restaurar pode recolocar uma execução antiga no cálculo. Desligada usa a atividade mais recente disponível ou a primeira. Na Home há preferência pelo objetivo capturado da última sessão elegível, depois alternativa por atividade. “Repetir última ficha” aparece se diferente da sugerida e ainda disponível. O atalho global consulta ficha ativa mesmo se mudou de objetivo.

Apenas sessão finalizada com pelo menos uma base registrada entra em hasEffort. Parcial com esforço avança, abandono em aberto prioriza retomar, descarte e pulados sem execução não avançam. A média de duração da ficha restringe a completas com tempo positivo. Não há regra aprovada para todos os casos de rotação, em especial o de E3. A frase de A1090 omite a exceção sem esforço.

### Transições do treino

| Origem → destino | Permitido e efeito | Impedido ou condicionado | Evidência |
|---|---|---|---|
| Sem ativa → aberta | Captura cabeçalho, objetivo, ocorrências, metas, etapas, voltas, orientação e referência | Arquivada, ausente, sem séries ou cadência inválida | S25–45,458–513 |
| Aberta → retomar | Novo início devolve a mesma ativa. Voltar não encerra | Segundo ID ativo proibido. Cadência bloqueada conserva a ativa | S705–717,1052–1067, A247–295 |
| Pendente → editada → registrada | Edição válida guarda valores, conclusão em um toque confirma a etapa e decide descanso | Alvo antigo, pulado, etapa errada ou estação fora de vez não concluem. Repetição não duplica | S1189–1244, A2568–2638 |
| Método em curso → próxima etapa ou interrompida | Base já registrada, mais etapas. Encerrar preserva o feito e retira a pendência | Sem base ou já completa não interrompe. Super slow não tem etapa adicional | S1246–1257, W234–246 |
| Concluída ou interrompida → reaberta | Retira última confirmação ou stoppedAt. Cancela timer de origem ou da mesma volta | Desfazer com etapa ou horário divergente não aplica | S1259–1279 |
| Disponível ↔ pulada | Individual pendente, até parcial. Retomar remove marca | Circuito e ocorrência sem pendência não podem ser pulados | W289–298, S1130–1137 |
| Correndo ↔ pausado → vencido ou pulado | Prazo ↔ restante, ±15 s, pular remove. Vencido é calculado | Origem antiga ignorada. Curta só permite pular | S592–610,1331–1350 |
| Aberta → fora do app → retomada | Valores confirmados, fila e descanso relidos, duração inclui intervalo | Rascunho de campo não confirmado, guia em curso e desfazer não são persistidos | A286–295, S557–600,1366 |
| Aberta → finalizada | Sem pendentes e com registro pode fechar direto. Com pendentes exige parcial e informa quantas. Pulados somam aviso e revisão, inclusive sem registro | Vazia sem pulados não gera histórico. Interrompida sem pendência pode fechar com done menor que total | A319–366, S1353–1372 |
| Vazia → descartada | Confirmação sem execução e sem pulados na tela | Com registro a API recusa. Com pulado ver C05 | A345–360, S1357–1365 |
| Finalizada → consulta ou revisão | Fim ≥ início, descanso removido, resumo na transação. Revisão separada | Comandos de sessão ativa e segundo fim recusados. Revisão não reabre treino | S1014–1025,1060–1074,1353–1372 |

### Séries, substituições e extras

- W131–210,313–370, A2260–2309, S1189–1244. Carga decimal com parte inteira e até três casas, ponto ou vírgula, sem arredondar excesso. Conversão por partes e retorno com vírgula. Zero é carga preenchida. Repetições inteiras de 1 a 9.007.199.254.740.991 em validateSet, restritas a nove dígitos no campo ativo e nas metas usuais. Campo ativo limita kg a 16 caracteres. Reduções usam validateSet, com limite visual de nove dígitos para reps. Descanso normal de 0 a 999.999.999 s. Valor inicial 90. A tela permite um toque com campos válidos. A edição imediata mantém a ressalva de A04/B05 sobre retorno sem aplicação e identidade esperada.
- W300–323, S1159–1174,1281–1328, A1254–1446,2774–2790,2889–2898. canEditSets exige individual tradicional inteira, canReplaceExercise ainda exige só pendências. Reabrir todas devolve elegibilidade. Picker exclui atual, prioriza grupo, permite consultar histórico e cancelar. Cada troca preserva ID, posição, descanso e reps planejadas ou salvas da avulsa, limpa cargas, nota confirmada e rascunhos visuais. Origem só na primeira. Retorno ao original não recupera carga. O ID efetivo governa referência, gráfico e recorde.
- S1281–1328, A2396,2440–2445,2971–2988,3118–3139, src/ui.tsx useActionTimeout. Avulsa sem meta copia conclusão mais recente por horário, senão última meta restante, senão última avulsa salva. Proteções de 500 ms e expectedLastId. Remoção só de pendente com outra restante, deslocamentos ascendentes e inversos ao restaurar, conferindo biblioteca e sequência de IDs. Desfazer em memória 6 s, mínimo 15 s com leitor e possível extensão Android. Nova remoção substitui, conclusão, inclusão de série e troca encerram. Releitura atualiza progresso. Avulsas não têm teto explícito na sessão, a revisão limita a ficha a 100.
- A2311–2347,2745–2766,2899–2913, S1075–1099,1121–1147. Extra começa 1 × 10, vazio e 90 s. Último registro vem da última tradicional finalizada. Cada extra tem ID extra- independente, 1–100 séries, posição máxima + 1. Remoção confirmada exige só pendentes, em cascata, sem compactar. Trocar preserva o prefixo. Editar descanso mantém o prazo já aberto.
- A2354–2379,2654–2668,2728–2744,2832–2859, S572–591,1102–1137. Pular preserva etapas e prazo. A lista mostra pulados primeiro. A fila ignora pulados e privilegia pausa curta e etapa em curso. Reordenar usa cópia local e IDs, cancelar descarta, salvar preserva seleção e exige permutação integral com estações contíguas na ordem original. displayOrder explícito antecede nulo, desempate por position. Extras novos vão ao fim. O detalhe percorre a ordem relida. Ver C03.

### Métodos, circuitos e descanso

| Fluxo | Configuração, execução e recuperação | Resultado e limite da evidência |
|---|---|---|
| Drop set | Última série individual com reduções planejadas em ordem. Cada passo tem carga e reps. Só o próximo é aceito, sem pausa automática entre reduções. Pode encerrar parcial e retomar. S486–491,1198–1256 | Base e passos confirmados somam esforço. Histórico os agrupa, etapas faltantes impedem done e gráfico tradicional. G181–229 interrompe após uma redução. Não há exigência documentada de carga decrescente |
| Rest-pause | Pausa positiva de até 9 dígitos e 1–100 adicionais. S497–504,1201,1229–1238 copia carga e reps do anterior e guarda prazo. Durante pausa curta bloqueia conclusões inclusive de outra ocorrência. Pular exercício preserva a pausa, pular o intervalo libera. Último bloco inicia descanso normal se positivo mesmo no fim, conforme §3 | G203–225 reabre na pausa e testa 3 e 2 reps. Interrupção usa stoppedAt. Reabrir retira a última etapa ou desfaz interrupção. A509–514 exibe blocos. Estatísticas distinguem execução e conclusão |
| Super slow | W27–49,177–192, S542–584,634–645. Descida e subida de 1 a 999.999.999 s, pausas de 0 ao mesmo máximo. Quatro fases obrigatórias, incompatível com circuito e outros métodos. B02 rejeita JSON inválido, inclusive null textual. Só NULL representa ausência | src/CadenceGuide.tsx 10–56 usa performance.now e ciclos, para ao perder atividade. Reps manuais, sem contagem automática ou interrupção parcial de uma repetição. Retomada restaura prescrição e valores salvos. A520,3038. G e K B02 não medem ritmo físico |
| Circuito | W136–156,248–252, A1599–1609, S475–485,586–591,1194–1197,1224–1228. Mínimo duas estações, 1–100 voltas, uma meta por estação replicada. Descanso vazio herda 90, zero desliga. Ordem por bloco, volta e estação. Repetições do mesmo ID de biblioteca ficam separadas por posição | Sem descanso entre estações nem após última volta. Só volta completa com próxima pendente dispara. Não permite pular, trocar, editar quantidade ou quebrar bloco. Cada série completa conta no progresso e grupos, fora das marcas tradicionais. G T cobre três de quatro, pausa e reabertura. A508–520 identifica circuito e volta |

No individual, outra pendência, inclusive pulada, pode iniciar descanso. Nova conclusão substitui o anterior pela regra do novo alvo. Edições de nota, substituição, inclusão, remoção, ordem e pulo não escrevem rest. Finalizar limpa o timer. W374–376 e Tm10–52 recalculam por prazo absoluto, restante pausado é fixo. Suspensão, vibração, anúncio, teclado e retomada do processo dependem de aparelho. Ajuste manual de relógio afeta prazo e duração (E3/E4). A duração usa max(agora, início) menos início. Sem promessa de alerta em segundo plano.

### Observações, orientações e atualização opcional

A753–816,2891–2898,2928–2930, S947–956,1149–1174,1540–1575. Campos multilinha com limite de 500 unidades de string, trim nas pontas, preservação de quebras internas. Editor de nota desabilita branco e confirma exclusão explícita, que envia vazio para NULL. A transação compara sessão, ocorrência e libraryId. Troca exige correspondência com o texto autorizado. Histórico individual inclui também notas sem execução. Observação anterior recolhida vem da ocorrência completa mais recente de qualquer método, sem buscar texto mais antigo se vier vazia, com a exceção C01. Orientação vazia vira NULL, acompanha ficha, estação, cópia e sessão. Oculta durante troca, reaparece no retorno. Extras não herdam. src/planEditor.ts 31–60 copia configurações sem orientação.

1. S318–339,505–511. Referência v21 captura a ficha e IDs das séries por ocorrência. Gatilhos invalidam inclusive alteração revertida. Sessões antigas ficam sem referência.
2. S978–1008, src/persisted.ts 104 em diante, P8–50. Conferência de estrutura, ficha vinculada, sessão finalizada, IDs distintos, ordem das sobreviventes, metas e integralidade de métodos e estações. Carga capturada na sessão deixa de ser comparável após troca. A ficha viva é comparada com a referência. Arquivo, exclusão, alteração ou rascunho próprio impedem atualização. Incompatibilidade sinalizada na consulta do resumo.
3. P52–134. Troca líquida por biblioteca, inclusão por ocorrência, remoções e avulsas por ID. Voltar ao original e desfazer não geram mudança. Seleção pode manter original e aplicar apenas séries. Novas metas partem de prescrição, avulsa sem carga e última meta restante ou 10. Extras levam as próprias metas e descanso. Ordem filtra extras desmarcados e respeita circuito. Sem ordem escolhida, extras no fim. Impede vazio, mais de 100 séries ou entradas inválidas.
4. A397–403,459–472, R23–106. Seleção inicial inclui todas as diferenças. Edições ficam no pai ao consultar detalhe. Prévia mostra nomes e quantidades, metas novas nos campos. Apenas “Atualizar ficha” chama a escrita. Confirmação visual posterior. Sair ou manter original não aplica. A revisão só aparece no resumo.
5. S922–968,1014–1025. Na fila, repete comparação e validação, preserva IDs compatíveis, gera permanentes para novos, troca sem orientação nem cargas herdadas, consome referência junto com a escrita. Não grava cabeçalho nem modifica histórico. Sem evidência de incorporação de valores executados, notas ou pulos na ficha. Risco residual de interface após falha de projeção, pois recarregar pode levar à Home em vez de exibir a confirmação. G R e K394–439,848–910 verificam persistência, não a confirmação renderizada.

### Histórico, evolução e recuperação

S1375–1575, A490–524,624–717,1465–1584, H14–25,58–60, V34–50. Histórico geral ordena fim e ID decrescentes. Conta ocorrências distintas com base registrada, total de séries, registradas e completas. Volume soma gramas × reps de bases e etapas confirmadas com carga, fica nulo sem carga e pode ser zero. Reps somam também as sem carga. Grupos usam completas e o grupo atual da biblioteca. Períodos locais são semiabertos. Sessão sem execução permanece consultável, com exceção de frequência em C02.

Histórico individual de séries exclui circuito, cadência e etapas. Ordena séries por posição original e número dentro da sessão. A última tradicional usa instante de conclusão e ID, independentemente do número. Gráfico cronológico usa a série mais pesada, desempata por reps e aceita maior reps sem carga quando todas são vazias. Volume soma as tradicionais carregadas. A primeira marca vira referência, novo recorde requer superação estrita por carga e depois reps. O aviso compara também a sessão em curso. O resumo escolhe a melhor por exercício e sessão, a consulta individual data empate pela sessão mais recente. Aumento de carga compara com a execução anterior da mesma ficha, distinto de recorde global. E1 confirma essa separação numérica entre esforço, melhor série e volume tradicional.

A190–225, src/operations.ts 1–55, S356–408. Geração invalida leitura antiga e impede repetir escrita pelo botão de consulta. Recibo temporário permite verificar resultado duvidoso. Edição imediata e rascunho usam a fila diretamente. Falha após gravação e falha de projeção têm caminhos diferentes. Persistem riscos A04, B05 e de integração nativa A08. Não foram contabilizados novamente.

## Achados por prioridade

Cada item distingue reprodução de domínio, análise do caminho de tela e risco. Esforço pequeno indica mudança localizada, médio envolve conciliar camadas. Risco indica regressão durante a correção.

### C01 · P1 · Defeito confirmado · Observação anterior da ocorrência errada

**Regra e impacto.** §4.6 exige a ocorrência da última série completa, com desempate por ID. Uma instrução anotada para outra execução pode aparecer ou ocultar a nota correta. A última carga tradicional deve permanecer independente.

**Reprodução e evidência.** Repetir E1 com notas A e B no mesmo libraryId. A base do drop foi confirmada em 1000002, a tradicional B em 1000003 e a redução final de A em 1000004. Após finalizar, loadPrevious retornou 5000 g × 4 e nota B. S1216–1222 guarda horários separados. S1559–1565 exige todas as etapas mas ordena pelo horário da base. A2492–2493,2930 consome essa associação. A auditoria 02 já observou a diferença temporal. E1 demonstra a inversão real do texto com comandos válidos.

**Correção proposta.** Ordenar a nota pelo instante da etapa que completou a série, mantendo fim e ID da sessão e desempate por ID de série. Esforço médio, risco médio. Testar drop, rest-pause, ocorrência final sem nota, empate, reabertura, circuito e referência tradicional inalterada.

### C02 · P2 · Defeito confirmado no código · Calendário conta dia sem execução

**Regra e impacto.** §4.4 conserva histórico sem contar como treino nas estatísticas. O calendário acessível pelo Histórico e pela Evolução informa frequência maior que a do painel.

**Reprodução e evidência.** Em dia vazio pular tudo, finalizar e comparar Histórico → Calendário com Evolução. E3 produziu uma entrada com registered 0 e zero relatórios em S1498. A641–648,686 envia a entrada em matched. V82–86 incrementa incondicionalmente, V107–122 anuncia um treino e um dia. Resultado deduzido do código de renderização, sem montagem nativa. G F testa a exclusão estatística, não o contador do calendário. Consequência nova da duplicação de regras A09.

**Correção proposta.** Separar datas consultáveis e frequência com esforço, mantendo o detalhe dos pulados acessível. Esforço pequeno, risco médio. Testar dia só com pulados, misto, dois registros sem esforço, filtros e leitor de tela.

### C03 · P2 · Defeito confirmado no código · Revisão não abre ao concluir a última pendência disponível

**Regra e impacto.** §4.4 pede abrir Exercícios quando só restarem pulados. A pessoa pode ficar na última ocorrência concluída e precisar achar a revisão manualmente. O aviso de finalização continua protegendo o treino.

**Reprodução e evidência.** Com A e B de uma série, pular A e concluir B. E4 retornou nextSessionSet indefinido e uma pendência. A2628–2632 só seleciona se houver alvo, A3159–3164 exibe finalizar. Não chama onShowExercises como A2661–2666 ao pular ou A292 ao reabrir. Caminho semelhante após interrupção em A2700–2704 e remoção em A2977–2985. A06/A08 apontavam risco geral. Aqui há uma transição concreta ausente.

**Correção proposta.** Reavaliar a navegação após alterações que esgotam a fila disponível, sem forçar retorno contínuo à lista durante consulta manual. Esforço pequeno, risco médio. Validar conclusão, remoção, interrupção, desfazer, descanso e finalização com revisão.

### C04 · P2 · Defeito confirmado sob recuo do relógio · Recorde anunciado desaparece

**Regra e impacto.** O aviso de nova marca e o resumo devem concordar para a mesma execução, mantidos os registros. A regra temporal em caso de ajuste do relógio necessita decisão. Também podem divergir último registro e ordem real de execução.

**Reprodução e evidência.** E4 gravou em A 5 kg × 8 com relógio iniciado em 500000 ms. Recuou para 300000 ms, iniciou B e confirmou 6 kg × 8 do mesmo ID. S1205–1213 comparou toda a base e retornou personalRecord=true, consumido por A2623–2634. S1414–1435 ordenou B antes de A. B ficou sem recorde no resumo e ambas sem recordes no histórico. S1075–1079 ainda retornou 5 kg. O limite de S1366 protege só o início da própria sessão. A09 citava o relógio, sem esta contradição entre aviso e relatório.

**Correção proposta.** Definir uma ordem comum para marca, aviso e comparação, separando se necessário data civil e sequência de gravação. Esforço médio, risco alto pela retroatividade. Testar recuo entre sessões e dentro da mesma, empate de milissegundos, comparação por reps, períodos e registros legados.

### C05 · P2 · Risco potencial · Comando de descarte aceita pulados

**Regra e impacto.** §§4 e 4.4 reservam descarte à vazia sem pulados. Um chamador com modo obsoleto pode excluir a sessão e notas sem deixar o registro de pulados. A tela normal A345–359 oferece a finalização correta. Não foi demonstrada perda pela interface.

**Reprodução e evidência.** E2 iniciou nova sessão, marcou a ocorrência 0 como pulada sem registrar série e chamou finishWorkout(id, 'discard'). Retorno null, só o histórico anterior permaneceu. S1357–1363 apaga antes de consultar skipped. A exclusão em cascata alcança ocorrências e séries (S32–45). Nova combinação de estado e comando além da finalização normal de G F e do controle de concorrência A02.

**Correção proposta.** Revalidar ausência de pulados antes do DELETE e rejeitar modo incompatível. Esforço pequeno, risco baixo. Cobrir descarte com nota e pulado, todos pulados, vazio legítimo, retomada e comando repetido.

### C06 · P3 · Defeito confirmado no código · Descanso vencido sem zero visível

**Regra e impacto.** §4 e CA-02 pedem concluído e zero. Ao retomar, a pessoa pode perder a indicação de que o intervalo expirou.

**Reprodução e evidência.** Encerrar processo durante descanso normal e reabrir após o prazo. W374–376 calcula zero. Tm40–52 retorna apenas “Descanso concluído” e oculta após 2 s. O número de Tm61 só existe no ramo positivo. A2723 também omite a pausa curta vencida. A regressão M15/F cobriu dados, não a representação. O comportamento nativo continua pendente.

**Correção proposta.** Mostrar 00:00 junto do estado concluído e validar o tempo de exposição acessível. Esforço pequeno, risco baixo. Testar retorno antes e depois do prazo, pausado, leitor de tela e novo descanso.

## Matriz de aceite

Reutiliza testes e roteiro de 02_01, com reclassificação pela evidência desta rodada. F, T, I, N, R, X, S, V e M indicam casos de G113,181,231,275,301,329,369,395 e 40 respectivamente. Demais nomes abreviam casos de K. “Conforme” limita-se ao núcleo verificável executado. “Parcialmente conforme” indica evidência incompleta. “Não verificado” reserva o cenário essencialmente nativo sem execução equivalente. “Não conforme” indica divergência demonstrada. A coluna final é necessária em Android e iOS para todos os critérios, inclusive os conformes no Node. CA-43 também integra a especificação.

| ID | Regra esperada (§6) | Observação | Código | Teste | Resultado | Manual pendente |
|---|---|---|---|---|---|---|
| CA-01 | App abre com fontes, marca e catálogo disponíveis. Permite criar e registrar sem login ou conexão. Resumo e histórico mostram as mesmas séries, cargas e repetições após reabrir. | Banco e fluxo local exercitados no Node, instalação ausente | A91–99 S67–90 | F, T | Não verificado | Instalar e abrir offline, conferir catálogo, fontes e histórico |
| CA-02 | “Retomar treino” abre a mesma sessão, com a conclusão uma única vez, edição confirmada, ordem e próxima pendência corretas. Descanso correndo desconta o tempo fora do app, vencido mostra zero e pausado conserva o restante. | Prazo e pausa persistem, falta o zero visível C06 | S592–600 Tm40–52 | M15, F | Não conforme | Matar processo com prazo futuro, vencido e pausado |
| CA-03 | A nova sessão usa o plano editado. A primeira mantém os nomes, objetivo, ordem, metas e resultados originais. Ambas seguem consultáveis após arquivar a ficha e reabrir o app. | Cópia preservada, divisão não editável | S458–485 A490–521 | F, R, orientações independentes | Parcialmente conforme | Editar nome, objetivo e metas, comparar duas sessões após arquivar |
| CA-04 | A sessão mantém a ordem e as metas do início, e a tentativa de iniciar outra sessão leva à retomada. | E2 devolveu a ativa ao pedir B, captura isolada | S30,1052–1057 | A02 confirmação perdida, orientações independentes | Parcialmente conforme | Editar durante treino e tentar iniciar outra ficha |
| CA-05 | Fila segue A, B, A, B. O descanso começa após o primeiro B. A confirmação indica uma pendência e o histórico computa três séries realizadas. | Três registros, descanso entre voltas, aviso inspecionado | W248–251 S1194–1227 | T | Parcialmente conforme | Executar circuito isolado e conferir aviso de uma pendência |
| CA-06 | A falha preserva a entrada em tela e não avança o progresso. A recuperação grava uma única conclusão com os valores escolhidos. | Rollback e repetição testados sem teclado | A2568–2638 S1189–1224 | A02 rollback, A02 dois toques | Parcialmente conforme | Conferir entrada em tela e duplo toque na conclusão |
| CA-07 | O grupo atual tem prioridade quando conhecido. O exercício atual não aparece e os valores permanecem intactos. | Filtro e prioridade presentes, interação sem execução | A1271–1275,1369–1380 | — | Não verificado | Buscar, validar grupo e exclusão, abrir histórico e cancelar |
| CA-08 | C mostra “No lugar de A” e sua própria referência. Cargas vazias, metas e descanso preservados. A outra ocorrência e a ficha permanecem intactas. | Origem e cargas isoladas, referência por ID | S1159–1173 A2923–2930 | X, F | Parcialmente conforme | Conferir indicação da origem e referência de C |
| CA-09 | A troca fica bloqueada nos três casos e volta a aparecer no tradicional quando todas as séries estão pendentes. | Métodos bloqueados, elegibilidade recalculada | W300–309 S1259–1278 | T, S | Parcialmente conforme | Reabrir conclusão e conferir disponibilidade da troca |
| CA-10 | A versão 16 preserva os dados e recupera a troca e o descanso. Histórico, gráfico e eventual recorde refletem o substituto. Reiniciar a ficha recupera o exercício e as cargas originais. | Migração e troca em testes complementares | S572–599,1159–1173 | M15, X, F | Parcialmente conforme | Repetir no mesmo banco atualizado em modo avião |
| CA-11 | A primeira tentativa preserva exercício e cargas anteriores. A segunda salva a troca completa. | Falha intermediária revertida, repetição integral | S1166–1173 | X | Conforme | Repetir falha pela ponte nativa |
| CA-12 | A avulsa aparece ao final, editável, com 12 repetições e carga vazia no primeiro caso e zero no segundo. | Meta prevalece sobre edição, null distinto de zero | S1286–1291 | V | Conforme | Conferir campos editáveis e zero na tela |
| CA-13 | Surge uma única avulsa com 32,5 kg e 9 repetições. A série 2 permanece intacta. | 3 depois 1 e guarda de ID testadas, tempo visual pendente | A3118–3126 S1285–1291 | S | Parcialmente conforme | Medir dois toques em menos de 500 ms |
| CA-14 | A nova série recebe os valores salvos da avulsa anterior. A última série restante nunca pode ser removida. | Última avulsa usada e mínimo protegido | S1287–1309 | V | Conforme | Conferir proteção da última pendente no menu |
| CA-15 | O progresso passa de 3/3 a 3/4 e volta a 3/3. O exercício volta a ficar pendente, a finalização avisa que falta uma série e a remoção libera a finalização direta. | Total muda e pendência bloqueia fim direto | A322–365 S1302–1312 | S | Parcialmente conforme | Verificar contadores, alerta e finalização direta |
| CA-16 | A antiga terceira passa a segunda e continua concluída. Desfazer recupera a ordem, os IDs, as metas e os valores. Após o prazo, a remoção permanece. | ID e valores restaurados, expiração sem teste nativo | A2440–2445 S1313–1326 | N, F | Parcialmente conforme | Desfazer em até 6 s e repetir deixando expirar |
| CA-17 | Concluída e única pendente ficam protegidas contra remoção. Circuitos e ocorrências com métodos especiais não exibem ações de inclusão ou remoção e mantêm a execução habitual. | Recusa por método e mínimo, menus inspecionados | W300–309 A2971,3118 | T, V, S | Parcialmente conforme | Verificar menus com método só na última série |
| CA-18 | A sessão recupera séries, ordem e valores confirmados. O prazo continua correndo e o tempo pausado permanece igual. Desfazer não reaparece após reabrir. | Reabertura de arquivo preserva dados, processo não testado | S592–600,1281–1327 | N, F, M12 | Parcialmente conforme | Reiniciar com avulsa editada, pausa e desfazer expirado |
| CA-19 | A primeira ocorrência conserva a indicação de origem e as cargas limpas após a troca. A segunda permanece intacta. A nova sessão recupera a prescrição original de A. | Troca e desfazer testados em partes | S1159–1174,1314–1326 | X, F | Parcialmente conforme | Combinar desfazer e segunda avulsa em ocorrência repetida |
| CA-20 | Resumo e histórico contabilizam a concluída. Gráfico e recorde refletem a carga realizada em B. A pendente não gera resultado e os dados de A permanecem intactos. | Marca de B e volume da concluída, gráfico puro | S1403–1435 H14–25 | F | Conforme | Comparar resumo e gráfico renderizado de B |
| CA-21 | A falha na remoção mantém a série original. A falha no desfazer mantém a remoção confirmada. Em ambos os casos, a sequência fica íntegra, sem lacunas ou duplicações. | Duas falhas revertidas com reabertura | S1295–1327 | N | Conforme | Repetir interrupções em build de teste |
| CA-22 | O descanso continua, as séries e o histórico persistem. Retomar abre a pendência com os valores salvos. | Marca, pendência e descanso recuperados no adaptador | S1130–1137 W295–298 | migração, retomada, isolamento | Parcialmente conforme | Atualizar v16 e retomar pulado sem rede |
| CA-23 | Sem encerramento automático. Um aviso mostra as quantidades. O detalhe distingue pulados e realizados. A ficha e a última carga válida permanecem intactas. | Aviso previsto, transição incompleta C03 e frequência C02 | A345–352,2628–2632 | F, ocorrências repetidas | Parcialmente conforme | Conferir quantidades e revisão sem execução |
| CA-24 | Etapas e cadência preservadas. Circuito e exercício concluído não oferecem a ação. | Etapas preservadas, restrições de pulo presentes | W289–298 S1198–1234 | T, preserva a etapa pendente | Parcialmente conforme | Conferir ações bloqueadas e retomada de cada método |
| CA-25 | A falha mantém o estado anterior. A nova tentativa altera só a ocorrência escolhida. | Rollback e nova marca testados em memória | S1130–1137 | ocorrências repetidas | Parcialmente conforme | Reabrir conexão após falha e repetir no aparelho |
| CA-26 | Cancelar preserva a ordem. Salvar mantém seleção, entradas, progresso e prazo. A fila segue a nova ordem. | Rascunho e seleção por ID no código, gestos não executados | A2728–2744 | ordem da sessão | Não verificado | Arrastar, usar setas e cancelar em tela pequena |
| CA-27 | Circuito indivisível, voltas e etapas preservadas. Cada ocorrência mantém seus registros. | Intercalação rejeitada, bloco válido preservado | S1102–1119 | T, circuito indivisível | Parcialmente conforme | Mover circuito já parcial junto com pulados e extras |
| CA-28 | Retomada e histórico seguem a ordem salva. A nova sessão segue a ficha original. | Nova ordem relida sem editar ficha | S572–591 A2740–2743 | ordem da sessão, F | Parcialmente conforme | Encerrar offline e reiniciar ficha sem atualizar |
| CA-29 | Contador, teclado e ações acessíveis. Cancelar preserva o texto e excluir pede confirmação. | Trim e limites presentes, teclado pendente | A794–815 S1149–1156 | observações por ocorrência | Parcialmente conforme | Teclado, contador, espaços, cancelar e confirmar exclusão |
| CA-30 | Cada ocorrência mantém seu texto entre voltas e após retomada. Progresso e prazo preservados. | Textos por ocorrência e estação, sem escrita em rest | S1149–1156 A2928–2930 | observações de circuito, F | Parcialmente conforme | Reabrir offline com notas nos métodos e descanso |
| CA-31 | Só a troca confirmada limpa o texto. Referência anterior recolhida, sem cópia e sem recuperar ocorrência totalmente pulada. | Troca protege texto, E1 falha na referência intercalada C01 | S1559–1574 A2891–2898 | observações por ocorrência, F | Não conforme | Cancelar e confirmar troca com texto e conferir painel recolhido |
| CA-32 | Cada ocorrência mantém seu texto. Campo vazio não ocupa espaço no treino. | Texto de rascunho preservado, vazio vira NULL | A753–762 S947–956 | orientações independentes, A03 rascunho parcial | Parcialmente conforme | Testar contador, 500 caracteres e espaços |
| CA-33 | Original intacta e orientações acompanham as ocorrências. | Cópia independente, percurso completo pendente | S1038–1047 | orientações independentes, métodos especiais | Parcialmente conforme | Arquivar e restaurar cópia reordenada |
| CA-34 | Orientação distinta, duas linhas expansíveis, sem edição. Registro em um toque e descanso preservados. | Componente separado, medição visual pendente | A764–778,2928–2930 | T, F | Parcialmente conforme | Ampliar fonte, expandir orientação e concluir em um toque |
| CA-35 | Orientação só no original, inclusive no detalhe. Extra sem orientação. | Oculta e recupera sem perder cópia | S572,1166–1171 | orientações independentes, F | Parcialmente conforme | Conferir visibilidade na volta ao original e no detalhe |
| CA-36 | Registros antigos sem orientação, dados preservados. Sessão e histórico mantêm a cópia inicial. Apenas novo treino recebe a alteração. | Migração anulável e captura verificadas | S311–316,469–470 | 19 → 20, orientações independentes | Parcialmente conforme | Atualizar e editar orientação offline durante sessão |
| CA-37 | Sem revisão quando não sobrar mudança estrutural. | Sem diferença líquida, sem proposta de revisão | P68–94 S999 | resumo ignora desfazer | Conforme | Confirmar ausência da oferta no resumo |
| CA-38 | Metas restantes e orientação intactas. A avulsa usa a meta revisada. Impedir zero séries e metas inválidas. | Metas por ID e bloqueio de conjunto vazio | P99–134 R71–95 | seleção parcial, seleção que deixaria, F | Parcialmente conforme | Rejeitar metas inválidas pelo editor |
| CA-39 | Ordem válida, IDs novos, estações juntas, voltas, métodos e descansos intactos. | Extras filtrados e circuito unido | P83–117 S944–956 | reordenação mantém circuito, extras repetidos | Parcialmente conforme | Desmarcar inclusão e conferir blocos na prévia |
| CA-40 | Só a confirmação altera a ficha. Substituto sem carga nem orientação herdadas. Histórico, métricas e sequência preservados. | Escrita explícita isolada, saída da tela pendente | R94–106 S1014–1024 | F, rollback, nova tentativa | Parcialmente conforme | Sair sem aplicar e comparar com confirmação explícita |
| CA-41 | Informar conflito sem sobrescrever ficha ou rascunho. Sessão antiga ou referência incompleta sem oferta. | Conflitos e ausência impedem aplicação | S978–1007 R41–46 | R, I, concorrência entre comparação, rascunho da própria, v20 sem referência | Parcialmente conforme | Conferir avisos e ausência da oferta |
| CA-42 | Treino salvo, falha sem alteração parcial, aplicação única e confirmação visual. | Rollback e consumo único, confirmação visual pendente | S1014–1024,370–404 | R, F, rollback, nova tentativa | Parcialmente conforme | Retomar offline e verificar confirmação visual única |
| CA-43 | Identificar cada extra na comparação. Manter seleção e metas editadas até sair do resumo. | Extras distinguíveis, seleção no pai, navegação não montada | A397–402,466–468 R48–91 | extras repetidos continuam | Parcialmente conforme | Voltar dos detalhes e comparar seleção e metas |

**Balanço dos 43 critérios** — 6 conformes no escopo automatizado, 32 parcialmente conformes, 2 não conformes, 3 não verificados e nenhum classificado integralmente como regra ambígua. C02 e C03 ampliam o cenário de CA-23, cujo procedimento literal não exige comparar os dois painéis nem concluir o último disponível após pular outro. C01 amplia CA-31 com a regra explícita de escolha da referência em §4.6.

## Divergências documentais e decisões de produto

Não entram na contagem C. Separar propostas antigas de contratos atuais evita transformar ausência de decisão em defeito.

| Tema | Situação | Decisão ou melhoria |
|---|---|---|
| D1 e D6 | Catálogo local, kg e gráficos já existem. Marca e fontes dependem de validação física | Confirmar cobertura do catálogo, unidade e arte em aparelhos |
| D2 e A05/A10 | §3 propõe categorias, app usa objetivo livre por ID. Histórico filtra texto capturado em A641–645. Homônimos no mesmo destino aceitos, restauração evita colisão | Definir unicidade por destino e se filtro histórico deve seguir identidade ou texto do dia |
| D3 e A11 | Divisões e ausência de rotação na proposta conflitam com ficha executável e sequência opcional. CA-01 a 04 ainda mencionam divisão | Atualizar roteiro. Decidir âncora ao mover, arquivar e restaurar a última ficha, prioridade do objetivo anterior e comportamento com várias sequências |
| D4 | Pirâmide consta da proposta. Metas variadas são possíveis, sem método específico obrigatório. Super slow usa guia manual. Pular pausa curta está na UI e no teste T | Confirmar catálogo, se pausa é dispensável e se deve bloquear outras ocorrências enquanto o exercício está pulado. Não impor progressão nem contagem automática |
| D5 | A base de um método interrompido equivale a esforço, inclusive para avanço. Uma série interrompida não é pendente nem completa | Decidir se só etapas parciais bastam para avançar e explicitar em A1090. Preservar exceção já definida para zero execução |
| Descanso e metas | §3 admite herdar padrão. Individual exige valor explícito e inicia preenchido, circuito aceita vazio. Ajuste global do padrão não identificado | Confirmar se herança deve ser dinâmica e se a revisão deve explicar o limite de 100 antes de selecionar uma avulsa excedente |
| Data e recorde | Data do empate mais recente é mostrada no individual, sem novo aviso. Relógio regressivo cria C04 | Documentar primeiro alcance ou último empate, política cronológica e tratamento do tempo fora do app |
| Revisão | R48 pré-seleciona tudo. R9–13 resume blocos, R71–85 expõe metas novas. Confirmação é posterior à escrita | Oportunidade de explicitar metas mantidas ao desmarcar uma troca. Não há requisito claro de uma segunda caixa de confirmação |

## Riscos residuais, ordem sugerida e roteiro manual

1. [x] **C01** — Corrigir referência e automatizar E1, rest-pause, nota ausente, empate e interrupção. Aceite visual de CA-31 pendente conforme acompanhamento acima.
2. [x] **C02** — Alinhar frequência e preservar consulta de dias sem execução. Aceite visual pendente conforme acompanhamento acima.
   - [x] **C05** — Proteger a transação de descarte e verificar histórico, sequência e notas. Aceite em aparelho pendente.
3. [x] **C03** — Corrigir e testar a decisão de abrir a revisão dos pulados. Aceite em aparelho pendente conforme acompanhamento acima.
   - [x] **C06** — Exibir zero no cronômetro vencido e testar o componente. Aceite em aparelho pendente.
4. [x] **C04** — Alinhar aviso e relatório de recorde sob recuo do relógio. Aceite em aparelho pendente.
5. [ ] **Cadastro e sequência** — Executar E2, criar objetivo vazio, renomear com vínculos, homônimas em objetivos distintos, rascunho de criação e edição, voltar e descartar. Mover última ficha, reordenar, arquivar todas, duplicar arquivada, restaurar com sufixo e conferir posição. Excluir ficha em uso somente em massa descartável e conferir independência da sessão.
6. [ ] **Execução combinada** — Percorrer CA-05 a 36 conforme matriz. Incluir circuito com estações iguais, reabertura de volta anterior, extras repetidos, remoção intermediária, avulsa após troca, cargas vazia e zero, duplo toque, falha entre escritas, método interrompido e guia suspenso. Comparar relatórios com E1.
7. [ ] **Resumo e recuperação** — Percorrer CA-37 a 43, incluindo volta dos detalhes, conflito por escopo, saída, atualização única e confirmação perdida. Em build de teste, provocar falha de consulta, rejeição e falha após commit. Conferir Voltar do Android, cancelamento, alertas e ausência de reexecução. Repetir migrações com ativos, histórico, ficha sem objetivo e dados incompatíveis.
8. [ ] **Acompanhamento** — Registrar plataforma, build, versão de origem, passos, horários, IDs e resultado esperado/obtido por CA. Reexecutar tipos e suíte após cada correção e atualizar a matriz. Manter B04/B05, escala A07/B07, dados relacionais B06 e retenção B08 em acompanhamento próprio.

Não houve teste em aparelho, montagem React Native, exportação, medição de desempenho ou simulação do driver nativo nesta rodada. Nenhum resultado de Node encerra o aceite offline em build instalado. Os riscos anteriores não foram reclassificados como resolvidos pela simples aprovação da regressão.
