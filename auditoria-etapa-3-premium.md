# Auditoria visual e de experiência — ABRAVE

**Escopo:** revisão integral do portal institucional e das áreas demonstrativas antes da Etapa 4.

**Data da auditoria:** 20 de dezembro de 2026.

**Regra desta etapa:** nenhum código da aplicação foi modificado. O relatório serve como base para aprovação da direção visual antes do redesign.

## 1. Diagnóstico executivo

O portal já tem uma direção visual reconhecível. O verde profundo, o dourado queimado, o papel quente, a Fraunces e os recortes fotográficos formam uma assinatura coerente com uma associação nacional ligada ao campo e à vaquejada. A página inicial apresenta uma boa composição editorial, com manifesto, imagem principal, selo e chamada de associação.

A execução ainda está mais próxima de um protótipo institucional bem acabado do que de uma experiência premium. O principal problema não é falta de efeitos. É falta de um sistema de composição, estados e ritmo capaz de conduzir a atenção. Hoje, muitas telas repetem o mesmo módulo visual: fundo claro, cartão branco, linha superior, etiqueta em caixa alta e ícone dourado. Isso reduz a sensação de exclusividade e torna as rotas previsíveis.

A recomendação é preservar a identidade atual e elevar a direção de arte em três frentes: criar mais contraste de escala e ritmo entre as seções, substituir placeholders visuais por uma linguagem editorial de conteúdo real quando os dados forem aprovados, e adicionar motion pontual para orientar leitura e confirmar ações. A animação deve aparecer como comportamento do sistema, não como decoração contínua.

## 2. Escopo verificado

Foram analisados:

- Código de `src/App.jsx`, incluindo componentes, rotas, estados, navegação e metadados.
- Código de `src/styles.css`, incluindo tokens, layout, breakpoints, estados, transições e impressão.
- Arquivos `architecture.md` e `requirements.md`.
- Prévia visual da home, do fluxo `associe-se` e do painel `/admin/financeiro`.
- Rotas públicas e privadas declaradas no contexto da Etapa 3.
- Implementação atual de motion por busca direta de `transition`, `animation`, `@keyframes`, `transform`, `scale`, `ease`, `hover`, `:active` e `prefers-reduced-motion`.

A base de rotas continua funcional e os dados institucionais não confirmados estão identificados como conteúdo a cadastrar. A auditoria não revalida backend, autenticação real, PIX real ou persistência, porque esses itens estão fora do escopo da Etapa 3.

## 3. Pontos fortes que devem ser preservados

### Identidade

- A paleta tem contraste e personalidade. O `#12382d` funciona como assinatura de marca.
- A combinação Fraunces + DM Sans separa bem discurso institucional, interface e dados.
- O dourado é usado como acento em CTAs, labels e detalhes de navegação.
- A logo oficial aparece em cabeçalho, rodapé, login, painel privado e carteirinha.

### Composição

- O hero da home tem hierarquia clara entre manifesto, apoio textual, CTA e prova visual.
- A home tem alternância de fundos e seções, evitando uma página completamente plana.
- A página de associação apresenta um fluxo compreensível em três passos.
- O painel financeiro organiza métricas, gráfico, distribuição e tabela em uma leitura conhecida para usuários administrativos.

### Conteúdo e confiança

- Placeholders são explicitamente marcados como conteúdo a cadastrar.
- A página de associados respeita a decisão de não expor uma lista pública sem autorização.
- O portal informa que o login, o PIX, o contato e os dados financeiros são demonstrativos.
- O foco visível existente em controles é um bom ponto de partida para acessibilidade.

## 4. Problemas visuais priorizados

