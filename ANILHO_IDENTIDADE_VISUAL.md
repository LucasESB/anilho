# Anilhô — Manual de identidade visual e Design System

| Informação | Definição |
| --- | --- |
| Marca | Anilhô |
| Assinatura gráfica | `anilhô.` |
| Slogan | **Menos cliques. Mais treino.** |
| Versão | 2.0 — revisão da direção visual azul; substitui a versão 1.0 |
| Data | 12/12/2026 |
| Plataformas | Android e iOS |
| Referência | Brand board azul elétrico, preto, cinza e branco enviado pelo usuário; tipografia Montserrat |
| Tema principal | Escuro (dark), com alto contraste |
| Público | Praticantes de musculação, iniciantes e experientes |

> **Regra central:** a identidade visual deve transmitir força, energia e velocidade sem tornar a interface pesada. A complexidade deve estar no treino, não no aplicativo.
>
> Este manual transforma a proposta visual escolhida em especificações para desenvolvimento. Os quatro códigos HEX e a indicação Montserrat constam expressamente no brand board enviado pelo usuário. Os demais tokens, a fonte complementar Inter, as medidas, os componentes e os fluxos são especificações propostas para implementação, não propriedades extraídas de um arquivo vetorial original. A arte escolhida é uma referência conceitual rasterizada; as versões finais de produção da marca ainda deverão ser desenhadas e validadas.

## 1. Estratégia da marca

### 1.1 Posicionamento

O Anilhô é um gerenciador de treinos de musculação que permite criar, organizar, duplicar e executar treinos, editar cargas, registrar séries e repetições e acompanhar a própria evolução. Deve atender a diferentes objetivos, como força, hipertrofia e potência, sem obrigar o usuário a seguir uma metodologia específica.

### 1.2 Personalidade

- **Esportiva:** composição firme, sensação de movimento e referências à musculação.
- **Premium e tecnológica:** azul elétrico como assinatura, precisão visual e destaque das ações importantes.
- **Prática:** informações escaneáveis, botões claros e interações diretas.
- **Moderna:** superfícies limpas, hierarquia tipográfica e iconografia consistente.
- **Acessível:** linguagem brasileira, sem excesso de jargões e sem restringir o público a atletas avançados.

### 1.3 Princípios de produto e interface

1. **Menos cliques:** ações frequentes devem estar disponíveis na tela de contexto.
2. **Olhar rápido:** carga, repetições, séries e descanso devem ser identificáveis em poucos segundos.
3. **Uso com uma mão:** ações recorrentes devem ficar próximas à região inferior da tela, respeitando as áreas seguras.
4. **Sem perda de progresso:** registrar uma série não deve depender da conclusão do treino; o estado deve ser preservado localmente.
5. **Esporte sem excesso:** efeitos metálicos, neon e texturas da marca ficam principalmente nas peças institucionais, não na interface operacional.
6. **Consistência:** o mesmo componente deve manter aparência e comportamento equivalentes em todas as telas.

## 2. Identidade cromática

### 2.1 Paleta principal — tema escuro

Usar os códigos HEX abaixo como fonte de verdade do produto. A paleta da referência é **azul `#3B82F6`, cinza `#A1A1AA`, preto `#09090B` e branco `#FFFFFF`**. Estes valores são os rótulos explícitos do brand board, não amostras de pixels iluminados. Os demais tons são extensões funcionais para o tema escuro.

| Token | HEX | Uso |
| --- | --- | --- |
| `brand.primary` | `#3B82F6` | Azul Anilhô; CTA principal, seleção e destaques |
| `brand.light` | `#60A5FA` | Links, rótulos de seleção e destaques em superfícies escuras |
| `brand.pressed` | `#3779E6` | Fundo de botão primário pressionado |
| `brand.hover` | `#5595FA` | Hover em plataformas que ofereçam ponteiro |
| `brand.subtle` | `#172A46` | Fundo suave para seleção e badges de marca |
| `bg.canvas` | `#09090B` | Fundo principal do aplicativo |
| `bg.surface` | `#18181B` | Cards, listas, campos e navegação |
| `bg.raised` | `#232329` | Modais, menus, superfícies elevadas |
| `bg.pressed` | `#303038` | Feedback de pressão em superfícies neutras |
| `border.subtle` | `#34343C` | Divisores decorativos e separação de cards |
| `border.control` | `#71717A` | Contornos essenciais de campos e controles |
| `text.primary` | `#FFFFFF` | Títulos, texto principal e valores |
| `text.secondary` | `#A1A1AA` | Metadados, descrições e instruções |
| `text.disabled` | `#777780` | Conteúdo de controles realmente desabilitados |
| `text.onBrand` | `#09090B` | Texto e ícones sobre o azul principal |
| `overlay.scrim` | `#00000099` | Escurecimento de fundo de modal (RGBA 60%) |

`border.subtle` não é suficiente para indicar sozinho o limite de um controle essencial. Nesses casos, usar `border.control` ou outro indicador com contraste adequado.

### 2.2 Cores semânticas

| Estado | Primeiro plano | Fundo suave | Uso |
| --- | --- | --- | --- |
| Sucesso | `#4ADE80` | `#153526` | Série concluída, sincronização, treino salvo |
| Erro | `#FF667A` | `#3B1D27` | Erro de formulário, ação destrutiva |
| Aviso | `#FBBF24` | `#362B15` | Atenção, falha recuperável ou situação que exige revisão |
| Informação | `#60A5FA` | `#1C3048` | Dicas, mensagens informativas |
| Neutro | `#A1A1AA` | `#232329` | Estado padrão, exercício ainda não iniciado |

A cor de marca representa ação e destaque. Reservar verde para confirmações e vermelho para erros; manter o significado semântico. Todo estado importante deve ter também texto, ícone ou outro sinal não dependente da cor.

### 2.3 Tipos de treino

| Objetivo | Texto/ícone | Fundo de badge | Ícone sugerido |
| --- | --- | --- | --- |
| Força | `#67E8F9` | `#12313A` | `Dumbbell` |
| Hipertrofia | `#C4B5FD` | `#302640` | `TrendingUp` |
| Potência | `#FBBF24` | `#362B15` | `Zap` |
| Outros / personalizado | `#A1A1AA` | `#232329` | `Tag` |

Exibir sempre o nome da categoria. Essas cores são classificatórias, não substituem as cores de estado.

