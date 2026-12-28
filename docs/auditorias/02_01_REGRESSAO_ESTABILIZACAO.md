# Anilhô — Regressão integrada de estabilização

28/12/2026 · Windows, PowerShell · HEAD `201c17bfae699df49236b22852920d7773ec26ea` · Git inicialmente limpo (`git status --short` sem saída).

## Parecer executivo

**APROVADA COM RESSALVAS para avançar à auditoria 03.** As duas rodadas passaram nos 75 testes, incluindo 13 novos em arquivo. Nenhuma regressão funcional foi reproduzida dentro da cobertura executada. O aceite para publicação continua pendente. A exportação gerou os dois pacotes, mas ainda faltam execução nativa, interrupção real e validação visual offline.

O HEAD reúne B01 (`cbd9a5f`, migração), B02 (`5aedc7f`, cadência), A02 (`ad2a55a`, recuperação) e A03 (`201c17b`, estruturas persistidas). A avaliação é do conjunto. Não houve comparação causal entre binários de cada commit.

## Ambiente e reprodução

Node 22.21.0, node:sqlite experimental 3.50.4, esquema de destino 21, Expo SDK 58, dependências já presentes. Só foram usados dados sintéticos. Não houve instalação, mudança de produção, commit ou push.

Na raiz, com as dependências existentes, executar a linha de base no HEAD original e depois os comandos finais com os arquivos desta rodada.

```powershell
npm run typecheck
node --test tests/skip.cjs
```

```powershell
npm run typecheck
node --test tests/skip.cjs tests/regression.cjs
node --test tests/skip.cjs tests/regression.cjs
npx expo export --platform all --output-dir .expo-export
```

| Execução | Total | Aprovados | Reprovados | Ignorados | Duração do runner |
|---|---:|---:|---:|---:|---:|
| Inicial | 62 | 62 | 0 | 0 | 6,571 s |
| Completa 1 | 75 | 75 | 0 | 0 | 7,626 s |
| Completa 2 | 75 | 75 | 0 | 0 | 6,841 s |

Ambas as verificações TypeScript passaram. As duas suítes finais terminaram com código 0, sem cancelamentos ou TODO. A exportação terminou com código 0, um bundle Hermes de 2,3 MB por plataforma, fontes e metadata.json em .expo-export. Duas passagens não excluem falhas intermitentes.

Na revisão pré-commit, os 13 casos novos passaram isoladamente em 2,631 s. O typecheck passou novamente e outras duas execuções completas passaram em 6,891 s e 6,264 s, ambas com 75 aprovados, zero falhas, cancelamentos ou ignorados. A exportação acima corresponde à rodada original. A comparação com o HEAD confirmou a preservação dos corpos dos testes antigos.

## Estratégia e arquivos

- [skip.cjs](../../tests/skip.cjs) mantém os testes em memória e suas expectativas. Já cobria B01 v11/v12, isolamento B02, operações A02, importação e validadores A03, retomada, pulados, reordenação, notas, orientações e revisão. A única mudança extrai o adaptador compartilhado.
- [sqlite.cjs](../../tests/sqlite.cjs) reúne o adaptador extraído, com gancho opcional antes de runAsync. Transpila os módulos de produção e substitui Expo SQLite e a leitura da chave legada. Não registra testes.
- [regression.cjs](../../tests/regression.cjs) cria um diretório temporário exclusivo por caso, encerra a conexão ao reabrir, instancia novamente o módulo e remove o diretório no fim. Na revisão pré-commit, os 13 casos passaram a usar relógio controlado para impedir que o descanso expire por demora do runner. F e S avançam o relógio explicitamente. M12 e M15 também conferem os IDs iniciais das fichas e o total de rascunhos. Os casos não compartilham banco ou IDs. O cálculo historyPoints é compilado do TSX com formatação de volume substituída por String. O teste cobre valores numéricos, sem avaliar desenho ou rótulos.

## Cenários integrados e resultados

Os códigos abaixo são prefixos dos nomes dos testes novos. Todos passaram nas duas execuções.