| Prioridade | Achado | Impacto | Evidência | Direção recomendada |
| --- | --- | --- | --- | --- |
| P0 | Repetição de cartões brancos, bordas e labels em quase todas as rotas | A experiência fica genérica e previsível | `news-card`, `official-field`, `mission-card`, `director-card`, `member-info-card`, `admin-metric` seguem variações do mesmo padrão | Criar uma gramática de composição com blocos editoriais, listas, faixas, números, imagens e módulos de sistema em proporções diferentes |
| P0 | Conteúdo demonstrativo domina a percepção do produto | A interface parece pronta, mas o portal ainda não comunica uma organização real | Home, notícias, eventos, diretoria, estatuto e transparência exibem vários campos a cadastrar | Manter a honestidade dos placeholders, mas dar a eles um estado de preparação visual mais intencional e menos parecido com conteúdo publicado |
| P1 | Hero forte, mas sem continuidade de ritmo entre seções | A primeira dobra promete uma experiência mais autoral do que o restante entrega | A home inicia com composição assimétrica e retorna a grids convencionais | Fazer cada transição de seção ter uma função: aprofundar, provar, organizar ou converter |
| P1 | Imagens externas do Unsplash são genéricas e sem direção documental ABRAVE | Reduz autenticidade e diferenciação de marca | Imagens de cavalo, paisagem e pessoas são referências de banco, não registros da associação | Preparar um sistema de imagem por função: manifesto, território, pessoas, encontro, documento e detalhe |
| P1 | Escala tipográfica é boa em títulos, mas a interface usa muitos textos pequenos | A leitura de labels, datas, status e tabelas fica frágil em telas menores | Fontes de 8–11 px aparecem em navegação, dados, chips, rodapés e tabelas | Definir uma escala mínima de interface e reservar tracking amplo para metadados realmente secundários |
| P1 | Navegação pública não comunica a arquitetura completa | História, missão, estatuto, galeria, associados e contato ficam escondidos no rodapé | `publicNav` apresenta apenas seis itens; as demais rotas dependem do footer | Criar uma arquitetura de navegação em camadas, sem transformar o header em uma lista de todas as páginas |
| P1 | Áreas privadas parecem a mesma marca visual, mas ainda não parecem um produto operacional | O painel tem boa estrutura, mas pouca resposta de sistema | Métricas e tabelas são estáticas; vários botões não têm ação ou estado | Diferenciar claramente leitura, ação pendente, confirmação, erro, filtro, exportação e atualização |
| P2 | Gráfico financeiro é visualmente demonstrativo, não analítico | Pode gerar falsa sensação de precisão e não sustenta decisão real | `fake-chart`, linhas CSS e valores fixos em `FinancialContent` | Na etapa de dados reais, usar visualização acessível com escala, tooltip, legenda e estados sem dados |
| P2 | Logo é usada corretamente, mas recebe enquadramentos diferentes sem uma regra explícita | Pode perder presença ou legibilidade em contextos pequenos | Cabeçalho, login, carteirinha e rodapé usam dimensões e fundos distintos | Definir lockups e tamanhos mínimos por contexto antes de expandir a interface |

## 5. Auditoria de design engineering

### Componentização

`App.jsx` concentra rotas, dados demonstrativos, componentes compartilhados e páginas completas em um único arquivo. Para o protótipo isso é funcional, mas dificulta consistência de estados e evolução visual. A Etapa 4 deve começar extraindo padrões de interface, não criando páginas isoladas.

Os primeiros padrões a centralizar são `Button`, `TextLink`, `Card`, `SectionHeading`, `Status`, `Field`, `Table`, `PageHero`, `MediaBlock` e `EmptyState`. Cada padrão deve possuir estados e variantes documentados.

### Estados ausentes ou incompletos

- `:focus-visible` existe para alguns controles, mas não há revisão de contraste e área de foco em todos os componentes.
- Não há regra consistente de `:active`.
- Não há estados `disabled`, `loading`, `success` e `error` para a família de botões.
- O botão de menu mobile abre e fecha, mas não há transição nem tratamento explícito de foco.
- A maioria dos botões de tabela, filtros, sino, usuário, gráficos e links de ação não demonstra comportamento completo.
- O formulário de associação usa `setTimeout` para simular preparação, sem estado de erro ou cancelamento.
- A navegação usa `window.scrollTo({ behavior: 'smooth' })`, mas não há transição de entrada ou saída de rota.
- O login aceita qualquer credencial, como previsto para o protótipo, porém o feedback visual de autenticação ainda é mínimo.

### Dados, acessibilidade e confiança