### 2.4 Proporção e aplicação

Como referência de composição, manter aproximadamente 70% de fundos escuros, 20% de superfícies neutras e até 10% de acentos cromáticos. Não é uma quota obrigatória por tela. Evitar listas de cards inteiramente azuis e botões concorrentes de mesma ênfase.

- Gradiente institucional opcional: `#1D4ED8` → `#60A5FA`, para iluminação azul controlada. Permitido em banners, splash ou materiais promocionais; não usar como fundo padrão de botões.
- Textura de ferro, brilho metálico, reflexos e iluminação azul: permitidos no branding, desde que não prejudiquem legibilidade.
- Interface operacional: cores sólidas, sem glow permanente, sem textura atrás de textos e sem excesso de sombras.
- O tema escuro é o padrão da versão inicial. Tema claro completo não é obrigatório; se implementado, deve ter tokens próprios, não inversão automática. Como ponto de partida: fundo `#FFFFFF`, superfície `#F4F4F5`, texto `#18181B` e azul escuro `#1D4ED8` para texto/link sobre branco; validar todos os pares antes de liberar.

### 2.5 Contraste e acessibilidade

O azul oficial não oferece contraste de 4,5:1 com texto branco. Por isso o CTA usa conteúdo quase preto; para links e rótulos azuis em superfícies elevadas, usar `brand.light`. Não clarear a cor do texto com opacidade.

Usar WCAG 2.2 AA como referência de contraste para a interface, além das práticas nativas de Android/iOS. Alvo de 4,5:1 para texto comum; 3:1 para texto grande conforme definição WCAG e para componentes/indicadores essenciais.

| Primeiro plano | Fundo | Contraste aproximado | Decisão |
| --- | --- | --- | --- |
| `#09090B` | `#3B82F6` | 5,41:1 | Usar em CTA primário |
| `#FFFFFF` | `#3B82F6` | 3,68:1 | Não usar como texto comum no CTA; preferir conteúdo escuro |
| `#09090B` | `#3779E6` | 4,77:1 | Conteúdo do CTA pressionado |
| `#FFFFFF` | `#09090B` | 19,90:1 | Texto principal |
| `#A1A1AA` | `#18181B` | 6,91:1 | Texto secundário |
| `#3B82F6` | `#232329` | 4,25:1 | Indicadores e bordas, não texto comum |
| `#60A5FA` | `#232329` | 6,15:1 | Links e rótulos em superfície elevada |
| `#60A5FA` | `#172A46` | 5,67:1 | Texto de seleção sobre fundo suave |
| `#71717A` | `#18181B` | 3,67:1 | Contorno de controle |
| `#1D4ED8` | `#FFFFFF` | 6,70:1 | Texto azul em fundo branco (tema claro futuro) |

Valores calculados para cores sólidas; transparência, composição, imagens e estados reais precisam ser reavaliados na implementação. Não usar `text.disabled` como substituto de texto secundário.

## 3. Tipografia

### 3.1 Famílias oficiais propostas

| Família | Pesos | Aplicação |
| --- | --- | --- |
| **Montserrat** | 600, 700, 800 | Títulos, títulos de seção, chamadas esportivas e números de destaque não operacionais |
| **Inter** | 400, 500, 600, 700 | Texto, formulários, navegação, botões, tabelas e números de treino |
| Montserrat Italic | 500, 600 | Slogan e peças promocionais; não usar como padrão da interface |

A Montserrat, indicada no brand board, fornece a geometria moderna e refinada dos títulos e da comunicação de marca. A Inter é proposta como fonte complementar para leitura de dados e controles. O slogan institucional pode usar Montserrat Medium Italic (500), em cinza claro ou branco conforme o fundo. A assinatura `anilhô.` deve ser uma arte customizada baseada na referência, **não** uma palavra digitada com uma das fontes da interface.

Incluir as fontes localmente no aplicativo e usar arquivos licenciados oficialmente; manter as respectivas licenças no repositório. Fallback: fonte de sistema sem serifa (SF Pro no iOS via fonte do sistema, Roboto no Android quando disponível). Verificar acentos, cedilha e algarismos em todas as variantes.

### 3.2 Escala tipográfica

As medidas são unidades lógicas (sp no Android; pt com escalonamento no iOS). A altura de linha é um valor base aproximado e deve acompanhar o ajuste de tamanho do usuário.

| Token | Fonte | Peso | Tamanho / linha | Uso |
| --- | --- | --- | --- | --- |
| `display` | Montserrat | 800 | 40 / 44 | Onboarding, destaque institucional |
| `h1` | Montserrat | 700 | 32 / 36 | Título de tela |
| `h2` | Montserrat | 700 | 26 / 30 | Título de seção |
| `h3` | Montserrat | 600 | 22 / 26 | Título de card/detalhe |
| `body.large` | Inter | 400 | 18 / 26 | Texto de leitura ampliada |
| `body` | Inter | 400 | 16 / 24 | Texto padrão |
| `body.small` | Inter | 400 | 14 / 20 | Metadados e descrições |
| `label` | Inter | 600 | 14 / 20 | Rótulos de campos |
| `button` | Inter | 600 | 16 / 20 | Botões |
| `caption` | Inter | 500 | 12 / 16 | Badges e navegação (não usar para instrução crítica) |
| `metric.large` | Inter | 700 | 40 / 44 | Carga em destaque, cronômetro |
| `metric` | Inter | 600 | 20 / 26 | Carga, repetições, resultados |
| `metric.table` | Inter | 600 | 16 / 22 | Dados da tabela de séries |

### 3.3 Regras

- Preferir caixa de sentença: “Novo treino”, não “NOVO TREINO”. Caixa alta apenas em badges curtos ou peças de marca, quando realmente necessária.
- Usar algarismos tabulares (`tnum` quando suportado) em cargas, repetições, tempos e tabelas para evitar saltos de largura durante atualização.
- No português do Brasil, usar exemplos como `72,5 kg`, `12 reps` e `01:30`; manter rótulos de unidade acessíveis e visíveis.
- Não usar fonte abaixo de 12 em conteúdo relevante. Permitir quebra de linha e respeitar o tamanho de texto configurado pelo usuário.
- Evitar textos inclinados, condensados em excesso ou com letras espaçadas em informações operacionais.

## 4. Sistema de layout

