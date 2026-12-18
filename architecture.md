# ABRAVE — arquitetura e direção visual do protótipo

## Escopo

Protótipo navegável e responsivo da plataforma ABRAVE. Esta versão demonstra a experiência do portal público, do fluxo de associação, da área do associado e dos painéis administrativos com dados fictícios. Não há autenticação real, cobrança PIX real, persistência de associados ou movimentação financeira real nesta etapa.

## Estrutura técnica

- Vite + React + JavaScript.
- Navegação interna por rotas de URL sem dependência de backend.
- Componentes reutilizáveis em `src/App.jsx`.
- Identidade visual centralizada em `src/styles.css`.
- Logo oficial em `public/assets/abrave-logo.png`.
- Rotas expostas em `public/manus-routes.json`.
- Lucide React para ícones consistentes.

## Movimento de design

**Institucional editorial de campo:** uma interface com a gravidade de uma entidade nacional e a textura visual da cultura da vaquejada, sem transformar o site em uma estética temática ou ornamental demais.

### Princípios

- **Presença:** grandes blocos de verde profundo, títulos amplos e contraste alto.
- **Clareza:** conteúdo em cartões arejados, hierarquia de leitura direta e linguagem objetiva.
- **Origem:** linhas curvas, molduras finas e dourado usado como assinatura, não como decoração excessiva.
- **Confiança:** dados, status e chamadas de ação apresentados com precisão de sistema.

### Filosofia de cor

O verde-musgo profundo comunica território, estabilidade e pertencimento. O dourado queimado representa reconhecimento, tradição e conquista. O branco quente cria espaço para leitura e evita o aspecto frio de uma interface puramente técnica.

- Verde principal: `#12382d`
- Verde secundário: `#1d5542`
- Dourado: `#c79b4a`
- Dourado claro: `#e4c27b`
- Papel: `#f7f5ef`
- Tinta: `#16221e`
- Verde suave: `#e8f0eb`

### Paradigma de layout

Composição editorial assimétrica: hero dividido entre manifesto e prova visual, navegação fixa em uma faixa de marca, cartões com recortes de canto e seções que alternam largura total com colunas de leitura. O conteúdo administrativo mantém a mesma assinatura visual, mas reduz a ornamentação para priorizar decisão e leitura de indicadores.

### Elementos de assinatura

1. Linha dourada curva e marcador circular usados para conectar seções.
2. Pequenas etiquetas em caixa alta com espaçamento ampliado.
3. Moldura fina verde/dourada aplicada a cartões de status, carteirinha e chamadas de ação.

### Interação e animação

As transições são curtas e discretas. Botões sobem poucos pixels no hover, cartões elevam levemente e o marcador dourado se desloca para indicar foco. Não há animação contínua que distraia a leitura. O menu mobile abre em uma camada clara com foco nos CTAs principais.

### Tipografia

- Display: `Fraunces`, serifada editorial, para títulos e números hero.
- Interface: `DM Sans`, sem serifa, para navegação, dados, formulários e microcopy.
- Hierarquia: títulos com contraste alto e tracking compacto; labels em caixa alta com tracking amplo; dados numéricos em peso 700.

### Essência da marca

A ABRAVE organiza, representa e fortalece quem vive a cultura do vaqueiro e empreende em torno dela.  
Personalidade: **firme, próxima, reconhecida**.

### Voz da marca

Títulos soam afirmativos e territoriais. CTAs são diretos e acolhedores. O microcopy informa sem burocratizar.

- “A tradição que nos move. A organização que nos fortalece.”
- “Faça parte de uma associação que conhece o chão onde você pisa.”

### Logo e assinatura

A logo oficial fornecida pela ABRAVE é usada como símbolo principal. O protótipo preserva o selo, os vaqueiros e o lettering originais. Em contextos pequenos, a imagem é enquadrada em uma área quadrada ou vertical sem redesenhar o símbolo.

### Cor proprietária

O **Verde Estrada `#12382d`** é a assinatura cromática da ABRAVE. Ele aparece no cabeçalho, nos fundos de destaque e nos painéis privados.