- O `alt` das imagens de notícias na home está vazio, apesar de as imagens participarem da compreensão da seção. Se forem decorativas, isso deve ser intencional. Se carregarem informação, devem receber texto alternativo.
- A navegação é composta por botões que mudam a URL. Isso funciona no protótipo, mas a semântica de link deve ser reavaliada antes da publicação.
- O menu mobile não apresenta um `aria-expanded` explícito.
- O formulário possui labels visíveis, o que é positivo.
- Tabelas precisam de revisão de overflow, leitura em mobile e prioridade de colunas.
- A comunicação de dados demonstrativos é boa, mas deve aparecer junto do valor ou do bloco afetado para evitar interpretação como dado oficial.

## 6. Auditoria de motion e polimento

### Evidências encontradas no código

- `transition` aparece em botões, sublinhado de navegação e zoom de imagens.
- `animation` e `@keyframes` não foram encontrados.
- `prefers-reduced-motion` não foi encontrado.
- Não há tokens de duração ou easing. Os valores estão espalhados como `.2s ease` e `.4s ease`.
- Há `transform` para composição estática, rotação do selo, centralização e zoom de imagem.
- Não há `:active` consistente.
- Não há entrada ou saída de rotas.
- O hover de imagens é aplicado diretamente a cards, sem filtro para dispositivos com ponteiro fino.
- Não há motion contínuo relevante. Isso é adequado para uma associação institucional e deve ser preservado.

### Antes | Depois | Por quê

| Antes | Depois | Por quê |
| --- | --- | --- |
| Botão sobe `2px` e recebe sombra no hover | Hover altera levemente cor e posição do ícone; `:active` reduz o deslocamento | A ação fica mais responsiva sem parecer um componente flutuante |
| Sublinhado de navegação cresce em largura | Indicador usa uma transição curta e também comunica o item ativo no mobile | Mantém continuidade espacial entre desktop e mobile |
| Imagens de notícias e galeria usam `scale(1.04)` em qualquer hover | Zoom discreto somente em `(hover: hover) and (pointer: fine)`; imagem permanece estável no toque | Evita comportamento estranho em touchscreen e reduz animação decorativa |
| Menu mobile aparece instantaneamente | Camada nasce do header com `opacity` e `transform: translateY(-6px)`; foco e `aria-expanded` acompanham o estado | O usuário entende de onde o menu veio e recebe feedback de abertura |
| Troca de rota ocorre sem transição de contexto | Entrada curta do conteúdo principal com `opacity` e deslocamento mínimo; sem bloquear interação | Evita corte brusco sem transformar a navegação em uma animação longa |
| Formulário troca diretamente para sucesso após atraso fixo | Botão possui estado de preparação, mensagem de progresso e sucesso interrompível | O usuário entende o estado e não interpreta o atraso como falha |
| Cards não distinguem hover, foco e seleção | Elementos acionáveis têm uma única resposta de superfície e borda, com foco mais evidente | Reduz estados conflitantes e melhora teclado |
| Nenhuma regra global para redução de movimento | `prefers-reduced-motion: reduce` remove deslocamentos e reduz transições | Torna o acabamento premium acessível |
| Gráfico financeiro é desenhado estaticamente | Quando houver dados reais, entrada opcional de série e tooltip acessível; sem animar todos os pontos no carregamento | Motion passa a explicar mudança de dados em vez de apenas enfeitar |

## 7. Oportunidades de motion aprovadas

As oportunidades abaixo passam pelo filtro de frequência, propósito, velocidade e função.

1. **Entrada de conteúdo da rota:** uma única entrada curta no conteúdo principal, entre 180 e 260 ms, usando `opacity` e `translateY(8px)`. Propósito: preservar continuidade espacial após a navegação.
2. **Menu mobile:** abertura e fechamento em até 220 ms, com origem no header. Propósito: indicar estado e origem.
3. **CTA primário:** mudança de cor e deslocamento de ícone em hover e active. Propósito: confirmação de interação frequente.
4. **Galeria e imagens editoriais:** zoom muito discreto, entre `1.02` e `1.04`, apenas com ponteiro fino. Propósito: reforçar que a imagem é explorável.
5. **Formulário de associação:** estado de carregamento e transição para confirmação. Propósito: explicar uma mudança de estado importante.
6. **Filtros de notícias e tabelas:** troca de seleção com mudança de borda, cor e conteúdo, sem deslocar todo o layout. Propósito: comunicar filtro ativo.
7. **Métricas do painel:** animação numérica só quando valores reais forem carregados e apenas se houver mudança relevante. Propósito: evidenciar atualização, não criar espetáculo.

