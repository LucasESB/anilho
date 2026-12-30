# Auditoria 07 — Checklist de homologação

Use um build instalado e autônomo, com dados fictícios. Reserve aparelhos ou perfis descartáveis separados para instalação limpa e atualização. Anote para cada rodada o aparelho, SO, build, código de versão, commit, canal, tamanho do texto, leitor de tela e data. Na atualização, anote também os artefatos de origem e destino e a compatibilidade de assinatura. Repita as linhas compartilhadas em cada plataforma destinada à distribuição. No Android candidato, anexe a lista de permissões do manifesto mesclado e valide a necessidade de cada permissão adicional (G02). Guarde capturas sem dados pessoais.

**Rodada** ____________________ **Build/commit** ____________________ **Aparelho/SO** ____________________ **Canal** ____________________ **Data** ____________________

## P0 · Integridade e fluxo essencial · Android e iOS

### H01 · Instalação limpa, primeira abertura e treino completo · CA-01

- **Antes** Instalação limpa, sem restauração de backup. Ligue o modo avião e desligue o Wi-Fi antes de abrir.
- **Faça** Abra pelo ícone. Crie um objetivo vazio, uma ficha sem objetivo e uma ficha vinculada. Busque exercício local, cadastre um nome ausente e salve duas séries com metas. Inicie a ficha, conclua cada série com um toque e finalize. Reabra e acesse o Histórico.
- **Esperado** Marca e fontes locais, catálogo disponível, objetivos/fichas inicialmente vazios. Uma conclusão por toque e um registro completo com valores iguais após reabrir.
- **Evidência** Vídeo do modo avião, início, toques e detalhe final.
- **Observado** ____________________ **Resultado** ☐ Aprovado ☐ Reprovado ☐ Pendente

### H02 · Atualização preservando banco · F01, B01/B04, CA-03/10

- **Antes** Par de builds do mesmo app com assinatura compatível e número crescente. Em Android, priorize o APK 0.1.1 código 2 após confirmar procedência e versão real do esquema. Em iOS, use a origem efetivamente distribuída, se houver. Para origens legadas adicionais, registre a disponibilidade do artefato.
- **Faça** Na origem, crie objetivo, ficha avulsa, arquivo se suportado, histórico, rascunho e sessão em descanso. Liste os valores, posições, contagens, registros e próxima sugestão. Instale o destino sobre a origem mantendo o sandbox. Abra offline. Repita com pausa manual e, quando possível, com ficha movida após uma sessão antiga e com um banco já migrado pelo caminho antigo.
- **Esperado** Dados e sessão ativa preservados, sem duplicação. Descanso correndo desconta o tempo decorrido e pausa mantém o saldo. Sessão legada sem ID em migração nova não avança objetivo por coincidência. Registre separadamente vínculo pré-existente incerto. Se houver rota AsyncStorage legada distribuída, valide importação única ou aviso de incompatibilidade.
- **Evidência** Inventário antes/depois, códigos de build, esquema confirmado em ambiente de teste quando acessível, vídeo de retomada e sequência. Registre origem indisponível como pendência ou justifique inexistência de upgrade.
- **Observado** ____________________ **Resultado** ☐ Aprovado ☐ Reprovado ☐ Pendente

### H03 · Encerrar e recuperar em modo avião · CA-02/18

- **Antes** Sessão com série confirmada e outra pendente editada, descanso longo e build instalado.
- **Faça** Encerre o processo offline durante descanso ativo, volte antes do prazo e repita depois do prazo. Repita pausado e durante a pausa curta de rest-pause. Termine, encerre no resumo e reabra. No editor, compare o rascunho após saída confirmada com o encerramento durante a última edição em memória.
- **Esperado** Mesmos valores confirmados, nenhuma conclusão duplicada, etapa correta, prazo coerente, 00:00 se vencido e pausa preservada. Uma entrada de histórico após finalização. Desfazer temporário não reaparece. Rascunho confirmado sobrevive.
- **Evidência** Vídeo com relógio, identificador da série, prazo e valores antes/depois.
- **Observado** ____________________ **Resultado** ☐ Aprovado ☐ Reprovado ☐ Pendente

## P1 · Registros, regras e acessibilidade

### H04 · Falha e recuperação · Android e iOS · CA-06, A02/A03/B02