| Caso | Evidência verificada |
|---|---|
| M12, M15 | Esquemas intermediários reais, pausa, histórico, inconsistências, reversão e nova tentativa conforme seção seguinte |
| F | Objetivo vazio, duas fichas, treino de referência, substituição, remoção e restauração por ID, avulsa, nota, extra pulado e retomado, ordem e descanso após reabrir. Finalização parcial, sugestão B, atualização sem o extra e novo início |
| F — desempenho | 32.500 g × 9 mais 8 repetições sem carga resultam em 292.500 g de volume ponderado e 17 repetições. Pendente de 99 kg excluída. Cargas do gráfico de E3 em gramas [0, 32500], repetições [8, 9] e volumes [0, 292500]. E2 sem carga gera só ponto de repetições. E1 sem marca. Último valor e nota de E3 preservados após sessão sem execução |
| F — revisão | Duas solicitações na fila, uma aplicação. Histórico idêntico após reabrir. Metas de 8 repetições, sem herdar carga do substituto, nota ou orientação da origem. Guia de E2 preservado |
| T | Drop interrompido após primeira redução, rest-pause retomado na pausa curta e concluído após pular o intervalo, cadência 4/0/3/0, circuito indivisível com três de quatro etapas executadas. Reabertura entre voltas, histórico parcial e ausência de marcas tradicionais |
| I | Fonte v1 incompatível na instalação, ficha arquivada com cadência inválida, fichas legíveis, rascunho incompleto válido, JSON truncado e estrutura errada, referência inválida, histórico e sessão primeiro válida e depois bloqueada. Recusas preservam linhas, histórico abre, objetivo aceita edição e permanecem duas sessões |
| N | Falhas após exclusão e após deslocamento no desfazer. Reabertura recupera os estados anteriores a cada tentativa, inclusive IDs, ordem, valores e descanso |
| R × 3 | Seleção capturada antes de arquivar, excluir ou perder confirmação. Arquivo e exclusão impedem aplicação. Recibo recupera a ficha reordenada uma vez, histórico independente |
| X | Falha entre troca e limpeza, duas trocas, segunda ocorrência intacta, falha ao inserir séries do extra, extras repetidos com lacuna estável e proteção após conclusão. Nomes históricos sintéticos iguais com IDs diferentes conservam recordes de 7 e 12 kg |
| S | Conclusões 3 e 1 em horários distintos, inclusão concorrente com mesmo último ID, uma avulsa de 32,5 kg × 9. Pendência bloqueia finalização direta até a remoção |
| V × 2 | Meta vazia ou zero com 12 repetições prevalece sobre edição. Última série protegida. Restando só avulsas, nova série copia 5 kg × 7 salvos |

## Migrações e integridade

A instalação limpa em setup chegou sem fichas à v21. M12 e M15 param o migrador antes da transação seguinte desde um arquivo vazio com importação v1 esparsa. Nenhum novo caso rebaixa apenas user_version. A versão 15 já não contém o modelo descartado em 12→13. A ficha livre 9 e a arquivada 10 de M15 são sintéticas. A arquivada testa metadados, sem blocos.

Cada origem recebeu três rascunhos incompatíveis, ficha sem objetivo, sessão 8 finalizada com carga zero e sessão ativa de nove séries com pausa de 30 s. Falha antes do COMMIT de 12→13 ou 15→16 manteve a versão e a fotografia anterior. Nova conexão concluiu até v21 e outra repetiu a leitura. Em cada verificação, integrity_check retornou ok e foreign_key_check não retornou linhas. Permaneceram os IDs e vínculos consultados, dez séries de sessão, metas da ficha, descanso, bytes dos rascunhos e modelo em M12. A leitura recusou descartar os três conteúdos. Em M15, archivedAt continuou 123. As comparações cobrem as colunas selecionadas, sem afirmar igualdade binária do banco.

A suíte antiga complementa com v11, variantes do modelo em v12 e remoção física de estruturas posteriores para cenários v16, v19 e v20. Sessão anterior à referência da v21 não recebe revisão fabricada. A cadeia de atualização de um binário instalado ainda requer aparelho.