## 8. Motion deliberadamente rejeitado

- Parallax contínuo no hero. A imagem já tem peso visual e o efeito acrescentaria custo sem melhorar compreensão.
- Texto correndo, marquee ou carrossel automático de notícias. O portal institucional precisa privilegiar leitura e controle do usuário.
- Animação permanente em selos, círculos, linhas douradas ou elementos de marca. A assinatura visual já existe sem movimento.
- Stagger longo em todas as seções. O usuário não deve esperar a página montar cada cartão.
- Zoom agressivo de imagens e cartões que saltam vários pixels. Isso enfraquece a gravidade institucional.
- Gráficos com linhas desenhando lentamente a cada visita. O efeito pode sugerir atualização inexistente.
- Cursor customizado, ruído animado, distorção e efeitos de galeria que não tenham relação com conteúdo real.
- Transições de rota que bloqueiem navegação ou dependam de animação para revelar informação.

## 9. Direção premium proposta

### Conceito

**Território em movimento.** A ABRAVE deve parecer uma instituição que conhece o chão, organiza uma rede e abre caminho para o futuro. A interface pode ter tensão entre matéria e sistema: grandes imagens e títulos editoriais no portal público; precisão, status e decisão no ambiente privado.

### Sistema de layout

- Usar uma malha editorial com duas larguras principais: leitura e palco.
- Alternar seções de largura total com blocos de conteúdo mais estreitos.
- Reduzir o número de cartões e reservar o cartão para agrupamentos de informação que realmente precisam de contorno.
- Usar linhas, números de seção e espaços vazios para criar ritmo.
- Fazer a home contar uma sequência: manifesto, origem, prova, rede, agenda, transparência e associação.
- Nas páginas internas, trocar a repetição de hero idêntico por três tipos de abertura: editorial, documento e sistema.

### Tipografia

- Manter Fraunces nos títulos de manifesto, histórias e números de destaque.
- Manter DM Sans na navegação, formulários, tabelas e estados.
- Criar uma escala explícita para `display`, `heading`, `body`, `label`, `caption` e `data`.
- Evitar que informações importantes caiam abaixo do corpo mínimo confortável em mobile.
- Usar itálico dourado apenas para ênfases pontuais, não em todos os títulos.

### Cor e textura

- Preservar o verde Estrada como fundo de confiança e o dourado como assinatura.
- Reservar o dourado mais claro para ambientes escuros e foco; usar o dourado escuro para texto sobre papel.
- Introduzir textura estática muito sutil apenas se ela melhorar separação de planos. Não usar ruído animado.
- Criar uma regra de superfícies: papel para leitura, branco quente para cards, verde para manifesto, verde suave para apoio e dourado para conversão.

### Imagem

- Substituir gradualmente as imagens de banco por registros autorizados da ABRAVE.
- Definir direção de enquadramento: pessoas e encontro para associação, território para institucional, detalhe de matéria para cultura e documentos para transparência.
- Evitar que todos os cards tenham imagem do mesmo tamanho. A hierarquia deve escolher uma imagem principal e imagens de apoio.
- Garantir texto alternativo, compressão, dimensões responsivas e fallback visual.

### Interface privada

- Manter a navegação lateral e a densidade do painel, mas criar uma camada de estados: atualizado, pendente, em revisão, bloqueado e sem dados.
- Tornar filtros, exportação e tabelas ações reais dentro do protótipo, ainda que com dados locais.
- Priorizar leitura de decisão. O usuário deve saber o que requer ação sem procurar em todos os cards.
- Evitar que gráficos decorativos pareçam dados financeiros reais antes da integração.

## 10. Plano de implementação recomendado

### Fase 4A — Fundação visual

- Extrair tokens de espaçamento, tipografia, duração, easing, foco e superfícies.
- Definir componentes de interface e suas variantes.
- Revisar header, footer, botão, link, formulário, card, tabela e estados vazios.
- Criar a regra global de reduced motion.
- Corrigir semântica de links, `aria-expanded`, foco do menu e textos alternativos.