### 4.1 Espaçamento e grid

Escala baseada em 4 unidades lógicas. Medidas de layout: dp Android, pt iOS (ou equivalentes independentes de densidade no framework escolhido).

| Token | Valor | Uso |
| --- | ---: | --- |
| `space.1` | 4 | Microespaçamento |
| `space.2` | 8 | Ícone + texto, elementos relacionados |
| `space.3` | 12 | Padding compacto |
| `space.4` | 16 | Margem lateral padrão, padding de card |
| `space.5` | 20 | Separação média |
| `space.6` | 24 | Separação de seções |
| `space.8` | 32 | Seções grandes |
| `space.10` | 40 | Composição especial |
| `space.12` | 48 | Espaçamento institucional |

- Margens de tela: 16 em celulares; 24 em telas largas, conforme espaço.
- Grid de 4 colunas em celular, gutter 12; em telas largas, adaptar para 8 colunas quando útil.
- Cards em lista: distância de 12; seções: 24.
- Respeitar safe areas, teclado e navegação do sistema. Não fixar alturas que cortem textos ampliados.
- Evitar rolagem horizontal de conteúdo principal; tabelas de treino devem se adaptar ou empilhar valores em telas pequenas.

### 4.2 Bordas, elevação e áreas de toque

| Token | Valor | Uso |
| --- | ---: | --- |
| `radius.sm` | 8 | Badges, controles pequenos |
| `radius.md` | 12 | Botões e campos |
| `radius.lg` | 16 | Cards e painéis |
| `radius.xl` | 24 | Modais inferiores |
| `radius.full` | 999 | Chips e indicadores circulares |
| `stroke.default` | 1 | Divisor/borda |
| `stroke.focus` | 2 | Foco e seleção |
| `touch.min` | 48 × 48 | Área interativa mínima adotada pelo produto |
| `touch.comfort` | 56 × 56 | Ações recorrentes durante o treino |

Preferir diferenciação por superfície e borda. Sombras leves apenas em elementos realmente elevados (exemplo: preto 30%, blur 16, deslocamento Y 4). Botões e cards comuns não precisam de sombra. A área de toque pode ser maior que a forma visível de ícones ou chips.

## 5. Logotipo e aplicações da marca

### 5.1 Elementos do brand board aprovado

Preservar os seguintes elementos como DNA visual:

- Wordmark `anilhô.` em minúsculas, geométrico, robusto, de orientação vertical (sem inclinação esportiva), com curvas suaves e letras customizadas.
- Versão escura: letras `anilh` brancas, letra `ô` formada por anilha azul circular vista de frente, circunflexo azul em formato de chevron ascendente e ponto final azul.
- A anilha possui abertura central circular e três recortes periféricos estilizados. O chevron fica separado da anilha e representa progressão; não substituí-lo por uma seta com haste.
- Versão clara: letras `anilh` e ponto final pretos; anilha e circunflexo azuis, com vazados adaptados ao fundo claro.
- Ícone do app: anilha frontal **branca**, com recortes escuros, chevron azul acima, sobre fundo quase preto. O contorno azul luminoso e o acabamento metálico aparecem na apresentação conceitual; a variante funcional deve privilegiar geometria plana e leitura em tamanhos pequenos.
- Slogan: “Menos cliques. Mais treino.”, em cinza claro, itálico, centralizado abaixo do wordmark. Os traços azuis laterais são opcionais e reservados à composição institucional ampla.
- A fotografia de anilha, texturas e iluminação azul do brand board são elementos de cenário promocional, não partes do logotipo.

A grafia textual é **Anilhô**. O ponto é um elemento da assinatura gráfica; não precisa aparecer em frases, nomes de telas, metadados de loja ou textos corridos. Não remover o circunflexo em texto comum.

### 5.2 Variantes a produzir

| Variante | Composição | Uso |
| --- | --- | --- |
| Institucional completa | Wordmark horizontal + slogan cinza itálico; traços azuis laterais opcionais | Campanhas, apresentação, banners amplos |
| Primária horizontal escura | Letras brancas, `ô` e ponto azuis, sem slogan | Site escuro, onboarding amplo, documentos escuros |
| Primária horizontal clara | Letras e ponto pretos, `ô` azul, sem slogan | Site claro, documentos, materiais impressos |
| Wordmark compacto | Mesma assinatura horizontal, anilha com detalhes reduzidos | Cabeçalho, espaços horizontais pequenos |
| Símbolo compacto | Anilha branca com abertura e recortes escuros + chevron azul; adaptar vazados ao fundo | Avatar, marca reduzida, pequenos espaços |
| Ícone de aplicativo | Símbolo compacto centralizado sobre fundo `#09090B`, sem letras ou slogan | Android/iOS e atalhos |
| Monocromática positiva | Todos os elementos em preto/grafite, vazados transparentes | Impressão ou fundos claros |
| Monocromática negativa | Todos os elementos em branco, vazados transparentes | Fundos escuros, uso de uma cor |
| Notificação Android | Silhueta branca simplificada da anilha e chevron, com transparência | Ícone pequeno de notificação, quando aplicável |

As variantes escura, clara e o conceito do ícone aparecem na referência; as versões planas, compactas e monocromáticas são derivações propostas, não arquivos finais já existentes. O desenho vetorial deve reduzir detalhes 3D e reflexos para tamanhos pequenos e garantir que o símbolo seja distinguível sem o slogan.

### 5.3 Área de proteção e tamanho mínimo

Definir `x` como a altura da letra minúscula `a` do wordmark. Manter pelo menos `0,5x` livre ao redor do conjunto, inclusive entre a borda e elementos externos. Para o símbolo isolado, reservar no layout pelo menos 12,5% da largura de cada lado. As margens internas de ícones de plataforma seguem o template nativo.

| Variante | Mínimo sugerido em tela |
| --- | --- |
| Institucional com slogan | 280 de largura; remover slogan se ilegível |
| Primária horizontal | 160 de largura |
| Wordmark compacto | 100 de largura |
| Símbolo simplificado | 24 × 24 visuais (área de toque ≥ 48 quando interativo) |

Medidas iniciais em unidades lógicas, sujeitas a revisão após desenhar e testar as versões vetoriais. Nunca comprimir ou deformar a marca para caber; trocar de variante.

### 5.4 Aplicação por cenário