## Injeção de falhas e recuperação

| Ponto | Teste e resultado observado |
|---|---|
| Antes de um comando SQL e dentro da transação | X e N lançam antes da instrução alvo. As alterações anteriores da mesma transação voltam. A fila aceita comandos subsequentes |
| Antes do COMMIT | M12, M15 e A02 rejeição no commit mantêm o estado confirmado |
| Após COMMIT | N e A02 série e finalização recuperam resultado sem duplicar. R uncertain força indisponibilidade adicional da verificação, depois recupera o resultado com um COMMIT |
| Leitura posterior e aplicação em tela | A02 dois toques, A02 iniciar e cancelar e A02 leitura permanente exercitam Operations com callbacks. Falha em accept e recarga não repetem duplicação. Cancelamento libera outra leitura |
| Tentativas e atraso | A02 falha transitória e A02 confirmação perdida testam resposta antiga, verificação repetida e bloqueio enquanto há incerteza |
| Entradas e revisão | A02 rollback mantém valores e prazo. Testes de revisão com gatilho, edição revertida, rascunho próprio, B02 e A03 protegem referência e ficha. F e R verificam aplicação única |
| Conteúdo incompatível | I, B02 e A03 preservam material inválido, impedem descarte ou cópia indevida e permitem leituras independentes. O mock da chave v1 só fornece leitura |

## Rastreabilidade dos critérios

Fonte em [seção 6 da especificação](../../ANILHO_ESPECIFICACAO.md). São 43 critérios, incluindo CA-43. “Passou” refere-se à evidência automatizada citada. “Coberto” indica a regra funcional exercitada no adaptador. Todos os passos manuais estão pendentes nas duas plataformas. As referências sem prefixo novo são trechos de nomes em skip.cjs. O app atual executa fichas diretamente, portanto usar a ficha executável nos passos que mencionam divisão.

