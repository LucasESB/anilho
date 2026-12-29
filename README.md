# Anilhô

App móvel em Expo e TypeScript. O app começa sem objetivos ou fichas cadastrados. As fichas e o histórico ficam no aparelho via SQLite.

## Instalar o build de teste

O perfil EAS `preview` usa o `app.json` existente e gera um APK de distribuição interna no Android. O app abre pelo próprio ícone e roda sem Metro.

Com Node.js 22.21 ou mais recente, rode na raiz do projeto:

```sh
npm ci
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

Na primeira execução, vincule o projeto à conta Expo responsável e configure a assinatura Android quando o CLI solicitar. Depois do build, abra o link do EAS no celular, toque em **Install**, baixe e abra o APK. Se o Android pedir, autorize a instalação pela origem usada para abrir o arquivo. Instale com conexão e deixe o app fechado até ativar o modo avião.

Para iPhone, registre o aparelho com `npx eas-cli@latest device:create` e gere o build com `npx eas-cli@latest build --platform ios --profile preview`. A distribuição interna exige uma conta Apple Developer e um perfil de provisionamento que inclua o aparelho. Use **Install** no link do build no iPhone registrado. [Distribuição interna no Expo](https://docs.expo.dev/build/internal-distribution/)

## Roteiro no celular

1. **Primeira abertura.** Em uma instalação limpa, ative o modo avião, confira que o Wi-Fi está desligado e abra o Anilhô pelo ícone. Verifique se **Minhas fichas** abre sem objetivos nem fichas. Crie o objetivo **Hipertrofia** e confira que está vazio. Mantenha o modo avião até o fim.
2. **Cadastro.** Em **Hipertrofia**, toque em **Criar ficha**. Nomeie a ficha **Teste offline**, adicione um exercício simples com duas séries de **20 kg × 8 rep.** e configure **90 s** de descanso. Toque em **Salvar ficha** e confira se ela aparece no objetivo.
3. **Um toque.** Abra a ficha e toque em **Iniciar Teste offline**. Com carga e repetições preenchidas, toque uma vez em **Concluir série**. Confira que só a primeira série foi concluída com os valores esperados e que o descanso começou.
4. **Retomada.** Enquanto o descanso estiver contando, feche o app pelo seletor e reabra antes dos 90 segundos. Toque em **Retomar treino**. Confira que a primeira série segue concluída, a segunda está pendente e o tempo restante desconta o período em que o app ficou fechado.
5. **Histórico.** Termine a segunda série e toque em **Finalizar treino**. Volte a **Minhas fichas**, abra **Histórico** e confira no registro de **Teste offline** as duas séries, as cargas e as repetições. Feche e reabra o app ainda em modo avião e confirme que o registro continua disponível.

A instalação e todos os passos do roteiro dependem de um aparelho com o build instalado.

## Desenvolvimento e verificação local

```sh
npm ci
npm run check
```

`npm run check` verifica os tipos e roda os testes Node e Jest. Antes de publicar, rode `npm run check:release` para verificar também o empacotamento dos bundles de Android e iOS. Consulte os comandos de teste isolado e os filtros no [AGENTS.md](AGENTS.md#comandos-na-raiz).

Para desenvolver com o Expo Go compatível com o SDK 58, use `npm start` e escaneie o QR code com o celular na mesma rede. [Guia do Expo Go](https://docs.expo.dev/get-started/start-developing/)
