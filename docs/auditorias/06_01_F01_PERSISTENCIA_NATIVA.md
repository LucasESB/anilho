# F01 · P1 · Persistência nativa de atualização e retomada

## Resumo executivo

O código atual declara versão **0.1.0** e leva o SQLite à **v21**. Existe um APK local **0.1.1**, de `versionCode` **2**, cujo bundle indica um esquema **v12**. É o primeiro candidato para testar uma atualização real, condicionado à verificação da assinatura, à obtenção de um APK v21 compatível e à confirmação da v12 no aparelho. Tipos, exportação Android/iOS e 130 testes de desktop passaram. O F01 segue **aberto para homologação nativa**.

## Infraestrutura e versões

| Item | Evidência |
| --- | --- |
| Código atual | Git `cc9688e` mais testes e documentação desta etapa. `app.json` e `package.json` declaram 0.1.0, Expo SDK 58 e `expo-sqlite` ~58.0.20. `open()` usa `anilho.db`, WAL, chaves estrangeiras e migrações até 21. |
| Identidade | Android `app.anilho.prototype` e iOS `app.anilho.prototype`. A configuração versionada não fixa `versionCode` ou `buildNumber`. |
| Builds | Perfil EAS único `preview`, distribuição interna e APK Android. O README documenta instalação interna iOS em aparelho registrado. Não há diretórios nativos versionados, perfil de loja ou configuração de atualização OTA no projeto. |
| Histórico Git | `657a859` traz apenas o README. `335b7db` introduz o app, a versão 0.1.0, o perfil EAS e o código de migração até v21. Os baselines `1899302` e `dda6354`, as correções de armazenamento entre `cbd9a5f` e `41b1c4f` e o código atual já partem desse esquema. Não há tags locais. O último `origin/main` disponível localmente era `994f5b3`. |
| APK disponível | `dist/Anilho-0.1.1.apk`, ignorado pelo Git, 81.672.550 bytes. SHA-256 `20941EA1B038C246B0247E0508051C770FEB5394616B58DA9BE16B712D5286A9`. Manifesto binário: pacote `app.anilho.prototype`, versão 0.1.1, código 2, minSdk 24 e targetSdk 36. Contém bundle incorporado e biblioteca SQLite nativa. |
| Assinatura do APK local | SHA-256 do certificado extraído do bloco de assinatura v2: `FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C`. A extração identifica o certificado. A verificação da assinatura pelo `apksigner` está pendente. |
| Distribuição | Há evidência da existência do APK 0.1.1. Faltam build ID, commit de origem, histórico autorizado do EAS/loja e comprovante de distribuição ou instalação. O maior `PRAGMA user_version` encontrado como literal no bundle é 12, sem marcas das funcionalidades posteriores buscadas. Confirmar o esquema em execução. Nenhum segundo APK ou IPA foi localizado. |
| Host e aparelhos | Windows, Node 22.21.0, dependências locais e Java 21. ADB, Android SDK, Build Tools, emulador e EAS CLI não foram encontrados no PATH ou nas verificações locais pertinentes. `pnputil` não retornou dispositivos nas classes Android USB e WPD consultadas. Sem alvo Android acessível ou ferramentas de iOS. É possível executar manualmente em celular Android isolado, com os artefatos compatíveis. |

## Estratégia de validação e matriz

Use dois alvos descartáveis independentes, como dois AVDs novos ou dois aparelhos de teste. Reserve um para instalação limpa do destino e outro para instalar a origem e atualizar por cima. Desative a restauração automática de apps no ambiente de teste ou use um ambiente sem conta com backup anterior. Confira o serial e a ausência do pacote antes da primeira instalação. Para repetir variações, use um alvo novo ou um snapshot do AVD criado exclusivamente com dados fictícios. Interrompa se houver instalação ou dados de origem desconhecida. A atualização altera o banco no mesmo sandbox e o app não oferece exportação ou backup próprios.