| Cenário | Variante e tratamento |
| --- | --- |
| Splash screen | Fundo `#09090B`; símbolo simplificado centralizado, cerca de 96–120. Wordmark opcional em transição posterior; respeitar splash nativa e não atrasar a abertura artificialmente. |
| Onboarding | Marca primária ou institucional em área ampla, slogan abaixo; textura discreta opcional, sem competir com CTA. |
| Login/cadastro, se houver | Wordmark horizontal, sem excesso de efeitos, largura aproximada de 160–200. |
| Início do app | Wordmark compacto opcional, cerca de 100–128, alinhado ao grid. |
| Treino ativo | Preferir título funcional e cronômetro; não ocupar espaço útil com logo grande. Símbolo opcional apenas se não competir com controles. |
| Telas internas | Usar título da tela em vez de repetir o logo; nenhuma marca d’água atrás de dados. |
| Ícone do aplicativo | Anilha branca simplificada e chevron azul; fundo escuro sólido. Sem letras, slogan, wordmark inteiro, borda neon espessa ou detalhes metálicos pequenos. |
| Notificações | Símbolo simplificado conforme plataforma; Android usa ícone pequeno monocromático adequado ao sistema. |
| Avatar e redes sociais | Símbolo compacto centralizado; testar recorte circular. |
| Site e landing page | Primária no cabeçalho; institucional com slogan em hero ou campanha. |
| Compartilhamento de resultados | Wordmark pequeno em rodapé/canto, com área de proteção; dados do treino são protagonistas. |
| Fundo escuro uniforme | Versão com letras brancas, anilha/circunflexo e ponto azuis. |
| Fundo claro | Variante com letras e ponto pretos e anilha/circunflexo azuis; se a área for reduzida, monocromática escura. |
| Fundo azul | Variante monocromática escura, sem detalhes azuis que desapareçam; não usar lettering branco pequeno. |
| Fotografia ou fundo complexo | Usar área sólida escura ou clara atrás da marca; não posicionar sobre textura ruidosa. |
| Impressão de uma cor | Variante positiva/negativa vetorial, sem gradiente, reflexo ou sombra. |
| Parcerias e co-branding | Respeitar proteção, equilibrar tamanho óptico e separar marcas por espaço/divisor; não fundir os logotipos. |

### 5.5 Usos incorretos

Não alterar proporções, orientação vertical das letras, geometria frontal da anilha, circunflexo ou ponto da assinatura; não trocar o azul por cores de categorias; não recriar com fonte comum; não acrescentar contornos, sombras ou efeitos não aprovados; não girar o conjunto; não usar o arquivo institucional completo como ícone; não cortar a anilha; não inserir slogan dentro de ícone pequeno; não utilizar o logo como botão genérico de voltar, confirmar ou excluir.

### 5.6 Exportação e organização dos ativos

- Fonte de verdade: SVG vetorial editável das versões planas (paths para lettering e símbolo); conservar também o arquivo de criação editável. Arte institucional 3D pode permanecer em raster de alta resolução.
- PNG com fundo transparente para integrações que não aceitem SVG; exportar densidades necessárias ao framework.
- iOS: preparar arte quadrada master de 1024 × 1024, sem cantos arredondados incorporados; seguir o pipeline de ícones do SDK e as aparências suportadas. Para exportação PNG convencional de loja, usar fundo opaco.
- Android: preparar ícone adaptativo com camadas de fundo e primeiro plano em canvas de 108 × 108 dp, com detalhes essenciais dentro da região central segura de 66 × 66 dp; testar máscaras; incluir camada monocromática quando suportada. Exportar também arte de listagem 512 × 512 conforme exigências da loja no momento da publicação.
- Não desenhar cantos de ícone do sistema manualmente; usar máscara nativa. Testar ícones em tamanhos pequenos e em diferentes aparências do sistema.

```text
assets/brand/
  anilho-reference.png
  anilho-logo-institutional.png
  anilho-logo-horizontal-dark.svg       # para fundo escuro
  anilho-logo-horizontal-light.svg      # para fundo claro
  anilho-wordmark-dark.svg
  anilho-wordmark-light.svg
  anilho-symbol.svg
  anilho-mono-positive.svg
  anilho-mono-negative.svg
  app-icon-master.png
  android-icon-foreground.svg
  android-icon-background.svg
  android-icon-monochrome.svg
  notification-icon.svg
```

A estrutura é proposta; somente a imagem de referência acompanha este manual. Não fazer recortes da arte conceitual e tratá-los como master de produção sem redesenho e revisão.

## 6. Iconografia

Adotar uma biblioteca única de ícones lineares, preferencialmente **Lucide** (ou equivalente com a mesma linguagem visual se o framework exigir). Não misturar conjuntos com traços e proporções distintos.

- Tamanho padrão: 24; compacto: 16–20; destaque: 32.
- Traço: 2 unidades no grid de 24, terminais e junções arredondados.
- Cor padrão: `text.secondary`; ações selecionadas: `brand.light` para texto/ícone; `brand.primary` para indicadores; sobre botão azul: `text.onBrand`.
- Ícones de ações destrutivas: `error`; de sucesso: `success` com rótulo quando necessário.
- Ícones sozinhos devem ter nome acessível e área de toque mínima de 48. Usar rótulo visível nas ações menos óbvias.
- Não usar emojis como substitutos de ícones operacionais, nem transformar o símbolo da marca em padrão de iconografia.

| Função | Ícone sugerido |
| --- | --- |
| Início | `House` |
| Treinos | `Dumbbell` |
| Evolução | `ChartNoAxesCombined` |
| Perfil | `UserRound` |
| Novo treino/série | `Plus` |
| Editar | `Pencil` |
| Duplicar | `Copy` |
| Excluir | `Trash2` |
| Iniciar | `Play` |
| Pausar | `Pause` |
| Concluir série | `Check` |
| Descanso | `Timer` |
| Histórico | `History` |
| Reordenar | `GripVertical` |
| Buscar | `Search` |
| Mais ações | `Ellipsis` |
| Voltar | `ChevronLeft` ou ícone nativo equivalente |
| Expandir | `ChevronDown` |
| Ajustar carga | `Minus` / `Plus` |
| Aviso/erro | `TriangleAlert` / `CircleAlert` |
| Sincronização pendente | `CloudUpload` ou ícone equivalente com texto |