### Fase 4B — Home e navegação pública

- Recompor a home com ritmo editorial e menos cards repetidos.
- Criar a navegação em camadas para as rotas institucionais.
- Dar um papel visual mais forte à transparência e à associação.
- Aplicar somente os quatro comportamentos de motion de maior valor: rota, menu, CTA e imagem.

### Fase 4C — Páginas institucionais

- Criar aberturas específicas para história, missão, diretoria, estatuto, galeria e contato.
- Transformar placeholders em estados de conteúdo pendente visualmente claros.
- Melhorar leitura mobile de listas, tabelas e documentos.

### Fase 4D — Fluxo de associação

- Refinar formulário, validação, carregamento, confirmação e retorno ao login.
- Diferenciar visualmente o que é simulação do que será integração futura.
- Preparar estrutura de dados para PIX real sem sugerir que o pagamento atual é real.

### Fase 4E — Área privada

- Revisar hierarquia do associado e do administrador.
- Criar estados operacionais de filtro, exportação, revisão, vazio e erro.
- Substituir gráficos CSS por componentes de dados quando a fonte real existir.
- Validar tabelas, impressão da carteirinha e comportamento em mobile.

### Fase 4F — QA de acabamento

- Validar todas as 18 rotas em desktop e mobile.
- Testar teclado, foco, contraste, zoom de texto e reduced motion.
- Testar carregamento sem imagem externa, erro de imagem e conteúdo longo.
- Verificar performance de imagens, overflow horizontal e impressão.
- Reexecutar build e validar `robots.txt`, manifesto, títulos, descrições e indexação privada.

## 11. Critérios de aceite para a Etapa 4

### Direção visual

- A home deve ser reconhecível como ABRAVE sem depender de uma sequência de cartões iguais.
- Cada seção deve ter uma função visual e editorial identificável.
- A hierarquia deve continuar clara quando todos os placeholders oficiais estiverem presentes.
- O sistema deve preservar verde, dourado, papel, logo e tipografia aprovados.

### Interação

- Todo controle visualmente acionável deve ter comportamento ou estado explícito.
- Botões devem ter estados default, hover quando aplicável, focus-visible, active, disabled e loading quando fizer sentido.
- O menu mobile deve comunicar abertura, fechamento e item ativo.
- A navegação de rota deve ser rápida e não bloquear leitura.
- A interface deve respeitar `prefers-reduced-motion`.

### Responsividade

- Nenhuma rota deve exigir zoom horizontal em celular, exceto tabelas com tratamento explícito.
- Formulários devem manter labels e mensagens legíveis em telas estreitas.
- A home deve conservar a composição do hero sem sobreposição acidental de selo e nota.
- Painéis devem priorizar a informação mais importante antes de tabelas secundárias.

### Conteúdo e confiança

- Dados não confirmados devem continuar identificados como conteúdo demonstrativo ou a cadastrar.
- O e-mail demonstrativo deve continuar sinalizado até ser confirmado pela ABRAVE.
- O portal não deve apresentar gráficos ou valores fictícios como dados oficiais em áreas públicas.
- A página de associados deve manter o tratamento de privacidade já aprovado.

## 12. Decisão recomendada

**Aprovar a direção “Território em movimento” para a Etapa 4, com motion contido e orientado por função.**

A implementação deve começar pela fundação visual e pelos componentes de estado. Não é recomendado iniciar por animações ou por uma troca completa de paleta. O maior ganho virá da redução de repetição, da melhoria de ritmo editorial, da definição de estados e da substituição gradual das imagens genéricas por conteúdo autorizado.

## Referências de motion e design engineering

- [Emil Design Engineering](https://raw.githubusercontent.com/emilkowalski/skills/main/skills/emil-design-eng/SKILL.md)
- [Improve animations](https://raw.githubusercontent.com/emilkowalski/skills/main/skills/improve-animations/SKILL.md)
- [Find animation opportunities](https://raw.githubusercontent.com/emilkowalski/skills/main/skills/find-animation-opportunities/SKILL.md)
- [Review animations](https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/SKILL.md)
- [UI research](https://raw.githubusercontent.com/emilkowalski/skills/main/skills/ui-research/SKILL.md)