| Rota | Preparação e resultado esperado | Evidência atual |
| --- | --- | --- |
| Limpa → 21 | Primeira abertura offline sem dados restaurados. Catálogo e fontes locais disponíveis. Cadastrar e executar treino. | Exportação e infraestrutura Node. Abertura instalada pendente. |
| APK 0.1.1, candidato v12 → 21 | Fichas, histórico, rascunho válido e sessão ativa com descanso. Conferir comportamento do modelo inicial em 12→13 e recorte histórico em 13→14. | M12 e F01 v12 em arquivo. Pareamento de APKs e migração nativa pendentes. |
| Protótipo AsyncStorage / 7→10 → 21 | Exercícios/esquema legados, sessão esparsa e descanso quando suportado. Confirmar catálogo, importação única e reabertura. | Casos A03 e cadeia de migrações no adaptador. Nenhum artefato de origem identificado para estas rotas. |
| 13→14 → 21 | Origem com objetivos coincidentes e cópia separada com ficha movida de objetivo após sessão. Comparar objetivo histórico e sequência. | F03 reproduz B04 em arquivo. Sem APK v13 identificado. |
| 15→21, incluindo 15→16 | Ficha arquivada com histórico e ficha ativa em treino. Preservar IDs, posições e descanso. Campos de substituição começam nulos. | M15 e casos F03 no adaptador. Sem APK v15 identificado. |
| 16/17/19→21 | Em cada origem, usar apenas recursos já expostos. Conferir os padrões de pulado, ordem, nota e orientação introduzidos depois. | Casos direcionados em `skip.cjs`. Sem APKs correspondentes identificados. |
| 20→21 | Arquivo, nota, orientação, rascunho, sessão ativa e 120 sessões finalizadas. A sessão legada segue sem referência para atualizar a ficha. | F01 v20 em arquivo, inclusive rollback do DDL. Sem APK v20 identificado. |
| Build atual → build atual de código superior | Exercitar atualização do pacote sem mudança de esquema, incluindo substituídos, extras e pulados. | Complemento em aparelho se houver par v21 assinado. |

**B04.** Em 13→14 a migração atribui `session.objectiveId` pelo objetivo atual da ficha. Se a ficha mudou de “Base” para “Outro” após o treino, o texto histórico permanece “Base”, mas a sequência pode usar a sessão para “Outro” e sugerir ficha diferente. Use um cenário nominal com vínculo estável e um separado com mudança, se a origem permitir. Registre objetivo exibido, vínculo e próxima sugestão de ambos os objetivos. Em origens sem essa operação, preserve a reprodução sintética do F03 como evidência de desktop. B04 permanece aberto com decisão de produto pendente sobre os vínculos históricos incertos. [Auditoria 02](02_BANCO_DE_DADOS.md) · [Acompanhamento F03](06_COBERTURA_E_QUALIDADE_DOS_TESTES.md)

## Obter e conferir os artefatos

1. Guarde o APK local com seu hash. Consulte o histórico de builds da conta Expo autorizada e baixe um APK já pronto pelo link do build, se houver. Anote build ID, perfil, commit, versão, código, distribuição e hash. Se o aplicativo passou por uma loja, use os registros de release para identificar a versão efetivamente distribuída e um canal de teste com assinatura compatível. Um APK assinado pela chave de upload pode ter certificado diferente do pacote servido pela loja.
2. Se faltar o destino, solicite ao responsável um build Android independente de Metro a partir do código atual. Com autorização explícita de build remoto e custos, o comando no checkout de homologação é `eas build --platform android --profile preview`, usando o EAS CLI já disponível. O responsável deve definir um código do destino maior que o de origem e reutilizar a assinatura compatível, sem alterar a configuração de produção. O nome 0.1.0 do código pode ser menor que 0.1.1. Confira o código inteiro dos APKs. Uma alternativa é gerar dois APKs autônomos usando uma chave exclusiva de teste em checkouts isolados, quando houver código das duas origens. Hoje o Git não fornece o código v12 correspondente ao APK local. Esse par alternativo não reproduz a proveniência do APK 0.1.1.
3. Use ferramentas oficiais Android em uma máquina preparada. Compare ambos os APKs com `aapt dump badging origem.apk`, `aapt dump badging destino.apk`, `apksigner verify --print-certs origem.apk` e `apksigner verify --print-certs destino.apk`. Exija o mesmo pacote, assinatura válida, mesmo certificado SHA-256 para este roteiro e código do destino maior. Se houver assinatura incompatível, peça um par compatível. A confirmação visual do nome no celular é insuficiente.
4. Para iOS, peça dois builds internos existentes ou autorizados, com continuidade de identidade e assinatura, instaláveis no aparelho isolado registrado no provisionamento. Registre bundle ID, build numbers, origem e destino. Repita os cenários pelo ícone e atualize pelo link interno sobre a origem no mesmo aparelho. O resultado Android não homologa iOS.