| ID | Função | Teste automatizado | Resultado automático | Classificação | Teste manual pendente |
|---|---|---|---|---|---|
| CA-01 | Modo avião | F, T | Passou | Dependente de aparelho real | Instalar e abrir offline, conferir catálogo, fontes e histórico |
| CA-02 | Retomada após fechar | M15, F | Passou | Dependente de aparelho real | Matar processo com prazo futuro, vencido e pausado |
| CA-03 | Histórico após editar | F, R, orientações independentes | Passou | Parcialmente coberto | Editar nome, objetivo e metas, comparar duas sessões após arquivar |
| CA-04 | Edição com sessão em curso | A02 confirmação perdida, orientações independentes | Passou | Parcialmente coberto | Editar durante treino e tentar iniciar outra ficha |
| CA-05 | Circuito e finalização parcial | T | Passou | Parcialmente coberto | Executar circuito isolado e conferir aviso de uma pendência |
| CA-06 | Falha e repetição | A02 rollback, A02 dois toques | Passou | Parcialmente coberto | Conferir entrada em tela e duplo toque na conclusão |
| CA-07 | Escolha e cancelamento | — | Sem execução | Dependente de aparelho real | Buscar, validar grupo e exclusão, abrir histórico e cancelar |
| CA-08 | Trocas sucessivas | X, F | Passou | Parcialmente coberto | Conferir indicação da origem e referência de C |
| CA-09 | Bloqueios | T, S | Passou | Parcialmente coberto | Reabrir conclusão e conferir disponibilidade da troca |
| CA-10 | Migração e retomada | M15, X, F | Passou | Parcialmente coberto | Repetir no mesmo banco atualizado em modo avião |
| CA-11 | Falha de escrita | X | Passou | Coberto | Repetir falha pela ponte nativa |
| CA-12 | Referência planejada | V | Passou | Coberto | Conferir campos editáveis e zero na tela |
| CA-13 | Ordem de conclusão | S | Passou | Parcialmente coberto | Medir dois toques em menos de 500 ms |
| CA-14 | Apenas avulsas | V | Passou | Coberto | Conferir proteção da última pendente no menu |
| CA-15 | Progresso e finalização | S | Passou | Parcialmente coberto | Verificar contadores, alerta e finalização direta |
| CA-16 | Remover e desfazer | N, F | Passou | Parcialmente coberto | Desfazer em até 6 s e repetir deixando expirar |
| CA-17 | Bloqueios | T, V, S | Passou | Parcialmente coberto | Verificar menus com método só na última série |
| CA-18 | Descanso e retomada | N, F, M12 | Passou | Dependente de aparelho real | Reiniciar com avulsa editada, pausa e desfazer expirado |
| CA-19 | Substituição e isolamento | X, F | Passou | Parcialmente coberto | Combinar desfazer e segunda avulsa em ocorrência repetida |
| CA-20 | Métricas | F | Passou | Coberto | Comparar resumo e gráfico renderizado de B |
| CA-21 | Falha na renumeração | N | Passou | Coberto | Repetir interrupções em build de teste |
| CA-22 | Retomada offline | migração, retomada, isolamento | Passou | Dependente de aparelho real | Atualizar v16 e retomar pulado sem rede |
| CA-23 | Revisão | F, ocorrências repetidas | Passou | Parcialmente coberto | Conferir quantidades e revisão sem execução |
| CA-24 | Métodos e bloqueios | T, preserva a etapa pendente | Passou | Parcialmente coberto | Conferir ações bloqueadas e retomada de cada método |
| CA-25 | Transação | ocorrências repetidas | Passou | Parcialmente coberto | Reabrir conexão após falha e repetir no aparelho |
| CA-26 | Movimentação | ordem da sessão | Passou | Dependente de aparelho real | Arrastar, usar setas e cancelar em tela pequena |
| CA-27 | Blocos | T, circuito indivisível | Passou | Parcialmente coberto | Mover circuito já parcial junto com pulados e extras |
| CA-28 | Persistência | ordem da sessão, F | Passou | Dependente de aparelho real | Encerrar offline e reiniciar ficha sem atualizar |
| CA-29 | Editor | observações por ocorrência | Passou | Dependente de aparelho real | Teclado, contador, espaços, cancelar e confirmar exclusão |
| CA-30 | Isolamento | observações de circuito, F | Passou | Parcialmente coberto | Reabrir offline com notas nos métodos e descanso |
| CA-31 | Referência | observações por ocorrência, F | Passou | Parcialmente coberto | Cancelar e confirmar troca com texto e conferir painel recolhido |
| CA-32 | Editor | orientações independentes, A03 rascunho parcial | Passou | Parcialmente coberto | Testar contador, 500 caracteres e espaços |
| CA-33 | Fichas | orientações independentes, métodos especiais | Passou | Parcialmente coberto | Arquivar e restaurar cópia reordenada |
| CA-34 | Treino | T, F | Passou | Dependente de aparelho real | Ampliar fonte, expandir orientação e concluir em um toque |
| CA-35 | Trocas | orientações independentes, F | Passou | Parcialmente coberto | Conferir visibilidade na volta ao original e no detalhe |
| CA-36 | Persistência | 19 → 20, orientações independentes | Passou | Parcialmente coberto | Atualizar e editar orientação offline durante sessão |
| CA-37 | Diferenças | resumo ignora desfazer | Passou | Coberto | Confirmar ausência da oferta no resumo |
| CA-38 | Seleção | seleção parcial, seleção que deixaria, F | Passou | Parcialmente coberto | Rejeitar metas inválidas pelo editor |
| CA-39 | Blocos | reordenação mantém circuito, extras repetidos | Passou | Parcialmente coberto | Desmarcar inclusão e conferir blocos na prévia |
| CA-40 | Independência | F, rollback, nova tentativa | Passou | Parcialmente coberto | Sair sem aplicar e comparar com confirmação explícita |
| CA-41 | Conflito | R, I, concorrência entre comparação, rascunho da própria, v20 sem referência | Passou | Parcialmente coberto | Conferir avisos e ausência da oferta |
| CA-42 | Atomicidade | R, F, rollback, nova tentativa | Passou | Parcialmente coberto | Retomar offline e verificar confirmação visual única |
| CA-43 | Revisão | extras repetidos continuam | Passou | Parcialmente coberto | Voltar dos detalhes e comparar seleção e metas |