Os nomes são referências ao catálogo; conferir o identificador no pacote escolhido antes de implementar.

## 7. Componentes de interface

### 7.1 Botões

Altura base 52, mínimo interativo 48; no treino ativo, preferir 56. Raio 12; padding horizontal 16–20; ícone 20, gap 8, texto Inter 600 16/20. Botões podem crescer verticalmente com textos ampliados. Em geral, uma ação primária dominante por região.

| Variante | Fundo | Texto/ícone | Borda | Aplicação |
| --- | --- | --- | --- | --- |
| Primário | `#3B82F6` | `#09090B` | Nenhuma | Iniciar treino, salvar, finalizar |
| Secundário | `#232329` | `#FFFFFF` | `#71717A` quando necessária | Duplicar, ações alternativas |
| Outline de marca | Transparente | `#60A5FA` | `#3B82F6` | Adicionar exercício, alternativa de marca |
| Terciário/ghost | Transparente | `#60A5FA` ou `#FFFFFF` | Nenhuma | Ver detalhes, cancelar, ações de menor peso |
| Destrutivo | `#FF667A` | `#09090B` | Nenhuma | Confirmar exclusão |
| Desabilitado | `#232329` | `#777780` | Sem ênfase | Ação indisponível, sem resposta ao toque |
| Botão de ícone | `#18181B` ou transparente | `#FFFFFF` | Conforme contexto | Editar, mais ações, +/- |

Estados:

- Pressionado: primário `#3779E6`; neutro `#303038`; destrutivo pode usar `#F05267` com texto escuro.
- Hover, se suportado: primário `#5595FA`; neutro `#303038`.
- Foco por teclado: anel externo de 2 em azul, ou branco quando o fundo já for azul, com afastamento de 2 e contraste adequado.
- Carregando: spinner na cor do conteúdo, rótulo de progresso e largura preservada; impedir acionamento repetido.
- Botão com ação indisponível: explicar a condição quando não for evidente; não usar opacidade arbitrária sobre todo o componente.

Rótulos devem expressar o resultado: “Salvar treino”, “Duplicar treino”, “Adicionar série”, “Finalizar treino”. Evitar “OK” e “Sim” quando houver ação mais específica. Não utilizar confirmação em ações rotineiras reversíveis.

### 7.2 Campos de formulário e entrada numérica

| Propriedade | Especificação |
| --- | --- |
| Altura base | 52 (56 para edição de carga/repetições em treino ativo) |
| Fundo | `bg.surface` |
| Borda | `border.control`, 1 |
| Raio | 12 |
| Padding | 16 horizontal |
| Rótulo | Inter 600, 14, fora do campo |
| Texto | Inter 400, 16, `text.primary` |
| Placeholder | `text.secondary`, sem substituir rótulo |
| Foco | Borda `brand.primary`, 2 |
| Erro | Borda `#FF667A`, mensagem textual abaixo |
| Somente leitura | Superfície neutra, valor legível, indicação de não editável |
| Desabilitado | Sem interação; aparência neutra e estado acessível |

- Teclado numérico adequado: decimal para carga, inteiro para repetições e séries. Aceitar separador decimal local; normalizar armazenamento sem alterar o valor digitado.
- Carga: valor grande, unidade `kg` visível, permitir digitação direta e botões −/+ de 48 ou 56. Incremento inicial proposto de 2,5 kg, configurável por exercício/usuário; não impedir outras cargas válidas.
- Repetições: incremento de 1 por toque, digitação direta; validar números conforme a modalidade do exercício.
- Não depender de deslizar para editar; disponibilizar ação visível. Evitar abrir nova tela apenas para alterar uma carga.
- Erro junto do campo, preservando valores; exemplo: “Informe uma carga válida.”

### 7.3 Cards

Fundo `bg.surface`, raio 16, padding 16, borda decorativa `border.subtle` opcional, sem sombra padrão.

| Tipo | Conteúdo e hierarquia |
| --- | --- |
| Card de treino | Nome em `h3`, objetivo em badge, exercícios e última execução em `body.small`, ação iniciar ou abrir |
| Card de exercício | Nome, referência anterior, séries, carga e repetições atuais; controles inline |
| Card de evolução | Métrica principal, unidade, período e variação com rótulo/ícone |
| Card em andamento | Indicador azul, progresso e botão “Continuar treino” |
| Card selecionado | Borda azul 2 e/ou fundo `brand.subtle`, com indicação textual ou ícone |

Não aninhar ações interativas de modo que um toque dispare duas operações. Se o card inteiro abre detalhes, botões internos devem ser controles independentes e claramente acessíveis.

### 7.4 Badges, chips, seleção e switches

- Badge: raio 8 ou full, padding 8 horizontal/4 vertical, texto 12 semibold; apenas informativo, sem aparência de botão se não for interativo.
- Chip de filtro: altura visual 36–40, área interativa ≥ 48, raio full; não selecionado com superfície neutra e texto secundário; selecionado com `brand.subtle`, texto `brand.light` e contorno/ícone de seleção.
- Checkbox: forma visual 24, área de toque 48; desmarcado com borda `border.control`; marcado com fundo azul e check escuro. Para **série concluída**, usar verde com check e rótulo de estado.
- Radio: círculo visual 24, área de toque 48; preenchimento azul com indicador interno contrastante.
- Switch: trilho ligado azul, manípulo escuro; desligado com trilho neutro e manípulo claro, estado anunciado ao leitor de tela. Respeitar implementação nativa quando usada.
- Segmentado: fundo `bg.surface`, raio 12, opção ativa com fundo azul suave, texto `brand.light` e indicador; altura interativa mínima 48. Preferir para 2–4 opções curtas.

### 7.5 Navegação

**Barra inferior proposta:** Início, Treinos, Evolução, Perfil (ou ajustes dentro de Perfil). Cada item tem ícone 24 e rótulo 12/16; altura de conteúdo 64–72 mais safe area. Fundo `bg.surface`, divisor superior discreto; ativo com texto/ícone `brand.light` e indicador adicional e estado selecionado acessível; inativos em `text.secondary`.

**Cabeçalho:** altura base 56–64 mais safe area, título em H1 ou H2 conforme espaço, voltar e ações laterais com toque ≥ 48. Preferir ícone de voltar do sistema quando aplicável.