- **Antes** Build descartável com injeção autorizada de falha e dados sintéticos. Separe rollback, confirmação perdida, leitura de recarga indisponível e registro incompatível.
- **Faça** Edite carga e reps, conclua com dois toques próximos durante falha, volte quando disponível e recupere. Repita com falha após commit e com rascunho/cadência incompatível. Android: use Voltar do sistema em teclado, painel e editor. iOS: use o retorno previsto pela tela e o fechamento do painel.
- **Esperado** Entrada confirmada durante a edição preservada, recuperação sem reenviar escrita confirmada, uma única conclusão, aviso identificável sem texto do driver. Fichas válidas abrem. Sessão incompatível continua ativa e impede novo início.
- **Evidência** Falha injetada, vídeo dos avisos e inventário após reabrir. Se não houver build instrumentado, registre a lacuna.
- **Observado** ____________________ **Resultado** ☐ Aprovado ☐ Reprovado ☐ Pendente

### H05 · Métodos especiais e circuito · Android e iOS · CA-05/09/17

- **Antes** Ficha com circuito A/B de duas voltas, drop set, rest-pause e super slow.
- **Faça** Execute A/B/A/B, confira descanso após volta, altere cargas e repetições em reduções/blocos, pule uma pausa curta e consulte guia de cadência. Em outra execução, interrompa método após a base. Confira restrições de substituição, pulo e edição de séries.
- **Esperado** Volta e estação na ordem, descanso e etapas corretos, cadência legível. Histórico soma esforço executado na interrupção e protege métodos/circuitos de operações incompatíveis.
- **Evidência** Vídeo da sequência, cronômetro, etapas e detalhe de sessão.
- **Observado** ____________________ **Resultado** ☐ Aprovado ☐ Reprovado ☐ Pendente

### H06 · Edições da sessão · Android e iOS · CA-07–21/26–36

- **Antes** Duas ocorrências do mesmo exercício, orientação, circuito e referências históricas diferentes para o original e o substituto.
- **Faça** Edite meta e valores, inclua série, remova pendente e desfaça. Teste branco, zero, vírgula e ponto. Inclua o mesmo extra duas vezes, remova uma inclusão intermediária e confirme bloqueio após concluir. Troque A→B→A, inclusive após tentar deixar uma edição antiga pendente enquanto troca. Confirme limpeza da nota e retorno da orientação ao original. Arraste circuito como bloco, salve, reabra e inicie a ficha novamente após finalizar.
- **Esperado** IDs restantes, posição estrutural, metas, origem, descanso e referência efetiva corretos. Cargas digitadas antigas não passam ao substituto. Última série não removível. Alterações da sessão isoladas da ficha e entre ocorrências.
- **Evidência** Vídeo da ordem, tentativas bloqueadas, nota/orientação, desfazer e prescrição original ao reiniciar.
- **Observado** ____________________ **Resultado** ☐ Aprovado ☐ Reprovado ☐ Pendente

### H07 · Finalização e atualização opcional · Android e iOS · CA-22–25/37–43

- **Antes** Sessão com exercício pulado, treino com alteração revisável, dois extras iguais e outra ficha com rascunho de edição.
- **Faça** Pule, retome e conclua a última disponível. Revise pendências, cancele a parcial e confirme em outra tentativa. Teste sessão só com pulados e descarte vazio. No resumo, marque apenas um extra, altere meta, volte de detalhes e compare antes/depois. Aplique offline. Repita com rascunho ou ficha alterada no mesmo escopo.
- **Esperado** Pendências incluem pulados, histórico preserva contexto, sessão sem esforço não avança sequência. Prévia identifica ocorrências e posições, metas editadas persistem ao voltar, conflito mantém ficha, rascunho e histórico. A aplicação usa metas selecionadas e ocorre uma vez.
- **Evidência** Capturas da contagem, seleção e ficha reaberta, mais detalhe do histórico.
- **Observado** ____________________ **Resultado** ☐ Aprovado ☐ Reprovado ☐ Pendente

### H08 · Objetivos, arquivo e sequência · Android e iOS · F03/B04

- **Antes** Dois objetivos, um vazio, fichas homônimas em objetivos distintos, sequência ligada e ficha com histórico.
- **Faça** Renomeie o objetivo, mova ficha, tente arquivar treino em andamento, finalize e arquive. Consulte prévia, duplique como ativa, ocupe o nome original e o sufixo restaurada, restaure e reinicie.
- **Esperado** Bloqueio durante sessão ativa, sequência ignora arquivadas, restauração preserva ID/posição e resolve sufixo, cópia independente, histórico original consultável. Registre resultado de homônimas no mesmo destino para decisão de produto.
- **Evidência** Sugestão antes/depois, nomes, posições e histórico em capturas.
- **Observado** ____________________ **Resultado** ☐ Aprovado ☐ Reprovado ☐ Pendente