## Achados e riscos residuais

Nenhum defeito de produto confirmado nesta rodada para abrir R01. A primeira execução de desenvolvimento de F falhou ao acessar exercícios diretamente no retorno de replaceExercise. O teste passou a ler o campo session do contrato existente e manteve as verificações. Nenhuma alteração de produção foi feita.

Os riscos anteriores de edição atrasada após substituição (B05), sequência retroativa (B04) e custo de relatórios (A07/B07) continuam em acompanhamento. A rodada não determina sua correção. A sessão com cadência inválida permanece bloqueada de propósito. A03 preserva a origem v1 incompatível, sem demonstrar reparo ou reimportação automática posterior.

SQLite em memória mantém a conexão ao reinstanciar o adaptador antigo. SQLite em arquivo fecha de fato a conexão, mas de modo ordenado no mesmo processo Node. Nenhuma execução passou pela ponte Expo, AsyncStorage nativo, ciclo de vida do sistema, falta real de espaço, disputa de conexões ou morte durante COMMIT. Callbacks simulados não verificam foco, teclado, gestos, mensagens, relógio em segundo plano ou preservação de texto ainda não confirmado. A extração de historyPoints depende da posição das funções no TSX.

## Checklist manual de aceite

Executar cada linha separadamente em instalações descartáveis com builds autônomos e dados sintéticos. Registrar versão do sistema, build, horário, IDs de teste e evidência antes/depois. Manter Wi-Fi e dados móveis desligados. Usar apenas uma ponte de teste para falhas controladas. Interromper se houver dados pessoais na instalação.

| Android | iOS | Procedimento e aceite |
|---|---|---|
| [ ] | [ ] | Instalar sem abrir, ativar modo avião e abrir pela primeira vez. Confirmar fontes, marca, catálogo, busca e ausência de login |
| [ ] | [ ] | Criar objetivo vazio, renomear antes e depois de vincular fichas, abrir homônimas em objetivos distintos, salvar rascunho incompleto, fechar e recuperar |
| [ ] | [ ] | Montar individual e circuito. Executar F inteiro offline, editar vírgula, zero e vazio, observar contadores e referência, concluir em um toque |
| [ ] | [ ] | Encerrar inesperadamente depois de confirmar edição durante descanso. Reabrir antes e após o prazo e com pausa. Conferir desconto do tempo, zero ou pausa intacta, sem duplicação |
| [ ] | [ ] | Interromper entre reduções, durante pausa curta, durante guia super slow e entre voltas. Retomar etapa correta e conferir bloqueios e orientações ampliadas |
| [ ] | [ ] | Finalizar parcial e integralmente, consultar histórico, gráficos, recordes, nota e sequência. Repetir sem execução com pulados. Reiniciar aparelho ainda offline e comparar |
| [ ] | [ ] | Revisar extras iguais, voltar dos detalhes, conferir seleção e metas, manter original e repetir aplicando uma vez. Simular conflito, arquivar, restaurar com nome ocupado e conferir sequência |
| [ ] | [ ] | Atualizar instalação sintética anterior sem limpar dados. Conferir modelo e rascunhos v12, arquivo v15, histórico, sessão ativa, descanso, IDs e ausência de revisão retroativa |
| [ ] | [ ] | Reproduzir I em cópia sintética. Conferir avisos por registro, saída dos painéis, Voltar no Android, navegação no iOS, preservação do texto e bloqueio de novo treino com sessão inválida |
| [ ] | [ ] | Injetar falhas de gravação, resposta perdida e leitura persistente em build de teste. Repetir, cancelar, tocar duas vezes e encerrar. Conferir uma única gravação e ausência de mensagens do driver |

**Decisão.** Avançar à auditoria 03 mantendo o roteiro nativo como pendência explícita de publicação. Se a ponte apresentar perda, duplicação ou bloqueio inesperado, registrar reprodução e prioridade antes de liberar o build.