**Treino ativo:** reduzir distrações; barra inferior global pode ser substituída por uma barra de ações do treino. Se o usuário sair, manter sessão e oferecer retorno fácil. Não esconder ação de finalização sem acesso alternativo.

### 7.6 Listas e tabela de séries

Lista padrão: linhas com altura mínima 56, padding 12–16, texto principal 16, separação discreta. Para séries, usar linhas de 56–64 quando possível, cabeçalhos 12–14, valores 16–20 com alinhamento numérico à direita e controles de conclusão à direita.

Exemplo ilustrativo (não representa um componente final):

```text
SUPINO RETO
Último treino: 60 kg × 10 reps

Série   Anterior      Carga     Reps   Feita
  1     60 × 10       62,5 kg    10     ✓
  2     60 × 10       62,5 kg    10     ✓
  3     60 ×  9       62,5 kg     9     □

             + Adicionar série
```

- Linha pendente: `bg.surface`, valores claros, checkbox neutro.
- Linha atual: marcador azul e indicação “Série atual”, quando fizer sentido.
- Linha concluída: fundo suave de sucesso opcional, check verde e estado acessível “Concluída”. Não reduzir legibilidade dos valores já registrados.
- Tocar na carga ou repetição permite editar no próprio contexto. A referência anterior deve ser diferenciada dos valores atuais.
- Em telas estreitas ou texto ampliado, mover “Anterior” para uma segunda linha e empilhar controles se necessário, sem perder rótulos.
- Reordenar séries/exercícios com alça e alternativa acessível por menu (subir/descer). Deslizar para excluir pode existir, mas nunca como único acesso.

### 7.7 Modais, bottom sheets e menus

- Modal: fundo `bg.raised`, raio 24, padding 24, título H2, texto 16, botões com hierarquia clara e scrim de 60% preto.
- Bottom sheet: raio 24 nos cantos superiores, padding 16–24, alça visual 32 × 4 (decorativa), título e ação explícita de fechar. Permitir rolagem e ajustar ao teclado.
- Usar sheet para escolha de exercício, tipo de treino, edição avançada, filtros e menu de opções; evitar para ajustes de carga simples.
- Menu contextual: superfície elevada, itens com mínimo 48, ícones 20, rótulo 14–16; “Excluir” em cor semântica de erro.
- Diálogo de exclusão: identificar o treino/exercício e a consequência, oferecer “Cancelar” e “Excluir treino”. Para operação reversível, preferir feedback com desfazer.

### 7.8 Feedback, progresso e estados vazios

| Componente | Aparência e comportamento |
| --- | --- |
| Snackbar | Fundo `bg.raised`, texto claro, ícone semântico; ação “Desfazer” quando aplicável; 4–6 s como base, ampliar conforme necessidade de acesso |
| Banner de aviso | Fundo suave semântico, ícone + texto, ação explícita quando necessária |
| Toast/feedback curto | Confirmações não críticas; evitar repetição a cada série se o check já comunica o estado |
| Skeleton | Superfícies neutras, sem flashes; preservar layout; animação opcional |
| Spinner | Azul sobre fundo escuro; texto escuro/spinner escuro sobre botão azul |
| Barra de progresso | Trilho `#34343C`, preenchimento azul, altura 6–8, percentual ou contagem visível quando relevante |
| Estado vazio | Ícone 40–48, H2, descrição curta e CTA relacionado; não usar ilustração que empurre a ação para fora da tela |
| Estado offline | Banner discreto com “Treino salvo neste dispositivo” apenas se confirmado; diferenciar sincronização pendente de falha local |
| Erro recuperável | Mensagem clara + “Tentar novamente”; preservar entrada do usuário |

Exemplo de tela vazia: “Seu primeiro treino” — “Crie um treino para registrar suas séries, cargas e repetições.” — botão “Criar treino”.

### 7.9 Cronômetro e controles de descanso

- Exibir tempo em Inter 700, 40/44, algarismos tabulares; formato `MM:SS` ou `HH:MM:SS` se necessário.
- Identificar estado: “Descanso”, “Pausado” ou “Concluído”.
- Controles de pausar, pular e ajustar tempo (ex.: +15 s) devem ser visíveis, com toque confortável ≥ 48.
- Preferir painel compacto persistente durante o treino, sem bloquear edição das séries.
- Usar azul para descanso ativo; fim de descanso pode usar verde, texto e feedback háptico/som opcional conforme preferências.
- Não disparar alertas intrusivos nem depender exclusivamente de som. Atualizações por segundo não devem ser anunciadas continuamente ao leitor de tela.

### 7.10 Gráficos e indicadores

- Linha ou barra de evolução principal em `brand.primary`; linha de comparação em `#67E8F9`; terceira série em `#C4B5FD`. Acrescentar formas, estilos de traço, rótulos e legenda, não apenas cor.
- Eixos e rótulos em `text.secondary`; grid decorativo em `border.subtle`; valores em `text.primary`.
- Gráficos dentro de cards escuros, sem 3D. Mostrar unidade e período; preferir tooltip legível e resumo textual dos dados.
- Usar cor verde para variação positiva e vermelho para negativa somente quando houver significado favorável/desfavorável definido. Reduzir carga pode ser planejado e não deve ser automaticamente tratado como falha.
- Sem dados suficientes: explicar e oferecer acesso ao histórico, sem inventar curva de evolução.

## 8. Padrões de telas e fluxos

Estas são propostas de experiência para orientar o design; adaptar à arquitetura funcional escolhida sem perder os princípios de simplicidade.

| Tela | Hierarquia e ações |
| --- | --- |
| Início | Cabeçalho compacto, treino em andamento se houver, treinos recentes, ação “Iniciar treino” e atalho “Novo treino” |
| Meus treinos | Título, busca quando útil, filtros de objetivo, cards; criar em CTA, editar/duplicar/excluir no menu de cada treino |
| Criar/editar treino | Nome e objetivo, lista de exercícios editável, séries/cargas/repetições inline, botão salvar; evitar etapas obrigatórias desnecessárias |
| Biblioteca de exercícios | Busca, categorias e resultados; seleção rápida, retorno ao contexto sem perda de dados |
| Detalhes do treino | Nome, objetivo, lista de exercícios e dados prescritos; iniciar como ação primária, editar/duplicar como secundárias |
| Treino ativo | Progresso, exercício, referência anterior, tabela de séries, edição de carga/reps, descanso e ação de finalizar |
| Resumo pós-treino | Confirmação, duração, exercícios e séries registradas; métricas calculadas quando disponíveis; ação concluir/voltar |
| Evolução | Filtro de exercício/período, métricas, gráficos, histórico e estados sem dados |
| Configurações | Unidades, incrementos, descanso, som/háptica, preferências de acesso e outras funções disponíveis |