[Distribuição interna Expo](https://docs.expo.dev/build/internal-distribution/) · [Versões de build](https://docs.expo.dev/build-reference/app-versions/) · [Verificação de APK](https://developer.android.com/tools/apksigner) · [ADB](https://developer.android.com/tools/adb)

## Dados sintéticos e inventário

Use o prefixo `F01` nos nomes. Crie dois objetivos, `F01 Base` e `F01 Outro`, e mantenha um terceiro vazio. Crie `F01 A` nos dois primeiros e `F01 Livre` sem objetivo. Use `F01 Remada local` como exercício personalizado e inclua exercícios de catálogo. Confira as opções de cada origem antes de montar a massa. O esquema indica capacidade de armazenamento, e a interface de origem determina o que pode ser cadastrado.

- Prepare uma ficha tradicional com três ocorrências, séries suficientes para concluir, remover e deixar pendentes, descanso de 120 s se disponível, cargas em branco, zero e 20,5 kg em séries distintas. Salve resultados em duas sessões para gerar histórico e recordes. Em outra ficha, inclua drop set, rest-pause com dois blocos, super slow e circuito de duas estações e duas voltas.
- Faça sessões da `F01 Arquivo`, arquive-a quando suportado e confira a prévia. Deixe um rascunho de ficha existente e um de criação, com nome identificável, texto parcial como `20,` e circuito em construção onde o editor permitir. Saia do editor pela opção que guarda o rascunho e confira a retomada antes de atualizar.
- Quando disponíveis, grave uma nota de sessão `F01 observação` e orientação `F01 orientação` na ficha. Em ocorrências diferentes, pule uma com pendências, substitua outra antes de qualquer conclusão e acrescente um extra. Conclua uma série de outro exercício e deixe o treino ativo. Prepare uma rodada com descanso correndo, outra com timer pausado, e uma com pausa curta do rest-pause. Em v12, arquivamento, troca, pulo, ordem, nota e orientação de v15–20 são cenários de destinos/origens posteriores. Use extras e edição de séries apenas se confirmados na interface do APK de origem.
- Para volume manual, registre pelo menos 31 sessões elegíveis ao mesmo filtro e guarde a lista com IDs ou nomes e horários. Verifique primeira página e a página seguinte. O teste Node cobre 120 sessões. Para volume maior em nativo, use automação de interface ou um fixture carregado exclusivamente em um alvo de teste com acesso autorizado ao sandbox. Registre escala e procedimento, diferenciando inserção sintética de sessões criadas pela interface.

Antes e depois, inventarie objetivos, fichas ativas, arquivadas e sem objetivo, ocorrências e métodos, biblioteca local, sessões encerradas, sessões ativas, séries pendentes/concluídas/interrompidas, cargas e metas, rascunhos por escopo, notas, orientações, ordem e identidade efetiva/original das ocorrências. Comece a comparação por um treino antigo, um recente e a sessão ativa. Registre contagens, IDs disponíveis, recordes e próxima sugestão. Para o descanso, anote ID da série ou posição, hora real da captura, estado pausado ou prazo esperado. Se o prazo vencer durante a instalação, espere timer encerrado e série intacta. Repita com uma pausa manual para comparar o valor restante com independência da duração da instalação.

## Checklist de instalação limpa

1. [ ] Em alvo limpo, instale somente o destino pelo arquivo APK ou com `adb -s SERIAL install destino.apk`. Antes de abrir, ative modo avião e desligue Wi‑Fi. Deixe Metro desligado. Abra pelo ícone.
2. [ ] Confira a tela inicial sem fichas e objetivos, títulos em Montserrat, interface em Inter e ausência de tela de erro ou solicitação de servidor. Grave a tela da primeira abertura e procure um exercício existente no catálogo durante a criação da primeira ficha.
3. [ ] Crie o primeiro objetivo e confirme que pode ficar vazio. Crie a ficha `F01 Primeiro treino` com duas séries e descanso. Conclua uma em um toque e confirme a carga, repetições e timer.
4. [ ] Remova o app dos recentes, reabra pelo ícone e retome ainda offline. Confirme a série gravada, o tempo restante e a segunda pendente. Termine o treino, reabra novamente e confira o único registro no Histórico.

## Checklist de atualização

1. [ ] No segundo alvo, confira a ausência do pacote, instale a origem como APK novo e abra pelo ícone. Confirme a versão pelos detalhes do app ou `adb -s SERIAL shell dumpsys package app.anilho.prototype`. Capture dados sintéticos, versão e inventário de origem. Guarde a imagem do AVD se disponível.
2. [ ] Deixe sessão e timer no estado planejado. Copie o APK de destino antes de desligar a rede. Ative modo avião com Wi‑Fi desligado. Abra o APK em Arquivos e confirme **Atualizar**, ou rode `adb -s SERIAL install -r destino.apk`. Se a interface indicar uma instalação separada ou houver erro de versão/assinatura, pare e preserve o alvo. A atualização compatível mantém o armazenamento e pode fechar o processo já aberto.
3. [ ] Confirme a versão instalada. Abra pelo ícone e compare o inventário antes de editar ou finalizar. Retome o treino, confira a série que iniciou o descanso e valide a contagem regressiva ou a pausa. Verifique rascunhos, arquivadas e histórico por mais de uma página, além da ficha sem objetivo e dos nomes repetidos em objetivos diferentes.
4. [ ] Conclua ou finalize o treino parcial uma vez. Reabra offline, confira que existe um único registro correspondente, sem sessão ativa indevida, e que os recordes seguem o exercício efetivo. Para uma sessão criada antes de v21, confira ausência de proposta de atualizar a ficha com referência retroativa.
5. [ ] Repita em alvo independente para o descanso pausado, a variante B04 quando aplicável e o histórico volumoso. Registre as variantes inviáveis por falta de APK ou recurso de origem.

## Checklist de recuperação offline

Use o destino instalado com dados fictícios. Registre a forma de saída em cada execução. **Voltar** sai da tela pelo fluxo normal e pode oferecer guardar rascunho. **Início** envia ao segundo plano e pode manter o processo. **Remover dos recentes** encerra a tarefa e pode ter comportamento distinto conforme o fabricante. **Forçar parada** em Configurações → Apps → Anilhô ou `adb -s SERIAL shell am force-stop app.anilho.prototype` interrompe o processo. No iOS, use o seletor e documente o gesto, sem equipará-lo a um comando Android.

| Cenário | Procedimento e conferência após reabrir pelo ícone em modo avião |
| --- | --- |
| Série confirmada | Conclua uma vez e, depois da atualização visual, force a parada. Confirme exatamente a mesma conclusão e restantes pendentes. |
| Descanso | Envie ao fundo durante a contagem e reabra antes do prazo. Repita com remoção dos recentes e com timer pausado. Prazo absoluto desconta o tempo fora e valor pausado permanece estável. |
| Pausa curta | No rest-pause, complete um bloco intermediário e force a parada imediatamente depois de observar o timer. Use uma pausa suficientemente longa. Confira o bloco confirmado, a etapa seguinte e o tempo restante, ou a disponibilidade da etapa se o prazo tiver vencido. |
| Rascunho | Edite, saia salvando o rascunho, confirme retomada e force a parada. Verifique texto parcial e campos salvos. Repita durante edição sem confirmação e registre qual estado persistiu. Um caractere ainda em edição não é evidência de gravação confirmada. |
| Adicionar e remover séries | Teste separadamente e force a parada após cada confirmação. Confira IDs e ordem quando acessíveis, renumeração, carga em branco/zero e série mínima. O comando temporário Desfazer fica em memória. |
| Substituir e reordenar | Faça e confirme uma ação por rodada. Force a parada. Confira ordem de blocos/estações, novo exercício com cargas limpas, identidade original, demais ocorrências e ficha original. |
| Interromper gravação | Com ADB em alvo isolado, acione uma escrita composta, como remoção com renumeração, e dispare `am force-stop` imediatamente. Repita em dados preparados para cada rodada e anote o intervalo. Estado aceitável é o anterior integral ou o novo integral, sem lacunas, órfãos ou duplicação. Uma parada próxima ao toque não comprova interrupção durante a transação. Marque a janela como indeterminada se não houver instrumentação autorizada do build de teste. |
| Finalização | Confirme a finalização, force a parada no resumo e reabra. Confira uma única entrada no Histórico e ausência de sessão ativa para aquele treino. |

## Integridade e evidências

Faça as verificações SQL apenas se houver acesso autorizado à cópia do banco **sintético**. Um APK distribuído costuma restringir acesso ao sandbox. Nesse caso, registre “SQL indisponível” e faça a comparação pela interface. Em variante de laboratório depurável com bundle incorporado e persistência equivalente, `adb -s SERIAL shell run-as PACOTE_TESTE ls -R files` pode localizar o banco. Pare o processo de teste antes da captura, preserve `anilho.db` junto do `anilho.db-wal` e `anilho.db-shm` quando existirem, no mesmo diretório de cada cópia. Use extração binária com `adb exec-out run-as PACOTE_TESTE cat CAMINHO` e redirecionamento binário, por exemplo em PowerShell 7.4 ou superior. Confirme o serial, pacote e caminho a cada captura. Consultar só o arquivo principal pode omitir transações confirmadas no WAL. Rode as consultas em uma cópia de trabalho fora do aparelho.

```sql
PRAGMA user_version;
PRAGMA integrity_check;
PRAGMA foreign_key_check;
SELECT count(*) AS sessoes_ativas FROM session WHERE endedAt IS NULL;
SELECT id, planId, startedAt, endedAt FROM session ORDER BY id;
SELECT sessionId, position, id, libraryId FROM session_exercise ORDER BY sessionId, position;
SELECT id, sessionId, exercise, number, grams, reps, completedAt FROM session_set ORDER BY id;
SELECT sessionId, source, endsAt, pausedMs FROM rest ORDER BY sessionId;
```

Adapte as colunas às versões. Esperado no destino: v21, `ok`, nenhuma violação e uma ativa durante a retomada ou zero após a finalização. Compare contagens e IDs em cada tabela de domínio e escopo de rascunho, incluindo métodos e circuitos. Confira que posições referenciadas por séries e estações pertencem à entidade correspondente, e que o timer aponta para a série esperada da sessão ativa. Verifique por consulta adicional os vínculos sem FK declarada, como `session.planId`, `session.objectiveId` e referências da ficha em `plan_baseline`. Compare com a origem antes de atribuir uma divergência à migração. A sessão preserva seu snapshot histórico mesmo se a ficha ou o objetivo mudar. Registre remoções esperadas do modelo original em 12→13 ou linhas de catálogo sem uso em 9→10 à parte das perdas de dados.

Use uma linha por execução com data/hora e fuso, caso, aparelho/OS, serial de laboratório, build ID/commit, versão, código, hash do binário, versão do banco ou indisponibilidade, tipo de saída, passos, antes/depois, resultado e links para vídeo/capturas. Registre duração da instalação, horário das duas leituras do timer e captura do modo avião. Para falhas, salve a mensagem exata, passos mínimos e estado ao reabrir. Mantenha o banco de teste para diagnóstico e proponha qualquer correção em etapa separada.

## Testes automatizados e resultados

`tests/sqlite.cjs` transpila o código real de persistência e substitui Expo SQLite por `node:sqlite` e AsyncStorage por fixture. `skip.cjs` cobre snapshots de migrações, B01/B02, A02/A03 e regras de treino. `regression.cjs` cobre M12/M15 em arquivo, falhas antes/depois de commit, hidratação, rascunhos e histórico. `Operations` restringe repetição a leituras e separa o recarregamento de uma escrita já confirmada. A validação de `persisted.ts` protege rascunhos, referência da ficha e importação legada. Ainda faltava combinar rascunho válido com histórico paginado, descanso com prazo absoluto, verificação de identidade e a etapa final do esquema.

Os dois casos F01 criam v12 e v20 pelo migrador em arquivo isolado, inserem 120 sessões encerradas e uma ativa, com rascunho parcial e descanso correndo. Comparam IDs, valores, rascunho serializado, quatro páginas de histórico, prazo e pragmas em duas aberturas no destino. Em v20 incluem arquivada, nota, orientação e rollback antes do commit de 20→21, verificando ausência da tabela e dos gatilhos após revertê-lo. Validam que não há referência de plano criada retroativamente. Os casos existentes cobrem também pausa manual. A injeção de falha ocorre no adaptador de desktop.

| Comando | Resultado |
| --- | --- |
| `npm run typecheck` | Passou. |
| `node --test tests/skip.cjs tests/regression.cjs` | 130 passaram, 0 falharam. |
| `npx --no-install expo export --platform all --output-dir .expo-export` | Passou, bundles Android e iOS e fontes locais exportados. Uso do Expo local para evitar instalação de dependências. |

## Pendências e parecer

Falta confirmar a proveniência e a versão SQLite do APK candidato, obter um destino compatível e colher evidência de instalação limpa, atualização preservando dados, retomada offline, recuperação após interrupção e integridade quando acessível. O teste em SQLite de desktop e a exportação cobrem lógica e empacotamento. A ponte SQLite nativa, o instalador, o ciclo de vida, a seleção de fontes em aparelho e a persistência offline em build instalado seguem sem evidência de execução nesta rodada. Nenhum novo defeito de persistência foi demonstrado e B04 segue registrado separadamente. **F01 permanece aberto.**