### H09 · Histórico, estatísticas, calendário, evolução e recordes · Android e iOS

- **Antes** Sessões completas, parciais, com execução interrompida, só puladas e de ficha arquivada. Exercício repetido e depois substituído.
- **Faça** Compare resumo e detalhe, filtre por objetivo/ficha/período e dia. Consulte pontos de carga, reps e volume. Reproduza carga nula, zero, novo recorde, empate e data local limítrofe.
- **Esperado** Dia só com pulados consultável sem inflar frequência. Totais e marcas coerentes entre telas. Recorde e gráficos seguem exercício efetivo e execução realizada. Registre a semântica textual do filtro após renomear objetivo.
- **Evidência** Valores esperados e obtidos, filtro, pontos, datas e detalhe.
- **Observado** ____________________ **Resultado** ☐ Aprovado ☐ Reprovado ☐ Pendente

### H10 · Registro acessível e ergonômico · Android TalkBack / iOS VoiceOver

- **Antes** Tela compacta, escala padrão e máxima, nome longo, circuito e rest-pause.
- **Faça** Com leitor, abra nota, ordenação e descanso. Edite carga e reps com teclado, registre, ajuste/expire o descanso e desfaça uma remoção. Compare controle e feedback em escala padrão/máxima e sob luz forte.
- **Esperado** Nome, série/volta e etapa completos, CTA alcançável, contraste e limites de campo distinguíveis, descanso legível em 00:00. Um anúncio por transição, leitor sem acesso ao conteúdo coberto, foco retorna a alvo alcançável e há tempo para desfazer.
- **Evidência** Vídeo com áudio do leitor, teclado, alcance do CTA, escala e tempo do desfazer.
- **Observado** ____________________ **Resultado** ☐ Aprovado ☐ Reprovado ☐ Pendente

### H11 · Voltar com contexto e foco · Android TalkBack / iOS VoiceOver

- **Antes** Histórico com mais de 30 entradas e catálogo com candidatos semelhantes além da primeira janela.
- **Faça** Pesquise/filtre/role no seletor, abra evolução, volte e cancele. Em Trocar treino, abra prévia e volte. No Histórico, aplique filtros, pagine, abra detalhe e retorne. Repita com entrada original indisponível. Use gesto/controle da plataforma e Voltar do Android.
- **Esperado** Filtros, posição e candidato mantidos sempre que disponíveis. Foco retorna ao acionador ou a um alvo alternativo legível. Painéis subjacentes ficam fora da ordem assistiva.
- **Evidência** Vídeo com áudio, item e primeira linha visível antes/depois e alvo alternativo.
- **Observado** ____________________ **Resultado** ☐ Aprovado ☐ Reprovado ☐ Pendente

### H13 · Backup e restauração do sistema · P1 · Android e iOS · G01

- **Antes** Use aparelho e conta de teste autorizados, dados sintéticos e a política de backup acordada para o candidato. Registre regras do manifesto Android ou atributos de exclusão iOS quando aplicáveis.
- **Faça** Salve um treino e preferências identificáveis. Em alvo descartável, verifique restauração por backup do SO. Em Android, registre também se a transferência direta se aplica. Compare com uma instalação realmente limpa.
- **Esperado** Restauração ou exclusão conforme a política documentada para cada mecanismo. Ausência de dados de outros usuários e comportamento coerente com a comunicação pública.
- **Evidência** Configuração, plataforma, mecanismo testado, presença/ausência do treino e das preferências após restauração.
- **Observado** ____________________ **Resultado** ☐ Aprovado ☐ Reprovado ☐ Pendente

## P2 · Escala e consumo · Android e iOS conforme alvo

### H12 · Ritmo de treino com volume e segundo plano

- **Antes** Aparelho de entrada e intermediário em cada alvo disponível, build equivalente, massa sintética registrada. Use ficha extensa e histórico de 100/1.000/5.000 sessões ou registre o volume viável.
- **Faça** Meça a frio, com sessão ativa, registro, finalização, página de 30 com IDs dispersos, filtros, estatística e gráfico. Role, volte e repita. Suspenda o app no descanso e no guia de cadência. Observe memória de pico e retida quando houver ferramenta.
- **Esperado** Sem travamento, perdas ou duplicação; registro e navegação mantêm responsividade observável. Timer coerente ao retomar; sem atividade visual contínua em segundo plano. Compare rodadas seriais no mesmo aparelho e massa.
- **Evidência** SO, build, massa, repetições, duração, memória disponível e vídeo de pausas perceptíveis.
- **Observado** ____________________ **Resultado** ☐ Aprovado ☐ Reprovado ☐ Pendente