### 8.1 Metas de interação

- Começar um treino existente: idealmente 1–2 toques desde a tela inicial quando o treino estiver em destaque.
- Registrar uma série com valores já preenchidos: 1 toque em “Concluir série”.
- Ajustar carga: toque direto em valor ou +/-; sem navegar para configurações.
- Duplicar: menu contextual → “Duplicar treino”; abrir cópia editável ou mostrar feedback com acesso à cópia; não copiar sessões históricas como se fossem do novo treino.
- Adicionar série: ação visível no card do exercício, com valores anteriores sugeridos e editáveis.
- Encerrar treino: ação visível; se houver séries pendentes, informar e permitir concluir ou continuar, sem descartar registros já feitos.

### 8.2 Persistência e feedback durante a sessão

Usar salvamento local e restauração de sessão como requisitos de UX propostos; não prometer sincronização se o backend não a suportar. Indicar explicitamente quando houver falha de salvamento. Evitar bloquear registro de série por falta de internet; se a arquitetura suportar sincronização, realizá-la em segundo plano com tratamento de duplicidade e falha. Não interromper cronômetro por navegação entre telas do app.

### 8.3 Linguagem de interface

Português brasileiro, frases curtas, verbos claros, sem excesso de motivação. Exibir erros com orientação e mensagens de confirmação específicas. Evitar jargões sem explicação para iniciantes.

| Preferir | Evitar |
| --- | --- |
| “Novo treino” | “Cadastrar nova ficha de treinamento” |
| “Editar carga” | “Alterar parâmetro de resistência” |
| “Série concluída” | “Operação efetuada com sucesso” |
| “Treino salvo” | “Processamento concluído” |
| “Tentar novamente” | “Erro 500” como única mensagem |
| “Ainda não há registros” | “Sem dados” sem orientação |

## 9. Movimento e resposta tátil

| Interação | Duração base |
| --- | --- |
| Feedback de toque | 80–120 ms |
| Alteração de estado/check | 120–180 ms |
| Expansão de card/menu | 180–220 ms |
| Bottom sheet/transição | 220–300 ms |
| Animação institucional | Até cerca de 600 ms, opcional, sem bloquear uso |

- Curva padrão: ease-out para entrada; ease-in para saída; evitar movimentos elásticos excessivos.
- Vibração/háptica leve opcional ao concluir uma série; feedback mais perceptível no fim do descanso, se autorizado pelo usuário e plataforma.
- Respeitar redução de movimento e preferências de acessibilidade. Substituir deslocamento excessivo por mudanças simples de estado.
- Não usar animações contínuas decorativas durante treino ativo.

## 10. Acessibilidade e adaptação

- Área de toque mínima do produto: 48 × 48 unidades lógicas; 56 para controles frequentemente usados durante o treino.
- Contraste de texto comum ≥ 4,5:1; elementos essenciais não textuais ≥ 3:1, conforme critérios aplicáveis. Validar estados e fundos reais.
- Suportar fontes escaláveis, VoiceOver e TalkBack; ordem de foco coerente com a tela; manter ações acessíveis com teclado/tecnologias assistivas quando aplicável.
- Ícones acionáveis têm nome acessível; ícones decorativos devem ser ignorados pelo leitor de tela. Campos têm rótulo, estado, unidade e mensagem de erro associados.
- Exemplo de descrição acessível: “Série 2, carga 62,5 quilogramas, 10 repetições, concluída”.
- Não usar apenas cor, posição ou gesto para comunicar um estado; fornecer alternativa a gestos de arrastar/deslizar e ações de arraste.
- Testar texto ampliado até 200% como meta de projeto, respeitando as APIs nativas; não truncar cargas, tempos, ações críticas ou nomes sem alternativa.
- Manter ações alcançáveis quando o teclado aparecer; respeitar recortes, barras de sistema e orientação permitida.
- Testar em ambiente de academia: luminosidade alta, pouca luz, uso com uma mão e sessões longas.

## 11. Design tokens para implementação

Exemplo de contrato JSON válido, independente de Flutter, React Native, SwiftUI, Jetpack Compose ou outra stack. Os nomes podem ser adaptados à convenção do projeto, preservando seus valores e significados. O arquivo Markdown é a especificação; este trecho é uma base de implementação, não uma biblioteca pronta.

```json
{
  "color": {
    "brand": {"primary": "#3B82F6", "light": "#60A5FA", "pressed": "#3779E6", "hover": "#5595FA", "subtle": "#172A46"},
    "bg": {"canvas": "#09090B", "surface": "#18181B", "raised": "#232329", "pressed": "#303038"},
    "text": {"primary": "#FFFFFF", "secondary": "#A1A1AA", "disabled": "#777780", "onBrand": "#09090B"},
    "border": {"subtle": "#34343C", "control": "#71717A"},
    "status": {
      "success": {"fg": "#4ADE80", "bg": "#153526"},
      "error": {"fg": "#FF667A", "bg": "#3B1D27", "pressed": "#F05267"},
      "warning": {"fg": "#FBBF24", "bg": "#362B15"},
      "info": {"fg": "#60A5FA", "bg": "#1C3048"},
      "neutral": {"fg": "#A1A1AA", "bg": "#232329"}
    },
    "trainingType": {
      "strength": {"fg": "#67E8F9", "bg": "#12313A"},
      "hypertrophy": {"fg": "#C4B5FD", "bg": "#302640"},
      "power": {"fg": "#FBBF24", "bg": "#362B15"},
      "custom": {"fg": "#A1A1AA", "bg": "#232329"}
    },
    "scrim": {"color": "#000000", "opacity": 0.6}
  },
  "font": {
    "heading": "Montserrat",
    "body": "Inter",
    "metric": "Inter",
    "styles": {
      "display": {"size": 40, "lineHeight": 44, "weight": 800},
      "h1": {"size": 32, "lineHeight": 36, "weight": 700},
      "h2": {"size": 26, "lineHeight": 30, "weight": 700},
      "h3": {"size": 22, "lineHeight": 26, "weight": 600},
      "bodyLarge": {"size": 18, "lineHeight": 26, "weight": 400},
      "body": {"size": 16, "lineHeight": 24, "weight": 400},
      "bodySmall": {"size": 14, "lineHeight": 20, "weight": 400},
      "label": {"size": 14, "lineHeight": 20, "weight": 600},
      "button": {"size": 16, "lineHeight": 20, "weight": 600},
      "caption": {"size": 12, "lineHeight": 16, "weight": 500},
      "metricLarge": {"size": 40, "lineHeight": 44, "weight": 700},
      "metric": {"size": 20, "lineHeight": 26, "weight": 600},
      "metricTable": {"size": 16, "lineHeight": 22, "weight": 600}
    }
  },
  "space": {"1": 4, "2": 8, "3": 12, "4": 16, "5": 20, "6": 24, "8": 32, "10": 40, "12": 48},
  "radius": {"sm": 8, "md": 12, "lg": 16, "xl": 24, "full": 999},
  "stroke": {"default": 1, "focus": 2},
  "size": {"touchMin": 48, "touchComfort": 56, "buttonHeight": 52, "inputHeight": 52, "icon": 24, "iconStroke": 2},
  "motionMs": {"fast": 100, "state": 150, "expand": 200, "transition": 250, "brandMax": 600}
}
```

