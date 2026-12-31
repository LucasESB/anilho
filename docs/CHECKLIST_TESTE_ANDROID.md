# Anilhô 0.1.2 · Checklist de teste no Android

**Celular e versão do Android** ____________________  
**Data** ____________________

Use fichas e cargas fictícias para distinguir os testes dos seus treinos reais. Se você instalou por cima do APK anterior, confira primeiro se seus dados continuam lá. Mantenha a instalação atual e use o item de primeira abertura somente se o app ainda estiver vazio.

Marque os itens que passaram. Para os demais, anote **Falhou**, **Pendente** ou **Não se aplica** junto do número.

## Teste primeiro

- [ ] **01 · Abertura offline.** Ative o modo avião e confira que o Wi-Fi está desligado. Abra o Anilhô pelo ícone. **Esperado:** o app abre, você consegue buscar exercícios na biblioteca e as fichas existentes aparecem. Em instalação limpa, a lista começa vazia.
- [ ] **02 · Criar e reabrir ficha.** Ainda offline, crie o objetivo “Teste Android”, deixe-o vazio e volte para conferir que ele aparece. Crie a ficha “Treino teste” com dois exercícios e duas séries tradicionais por exercício. Feche e abra o app. **Esperado:** objetivo, ficha, exercícios e metas continuam salvos.
- [ ] **03 · Registrar com um toque.** Inicie a ficha, preencha uma série com 12,5 kg e 8 repetições e conclua. Na próxima, deixe os valores preenchidos e toque uma vez para concluir. **Esperado:** cada toque registra uma série, mantém os valores exibidos e inicia o descanso previsto.
- [ ] **04 · Retomar com descanso offline.** Configure um descanso longo, conclua uma série e force a parada do app pelas configurações do Android. Reabra pelo ícone antes de o prazo acabar. Repita após o prazo e, em outra série, com o descanso pausado. **Esperado:** a série permanece concluída, o tempo decorrido é descontado, o descanso vencido mostra 00:00 e o pausado conserva o saldo.
- [ ] **05 · Finalizar e conferir o histórico.** Complete o treino, abra o resumo e reabra o app. No Histórico, toque na sessão. **Esperado:** há uma única sessão para esse treino, com exercícios, cargas e repetições iguais aos que você registrou.

## Explore as mudanças durante o treino

- [ ] **06 · Adicionar, remover e desfazer série.** Conclua uma série e toque em **+ Adicionar série**. Remova uma pendente e toque em **Desfazer**. **Esperado:** a avulsa copia os valores da última conclusão. A remoção renumera as restantes e o desfazer recupera a posição e os valores. A última série da ocorrência e as concluídas ficam protegidas.
- [ ] **07 · Substituir exercício.** Em uma ocorrência tradicional ainda toda pendente, digite uma carga, escreva uma observação e use **⋯ → Substituir exercício**. Confirme a troca. **Esperado:** só a ocorrência escolhida muda, as metas de repetições e o descanso são preservados, a carga e a observação são limpas e aparece “No lugar de…”. Depois de concluir uma série, confira que a troca é bloqueada.
- [ ] **08 · Adicionar e reordenar exercícios.** Adicione o mesmo exercício duas vezes durante o treino, remova uma inclusão pendente e use **Opções do treino → Reordenar exercícios**. Salve e reabra o app. **Esperado:** as inclusões são independentes, a ordem salva persiste e um circuito, se houver, se move como bloco. A remoção de um extra com série concluída fica bloqueada.
- [ ] **09 · Pular e finalizar parcialmente.** Pule um exercício com séries pendentes. Retome-o, pule novamente e tente finalizar. Cancele a primeira confirmação e confirme na tentativa seguinte. **Esperado:** a navegação automática segue para uma série disponível, a confirmação conta as pendências dos pulados e o histórico mostra o exercício pulado.
- [ ] **10 · Conferir e atualizar a ficha.** Ao reiniciar a ficha dos testes anteriores, verifique os exercícios, a ordem e as metas originais. Faça uma alteração durante a nova sessão e vá até a revisão no resumo. Selecione somente uma mudança e aplique offline. **Esperado:** a ficha original é preservada até a aplicação e incorpora apenas a mudança selecionada.

## Confira os demais fluxos

- [ ] **11 · Fichas, objetivos e arquivo.** Crie outro objetivo com uma ficha do mesmo nome. Renomeie um objetivo, arquive uma ficha já finalizada e abra **Fichas arquivadas** para pré-visualizar e restaurar. **Esperado:** as fichas homônimas abrem em seus respectivos objetivos, o histórico continua acessível e a restaurada ganha “(restaurada)” se o nome estiver ocupado no destino.
- [ ] **12 · Circuito e métodos especiais.** Faça um circuito de duas estações e duas voltas. Teste também um drop set, um rest-pause e uma série super slow. **Esperado:** o circuito segue A/B/A/B, com descanso previsto por volta. Os métodos mostram as etapas, pausas ou cadência configuradas, e o detalhe da sessão reflete o que você executou.
- [ ] **13 · Histórico, gráficos e recordes.** Registre o mesmo exercício em dois dias ou sessões, com cargas diferentes. Compare o detalhe, a evolução e os recordes. **Esperado:** os valores correspondem à execução, e uma série de exercício substituído conta para o substituto.
- [ ] **14 · Botão Voltar e texto grande.** Use o Voltar do Android com teclado aberto, em um seletor de exercícios e durante a edição de uma ficha. Aumente o tamanho do texto no sistema e registre uma série. **Esperado:** o seletor fecha sem aplicar troca, a saída com edições pendentes pede confirmação e os campos e o botão de conclusão continuam acessíveis.

## Registre uma falha

**Item e tela** ____________________  
**Passos para repetir** ____________________  
**O que aconteceu** ____________________  
**Acontece toda vez? Estava em modo avião?** ____________________  
**Captura ou vídeo, se tiver** ____________________