### 11.1 Organização sugerida de componentes

```text
src/
  design-system/
    tokens/                  # cores, tipografia, espaço, raios, movimento
    theme/                   # mapeamento de tokens para a plataforma
    components/
      Button
      IconButton
      TextField
      NumberStepper
      Card
      Badge
      Chip
      Checkbox
      Switch
      Modal
      BottomSheet
      Snackbar
      ProgressBar
      BottomNavigation
      TopBar
      EmptyState
      Skeleton
    patterns/
      WorkoutCard
      ExerciseCard
      SetRow
      RestTimer
      WorkoutProgress
      WorkoutSummary
  features/                  # telas e lógica de negócio
assets/
  brand/
  fonts/
```

As extensões e estrutura final dependem da stack. Centralizar tokens, não repetir HEX, medidas ou estilos em cada tela. Componentes devem expor variantes e estados sem exigir cores manuais. Separar componentes genéricos de padrões específicos de treino.

## 12. Critérios de aceitação para design e desenvolvimento

### 12.0 Instruções para o Codex e outros agentes de desenvolvimento

- Esta versão 2.0 substitui integralmente a direção anterior. Não reaproveitar cores laranja, tipografia Barlow ou símbolos de outra proposta.
- Antes de implementar telas, localizar os tokens e componentes existentes, consolidar a fonte de verdade e criar as variantes faltantes. Não duplicar componentes ou estilos.
- Usar Montserrat para títulos e Inter para conteúdo; não redesenhar o wordmark com texto tipográfico. Enquanto os ativos vetoriais não estiverem aprovados, utilizar apenas placeholders explicitamente provisórios, nunca recortes da imagem de apresentação como logo final.
- Aplicar `brand.primary` a fundos de CTA e indicadores, `brand.light` a textos azuis sobre superfícies elevadas e `text.onBrand` ao conteúdo de CTA. Validar os estados reais e não copiar o efeito neon do board para controles.
- Construir e testar primeiro os componentes de treino ativo (SetRow, NumberStepper, RestTimer), com acessibilidade, preservação de registros e edição rápida. Não adicionar fluxos complexos somente por preferência estética.
- Registrar divergências necessárias por limitações técnicas e atualizar esta especificação quando aprovadas; não modificar o comportamento de negócio apenas para ajustar a aparência.

### 12.1 Checklist de validação

- [ ] Quatro cores da referência preservadas e extensões implementadas com tokens semânticos centralizados.
- [ ] Montserrat em títulos e Inter em conteúdo, com fallback e suporte ao idioma.
- [ ] Botões primários azul com texto/ícone escuro; estados de pressão, foco, loading e disabled definidos.
- [ ] Componentes reutilizáveis e consistentes; sem tamanhos, cores ou ícones improvisados por tela.
- [ ] Logo vetorial redesenhado com anilha azul no wordmark, ponto conforme o fundo e anilha branca/chevron azul no ícone; variantes exportadas; referência artística não confundida com arte final.
- [ ] Ícones de app e notificações testados em suas respectivas plataformas, máscaras e tamanhos.
- [ ] Edição de carga/repetições inline, registro de série em um toque quando já preenchida e duplicação acessível.
- [ ] Sessão e registros preservados ao navegar, fechar ou recuperar o aplicativo, conforme arquitetura implementada.
- [ ] Contraste, foco, leitor de tela, áreas de toque e texto ampliado testados em dispositivos reais.
- [ ] Estados de carregamento, vazio, erro, offline, conclusão e recuperação previstos.
- [ ] Interface legível sem gradientes, glow, texturas ou logotipo atrapalhando os dados.
- [ ] Teste prático de uso em treino: localizar carga anterior, alterar carga, concluir série, ajustar descanso e finalizar.

## 13. Referências e pendências

- Referência visual da marca: `anilho-referencia-visual-azul.png`, brand board azul enviado e confirmado pelo usuário.
- [WCAG 2.2 — W3C](https://www.w3.org/TR/WCAG22/): referência para critérios de contraste e acessibilidade.
- [Montserrat — Google Fonts](https://fonts.google.com/specimen/Montserrat): fonte indicada no brand board, adotada para títulos.
- [Inter — site oficial](https://rsms.me/inter/): fonte proposta para interface.
- [Lucide](https://lucide.dev/): biblioteca de ícones proposta.
- [Android — ícones adaptativos](https://developer.android.com/develop/ui/views/launch/icon_design_adaptive) e [Apple — App icons](https://developer.apple.com/design/human-interface-guidelines/app-icons): conferir os requisitos da plataforma na implementação/publicação.

**Pendências:** validar a marca e sua disponibilidade comercial; redesenhar e aprovar os ativos vetoriais; testar a tipografia e os componentes em protótipos; confirmar arquitetura de persistência e sincronização; validar acessibilidade e regras atuais das lojas antes de publicar. Este manual não representa certificação de acessibilidade nem entrega de ativos finais de produção.

---

**Anilhô. Menos cliques. Mais treino.**
