# PROMPT: Base de um jogo Metroidvania 2D (Fase 1)

> **Mudanças pedidas pelo dono, que valem mais do que o texto abaixo:**
>
> - O **Azhariel foi descartado**. A seção 7 e a sala S9 não existem mais. Quem fecha a fase 1 é o Demônio de Chifres, e o portal dele abre o próximo mundo.
> - O jogo tem quatro mundos. O segundo, **Vale do Enxofre**, tem as salas V1 a V9, três ambientes (floresta, caverna de cera e pântano dos gigantes) e quatro monstros mais fortes: açougueiro, cão de piche, carregador de túmulo e verme da dama de ferro.
> - Chefe do Vale: a **Viúva do Enxofre**, exatamente igual ao GIF do dono, na sala V9. Dez golpes, com ácido, cabelo e veias de ouro; com metade da vida ela ruge e ganha mais dois. Quem morre para ela derrete até sobrarem os ossos. Vencê-la abre o portal para o Vômito do Belzebu.
> - **Cutscenes do dono:** o Demônio de Chifres e a Viúva esperam parados; quando o Paulinho chega perto, passa o vídeo de cada um, e a luta começa logo depois. A do Belzebu passa antes da transformação. Dois toques pulam.
> - O terceiro mundo, **Vômito do Belzebu**, tem as salas B1 a B8 e três ambientes: o adro sob a lua podre, o campanário e o salão da fonte dos três mortos. Primeiro inimigo: o **lobisomem**, igual aos GIFs do dono, nas salas B1 a B3: corre de quatro, dá duas garradas e salta com as duas garras. Segundo: o **morcego gigante**, também igual aos GIFs, no campanário (B4 a B6): voa, recua e mergulha rasgando com as asas; aparar ou quebrar a postura derruba. Terceiro e último comum: o **minotauro** do machado, igual aos GIFs, na B6 e em três hordas na B7, a arena dele: machadada que crava no chão e salto com o machado. Chefe: **Belzebu**, na B8, igual aos GIFs do dono. É o primeiro com duas formas e o primeiro que fala: conversa antes do duelo, luta como homem encapuzado e, no fim da vida, fala de novo, passa a cutscene do dono, rompe a própria pele e vira uma mosca gigante com a barra cheia. Quem morre para ele é comido pelas moscas. Vencer a mosca abre o portal para o Inferno Absoluto.

Você é o programador principal e game designer técnico deste projeto. Vamos construir a base de um Metroidvania 2D de ação, com a primeira fase jogável do início ao chefe. O código precisa ser organizado para eu acrescentar fases, inimigos, armas e habilidades depois, sem reescrever o que já existe.

Fale comigo em português do Brasil, com linguagem simples. Código e nomes de arquivos em inglês; comentários em português.

---

> **Mudança do dono (versão 0.5.2):** o Paulinho agora é o espadachim loiro de armadura negra de `references/paulinho-espada.mp4`,
> e a arma dele é uma **espadona de energia roxa**, não mais as garras. Onde este documento fala em garras, chifres ou casaco
> vermelho, vale o novo desenho. Dano da espada: 10, 10 e 20 na sequência; 12 no ar. O resto das regras continua igual.

> **Mudança do dono (versão 0.5.7):** cada inimigo dá 10 moedas e o chefe, 2.000. As moedas compram 13 espadas na loja, cada uma com
> um poder e um golpe especial próprios. As espadas ficam no arsenal, na página de perfil.

> **Mudança do dono (versão 0.11.0):** a loja também vende **poção de vida** (10 moedas), **arcos** e **artefatos mágicos**. Cada chefe
> deixa um **anel de conquista**, que fica exposto na aba Conquistas. São 40 anéis na imagem do dono, para os mundos que ainda virão.

> **Mudança do dono (versão 0.12.0):** a tela de início tem o demônio dele e um menu básico. Depois dela vem a **escolha de herói**, com
> vagas para os heróis futuros, e a loja virou a barraca de um mercador.

## 1. Visão do jogo

**Nome do jogo:** [NOME DO JOGO] (padrão provisório: Paulinho do Grau)

**Em uma frase:** um demônio de garras explora um mundo gótico interligado, rasga os inimigos e o próprio espaço, e fica mais forte a cada habilidade encontrada e a cada morte.

**O que aproveitar de cada referência (apenas ideias de design):**

| Referência | O que queremos | O que NÃO queremos |
|---|---|---|
| Castlevania | Mapa interligado, portas que só abrem com habilidade nova, atalhos, segredos, golpe especial que gasta recurso | Dezenas de equipamentos logo no início |
| Hades | Combate ágil com dash, bênçãos à escolha (1 entre 3), personagens que comentam a sua morte | Salas aleatórias: o mapa aqui é fixo |
| Blasphemous | Clima sombrio, golpes com peso, aparo (parry), execução, chefes que exigem leitura de padrões | Morte instantânea em espinhos |

**Regra de originalidade:** personagens, nomes, história, arte, músicas e mapas devem ser 100% originais. Não copie nada dos jogos citados.

## 2. Personagens e mundo

> Campos entre colchetes são meus. Se algum estiver vazio, use o padrão indicado e continue. Deixe tudo fácil de trocar.

**Protagonista**
- Nome: **Paulinho do Grau** (use exatamente assim nos diálogos, na HUD e na tela de título)
- Tom: o mundo é sombrio e sério, e ele é debochado e brasileiro. O contraste do nome com o clima gótico é proposital. Falas curtas, com gíria leve, sem virar paródia.
- Quem é: um demônio de aparência humana, alto e musculoso, confiante, com sorriso de desafio.
- Imagem oficial: `references/protagonista.jpg`. Ela manda sobre qualquer descrição em texto.
- Cabeça: dois chifres negros longos e curvos, cabelo preto liso na altura dos ombros, orelhas pontudas.
- Roupa: casaco preto longo com barra e mangas rasgadas, gola grande de pelo cinza-esverdeado, peça vermelha rasgada no peito, calça e botas escuras com placas e relevos, bico da bota pontudo.
- Mãos: antebraços à mostra e garras negras compridas.
- Cores aproximadas: preto `#15131A`, vermelho `#A01414`, pele `#D9A866`, pelo `#4A4F45`, marrom das botas `#2E2420`. Confira na imagem.
- Silhueta que precisa ser reconhecida em tamanho pequeno: **chifres, gola de pelo, casaco rasgado e garras**.
- Arma principal: as próprias garras.
- Poder especial: **Corte Dimensional**, um golpe pesado que rasga o espaço e sempre causa dano crítico.
- Personalidade e objetivo: [TEXTO] (padrão: um demônio traído pelos seus, que caça quem roubou a sua parte humana)

**Inimigo fraco da fase 1: Diabrete de Cinza** (design original; golpes na seção 6)
- Diabinho pequeno e encurvado, com cerca de 30 px de altura, barrigudo, braços compridos e punhos grandes demais para o corpo.
- Pele cinza-carvão com rachaduras que brilham em laranja, como brasa. O brilho aumenta antes de ele atacar.
- Asas curtas e esfarrapadas, como papel queimado, que soltam fagulhas. Um único chifre quebrado e olhos redondos e claros.
- Personalidade: covarde e debochado. Ri quando acerta e se assusta quando um companheiro morre.
- Ao morrer, desmancha em cinzas e fagulhas.

**Outros inimigos da fase 1:** [IDEIAS] (padrão: seção 6)

**Chefe da fase 1** (golpes na seção 7)
- Nome: [NOME] (padrão: Azhariel, o Serafim do Inverno)
- Imagem oficial: `references/chefe-fase1.jpg`. Ela manda sobre qualquer descrição em texto.
- Quem é: um ser alado, alto, frio e sereno. Flutua, quase não muda de expressão e despreza o protagonista.
- Cabeça: cabelo prateado longo penteado para trás, chifres escuros voltados para trás, orelha pontuda, olho azul brilhante.
- Corpo: peito à mostra com marcas avermelhadas, traje azul-noite com pregas, luvas e botas longas, saia de tecido rasgado atrás.
- Asas: grandes, de penas azul-noite por fora e azul-petróleo por dentro.
- Poder visível: fitas de gelo azul-claro giram em volta dele, algumas com ponta de lâmina.
- Cores aproximadas: azul-noite `#141C30`, petróleo `#1B5A70`, gelo `#42B8E8`, prata `#B9BCC0`, pele `#E0B683`. Confira na imagem.
- Silhueta que precisa ser reconhecida: **asas enormes, cabelo prateado e fitas de gelo**.

**NPC do refúgio:** [NOME E APARÊNCIA] (padrão: uma velha sineira cega)

**Mundo:** [TEMA] (padrão: um mosteiro afundado, onde um sino toca sozinho e impede os mortos de descansar. O chefe está congelando tudo de dentro para fora: o gelo aumenta conforme o jogador se aproxima dele)

**Imagens de referência:** se existir a pasta `references/`, olhe as imagens antes de definir cores e silhuetas.

## 3. Tecnologia

**Importante: eu crio e testo tudo pelo celular. Não tenho computador à mão.** Nunca me peça para instalar programas, abrir terminal ou usar um editor no computador. Você roda os comandos; eu abro um link e jogo.

- **Motor:** Phaser 3 (última versão estável), com Vite. O jogo roda no navegador do celular.
- **Linguagem:** TypeScript em modo estrito.
- **Resolução interna:** altura fixa de 360 px e largura de 640 a 800 px, conforme a tela. Pixel art, filtro nearest, sem distorcer a imagem.
- **Orientação:** paisagem. Com o celular em pé, mostre um aviso para girar.
- **Tile:** 16x16 px. **Colisão do jogador:** cerca de 14x36 px.
- **Física:** Arcade Physics com passo fixo de 60 por segundo, igual em telas de 60, 90 ou 120 Hz.
- **Desempenho:** 60 quadros por segundo em celular intermediário. Reaproveite objetos (pooling) e limite partículas e luzes.
- **Navegador:** bloqueie zoom, rolagem e seleção de texto durante o jogo. Respeite a área do entalhe da câmera. Pause ao trocar de aplicativo. Libere o som no primeiro toque.
- **Instalável:** configure como PWA, para eu colocar o jogo na tela inicial e abrir em tela cheia.
- Sem outras bibliotecas, a menos que eu aprove.

**Publicação:** na Etapa 1, configure a publicação automática no GitHub Pages por GitHub Actions. Antes, avise se o repositório precisa ser público e espere meu aval. Diga quais toques eu preciso dar no site do GitHub. Ao fim de cada etapa, me passe o link do jogo e mostre o número da versão na tela de título, para eu saber que abri a mais nova.

**Controles:** o toque é o principal. Teclado e controle Bluetooth são extras. Todos passam por um único InputManager.

| Ação | Toque | Teclado | Controle (Xbox) |
|---|---|---|---|
| Mover | Direcional virtual, à esquerda | Setas / A e D | Analógico / D-pad |
| Atacar | Botão grande, à direita | J | X |
| Pular | Botão grande, à direita | Espaço | A |
| Dash | Botão médio, à direita | K | B |
| Aparar | Botão médio, à direita | L | LB |
| Corte Dimensional | Botão médio, à direita; brilha quando há fervor suficiente | I | Y |
| Agarrão (versão 0.5.6) | Botão médio, acima do Corte; apaga durante a espera de 5 s | O | RT |
| Curar | Botão pequeno, à direita | Q | RB |
| Interagir | Botão que só aparece perto de algo | E | D-pad para cima |
| Mapa | Ícone no topo | M | View |
| Pausar | Ícone no topo | Esc | Menu |

**Regras do toque:**

- Aceite vários dedos ao mesmo tempo: correr, pular e atacar juntos.
- Botões principais com pelo menos 56 px reais de tela; os demais, pelo menos 44 px.
- A área de toque é maior que o desenho, e deslizar o dedo de um botão para outro funciona.
- Os botões são semitransparentes e não cobrem o personagem nem os avisos de ataque.
- Nas opções, permita mudar tamanho, posição e transparência dos botões.
- Vibração leve ao acertar e ao levar dano, quando o aparelho permitir, com opção de desligar.
- Ao usar teclado ou controle, esconda os botões da tela.

## 4. Arquitetura

```
project/
  CLAUDE.md             # regras do projeto, comandos e decisões
  docs/                 # GDD, mapa da fase, guia de arte
  .github/workflows/    # testes e publicação automática
  public/assets/        # sprites, sons, fontes
  src/
    services/           # EventBus, GameState, SaveManager, RoomRouter, AudioManager
    input/              # InputManager, toque, teclado e controle
    core/
      state-machine/    # máquina de estados reutilizável
      components/       # Health, Hitbox, Hurtbox, Knockback, HitFlash
    player/             # jogador e seus estados
    enemies/            # EnemyBase + uma pasta por inimigo
    bosses/
    abilities/
    boons/
    world/
      rooms/            # um arquivo de dados por sala
      props/            # portas, alavancas, altares, quebráveis
    scenes/             # cenas do Phaser
    ui/                 # HUD, mapa, pausa, diálogo, escolha de bênção
    data/               # arquivos JSON com todos os números
  tests/
```

**Regras obrigatórias:**

1. **Números ficam em arquivos JSON em `src/data/`**, com tipos validados, nunca soltos no código. Quero poder pedir "aumente o dano das garras" e você mudar só um número.
2. **Composição antes de herança.** Jogador, inimigos e chefes usam os mesmos componentes de vida, hitbox e hurtbox.
3. **Máquina de estados** para jogador, inimigos e chefes, com um arquivo por estado.
4. **Sistemas conversam por eventos** no EventBus. A interface nunca acessa o jogador diretamente.
5. **Visual separado da lógica.** Trocar o placeholder por sprite final não pode exigir mudança na lógica.
6. **Cada sala é um arquivo de dados independente**, com ID único e portas com ID. Deve ser possível abrir qualquer sala direto pelo link, como `?room=S4`.
7. **Save com número de versão**, em JSON no armazenamento do navegador. Inclua nas opções "copiar save" e "colar save", porque limpar os dados do navegador apaga o progresso.

## 5. Jogador

### Movimento (valores iniciais)

| Parâmetro | Valor |
|---|---|
| Velocidade de corrida | 150 px/s |
| Altura do pulo | 64 px (4 tiles) |
| Tempo até o topo | 0,36 s |
| Gravidade na queda | 1,5x a da subida |
| Pulo duplo (desbloqueável) | +48 px (3 tiles) |
| Dash | 72 px em 0,18 s |
| Invencibilidade do dash | 0,15 s |
| Recarga do dash | 0,45 s |
| Coyote time | 0,10 s |
| Buffer de comandos | 0,12 s |

Calcule gravidade e velocidade inicial a partir da altura e do tempo. Pulo de altura variável: soltar o botão corta a subida. Um dash no ar por salto.

### Combate

**Garras (ataque principal): rápidas, de perto, agressivas**

| Golpe | Dano | Preparação | Alcance | Visual |
|---|---|---|---|---|
| 1. Rasgo diagonal | 8 | 0,07 s | 34 px | Três riscos curvos |
| 2. Rasgo inverso | 8 | 0,07 s | 34 px | Três riscos no sentido oposto |
| 3. Dilacerar (duas mãos) | 16 | 0,16 s | 44 px | Riscos cruzados em X, pequeno avanço |
| Aéreo: rasgo descendente | 10 | 0,08 s | 36 px | Arco de cima para baixo |

Cada acerto das garras dá 8 de fervor.

**Corte Dimensional (golpe pesado)**

- Custa **40 de fervor**. Sem fervor suficiente, o botão avisa e nada é gasto.
- **Preparação de 0,45 s:** ele puxa a garra para trás, o som abafa e uma linha fina marca onde o corte vai passar. Pode ser interrompido se levar dano; nesse caso, devolve metade do fervor.
- **Corte:** uma fenda horizontal de 120 px rasga a tela à frente. Atinge todos no caminho e **ignora escudos**.
- **Dano:** 30 de base, sempre **crítico (x2) = 60**. Causa também muito dano de postura.
- **Recuperação de 0,40 s**, que o dash só cancela na segunda metade. É forte, mas errar custa caro.
- **Visual:** fenda violeta com borda branca, o cenário se desloca alguns pixels ao longo do corte e volta ao lugar, hit stop de 0,08 s (era 0,14; o dono sentiu como travadinha). Deve ser o momento mais impressionante do combate.
- Pode ser usado no ar: ele flutua durante a preparação e não ganha altura, para não substituir o pulo duplo.

**Sistema de crítico**

- Crítico multiplica o dano por 2. Número maior em amarelo, som próprio e tremor extra.
- Acontece no Corte Dimensional e no contra-ataque após aparo. Não é sorte: o jogador provoca.
- Multiplicadores de crítico não se somam entre si: o máximo é x2.

**Regras gerais**

- **Cancelamentos:** dash cancela a recuperação das garras, mas não a preparação.
- **Aparo com as garras:** janela de 0,15 s. Se acertar, atordoa o inimigo e garante um contra-ataque crítico. Se errar, 0,35 s de vulnerabilidade.
- **Postura:** inimigos têm barra de postura. Quando zera, podem ser executados com um golpe especial.
- **Peso:** hit stop de 0,03 s (golpe normal) e 0,06 s (golpe forte), recuo, flash branco, partículas e tremor de câmera leve e desligável.
- **Dano recebido:** 0,8 s de invencibilidade.

### Recursos

- **Vida:** 100.
- **Fervor:** 0 a 100. Ganha acertando as garras (8 por acerto), gasta no Corte Dimensional (40).
- **Frascos de cura:** 2 cargas, 35 de vida cada, 0,8 s para usar. Recarregam no altar.
- **Cinzas:** moeda deixada pelos inimigos.

### Morte e progresso

- Ao morrer, volta ao último altar. As cinzas ficam no local da morte e podem ser recuperadas uma vez.
- **Permanentes:** habilidades, atalhos, segredos, mapa e chefes derrotados.
- **Perdidas na morte:** bênçãos.
- O NPC do refúgio muda de fala conforme as mortes e quem matou o jogador. Mínimo de 8 falas.

### Bênçãos (inspiração Hades)

Em dois pontos da fase, o jogador escolhe 1 entre 3 bênçãos sorteadas. Crie 6, com os valores em JSON:

1. O terceiro golpe solta uma onda de impacto.
2. O dash deixa um rastro que causa dano.
3. Aparo perfeito recupera 8 de vida.
4. +25% de dano com menos de 40% de vida.
5. O Corte Dimensional deixa uma fenda aberta que, após 0,6 s, causa mais 15 de dano sem crítico.
6. Executar um inimigo devolve 30 de fervor.

## 6. Inimigos da fase 1

Todo ataque tem aviso visual claro antes de acertar. Nenhum inimigo ataca de fora da tela.

| Inimigo | Vida | Dano | Comportamento | O que ensina |
|---|---|---|---|---|
| Diabrete no chão | 45 | Murro 6, fogo 8 | Anda, dá murros de perto e cospe bola de fogo de longe | Combo e distância |
| Diabrete voador | 40 | Murro 6, fogo 8 | Plana, atira do alto e mergulha para dar um murro | Pulo e ataque aéreo |
| Portador de escudo | 60 | 15 | Bloqueia pela frente | Aparo, dash por trás e Corte Dimensional |
| Sineiro caído (minichefe) | 180 | 20 | Martelada, investida e onda no chão | Tudo junto |

**Detalhes do Diabrete de Cinza**

- É **um inimigo só, com dois modos**. Alguns começam no chão, outros no ar, e ele pode trocar de modo durante a luta: levanta voo se ficar longe por 3 s, pousa depois de errar um mergulho.
- **Murro:** aviso de 0,40 s, alcance de 20 px, recuperação de 0,5 s. Às vezes dá dois murros seguidos.
- **Bola de fogo:** aviso de 0,60 s com a boca brilhando, projétil a 110 px/s em linha reta, que some ao tocar o cenário. Intervalo mínimo de 2,5 s entre disparos.
- **Mergulho com murro (só voando):** aviso de 0,50 s e investida em diagonal. Se errar, fica 0,8 s atordoado no chão.
- **Altura de voo:** no máximo 56 px acima do chão mais próximo, para as garras alcançarem com um pulo simples.
- **Bola de fogo interage:** as garras a destroem; o aparo a devolve e causa 45 de dano, o suficiente para matar um diabrete; o Corte Dimensional atravessa e apaga.
- **Fraqueza:** aguenta um combo de 3 golpes, e aí dá para agarrar ou bater mais uma vez; morre com um Corte Dimensional. Um golpe no ar derruba o voador.
- **Golpes extras (versão 0.5.5):** o brutamontes salta e esmaga (10) ou gira a arma avançando (8); o herege atira três bolas em leque ou ergue três colunas de sangue (10); o portador de escudo dá estocada dupla ou investe com o escudo (12).
- **Hordas (versão 0.5.5):** ondas que saem do chão em S2, S4, S5 e S7, e depois também em V2, V5, V7 e B7. Vencer uma horda devolve um frasco.
- **Grades (versão 0.9.5):** a saída para a próxima sala só abre quando todos os monstros e hordas da sala caem. Na sala do chefe, ninguém sai até vencê-lo.
- **Em grupo:** de 2 a 4 por combate (nas hordas, mais). No máximo 2 atacam ao mesmo tempo e só 1 atira por vez; os outros rondam e provocam.
- Vida, dano, velocidade e chance de cada golpe ficam em JSON, para eu criar variações depois.

## 7. Chefe da fase 1

**500 de vida**, arena de uma tela com chão plano e dois braseiros acesos, um de cada lado. Ele flutua com os pés a no máximo 40 px do chão, ao alcance do pulo simples, e **pousa depois de cada sequência**, abrindo a chance de atacar.

**Lentidão por gelo**

- Os cortes de gelo que acertam deixam o jogador **25% mais lento ao correr por 2,5 s**.
- Não acumula: um novo acerto só reinicia o tempo. Não afeta pulo, dash, ataque nem aparo, para o controle não parecer travado.
- Visual: gelo nas botas e no casaco, rastro azul e ícone na HUD.

**Golpes**

| Golpe | Dano | Aviso | Lentidão | Como responder |
|---|---|---|---|---|
| Corte glacial: lâmina de gelo de perto | 12 | 0,50 s | Sim | Aparar ou dash |
| Crescente: lâmina que cruza a arena a 200 px/s | 10 | 0,60 s | Sim | Pular |
| Fitas cortantes: 3 fitas caem em pontos marcados | 10 cada | 0,80 s | Sim | Sair da marca |
| Rasante: atravessa a arena com as asas abertas | 15 | 0,70 s | Não | Dash através dele |
| Dança do inverno (só na fase B): 3 cortes glaciais seguidos | 12 cada | 0,50 s, depois 0,35 s entre cortes | Sim | Aparar o último o deixa atordoado por 2 s |

**Golpe supremo: Congelamento Atmosférico**

- **Quando usa:** uma vez na passagem para a fase B. Depois, só volta a usar 40 s após o fim do efeito anterior.
- **Preparação de 1,5 s:** ele sobe ao centro, abre as asas, o som some e a tela embranquece pelas bordas. Nesse momento, ele fica ao alcance do pulo.
- **Efeito de 15 s:** o ar da arena congela e causa **2 de dano por segundo (30 no total)**. Um aviso na HUD mostra o tempo restante.
- Esse dano não interrompe ações, não aciona a invencibilidade e **pode matar**.
- **Refúgio no calor:** perto de um braseiro, o dano por segundo para. Cada braseiro protege por 4 s somados e então se apaga. Os dois reacendem quando o efeito termina.
- **Prêmio pela ousadia:** acertar o Corte Dimensional durante a preparação enfraquece o golpe: ainda dura 15 s, mas causa só 1 por segundo.
- Durante o efeito, o chefe continua lutando, com intervalos 30% maiores entre os golpes e sem usar a Dança do inverno.
- O efeito termina na hora se o chefe ou o jogador morrer.
- Visual: partículas de gelo no ar, respiração visível, cristais crescendo nas bordas e fundo azulado. Os avisos de ataque precisam continuar fáceis de ver.

**Fases**

- **Fase A (100% a 50%):** os quatro primeiros golpes.
- **Transição (50%):** ele solta o Congelamento Atmosférico. Recebe dano normalmente, para o Corte Dimensional funcionar.
- **Fase B (50% a 0%):** golpes 15% mais rápidos na recuperação, sem encurtar os avisos, e a Dança do inverno.

**Equilíbrio:** todos os valores em JSON. Meta: vencer entre a 3ª e a 8ª tentativa, com luta de 2 a 3 minutos.

Regras: nunca repetir o mesmo golpe 3 vezes seguidas, deixar sempre ao menos 0,7 s de abertura após cada sequência, barra de vida com nome na tela e recomeço rápido após a morte.

## 8. Mapa da fase 1

Dez salas conectadas. Uma tela equivale a 40x22 tiles.

```
                     [S8 Altar] --- [S9 CHEFE]
                         |
                     [S7 Torre do sino]
                         |  (exige pulo duplo)
[S1]---[S2]----------[S3 REFÚGIO]------[S4 Cripta]
         |               |                 |
   [S10 Segredo]         | (atalho)        |
 (exige pulo duplo)      |                 |
                     [S6 Minichefe]----[S5 Galeria]
```

| Sala | Tamanho (telas) | Conteúdo |
|---|---|---|
| S1 Despertar | 2x1 | Ensina a mover, pular e atacar pelo cenário, com pouco texto |
| S2 Ossuário | 3x1 | Primeiro diabrete sozinho, depois uma dupla no chão e um voador; saliência alta visível que leva à S10 |
| S3 Refúgio | 2x2 | Altar, NPC, atalho trancado e saliência inalcançável que leva à S7 |
| S4 Cripta alagada | 2x1 | Portador de escudo, depois um escudo apoiado por um diabrete voador; primeira bênção |
| S5 Galeria | 1x3 | Descida vertical com plataformas e diabretes voadores |
| S6 Salão do martelo | 1x1 | Minichefe; recompensa: **pulo duplo**; alavanca abre o atalho para a S3 |
| S7 Torre do sino | 1x3 | Subida que testa o pulo duplo; segunda bênção |
| S8 Antecâmara | 1x1 | Altar antes do chefe; tudo coberto de gelo e um braseiro que ensina: perto dele, o frio do corredor não causa dano |
| S9 Nave congelada | 1x1 | Chefe, dois braseiros e fim da fase |
| S10 Relicário | 1x1 | Segredo: +20 de vida máxima |

**Regras de level design:**

- As saliências que exigem pulo duplo têm **6 tiles** de altura. O pulo simples alcança 4, o duplo alcança 7. Garanta que não exista outro jeito de subir.
- Vãos no caminho principal têm no máximo 5 tiles sem exigir dash.
- O jogador deve ver a passagem bloqueada **antes** de ganhar a habilidade.
- É impossível ficar preso em qualquer sala.
- Espinhos causam 15 de dano e devolvem o jogador ao último chão seguro.
- Duração esperada na primeira vez: 15 a 25 minutos.

## 9. Interface, câmera e som

- **HUD:** embaixo, globos de vida e fervor com as habilidades e o tempo de cada uma no meio; frascos, cinzas e bênçãos ativas.
- **Mapa:** mostra só salas visitadas, a posição atual e as passagens bloqueadas já vistas.
- **Menus:** título, continuar, pausa e opções (volume, tela cheia onde o navegador permitir, tremor de câmera, vibração, ajuste dos botões de toque, save).
- **Leitura no celular:** textos grandes e menus que funcionam com o polegar.
- **Câmera:** segue com suavidade, antecipa a direção, respeita os limites da sala e trava na arena do chefe.
- **Som:** deixe o AudioManager e os eventos prontos, com sons provisórios gerados por você. O jogo não pode quebrar se faltar um arquivo de som.

## 10. Arte provisória

- Use formas simples com **silhuetas distintas** e uma paleta coerente. Nada de quadrados iguais.
- Anime por código: esticar e achatar no pulo, inclinação na corrida, rastro no dash, arco no golpe.
- Use ao menos 3 camadas de parallax, luz e névoa para dar clima.
- **Protagonista:** a provisória já deve ter chifres, gola de pelo, casaco rasgado que balança, peito vermelho e garras. Corpo com cerca de 48 px de altura, sem contar os chifres. A caixa de colisão não inclui chifres nem casaco.
- A imagem de referência é uma pose única, não uma folha de animação. Use-a como guia e, se fizer sentido, como retrato nos diálogos e na tela de título, com o fundo branco removido. Não a reduza direto para servir de sprite.
- **Contraste:** ele é quase todo preto. Use fundos frios em tom médio atrás da área de jogo e um contorno de luz fria no personagem, para ele nunca sumir no cenário.
- **Cores com significado:** vermelho é do protagonista, violeta é do Corte Dimensional, amarelo é do crítico, azul-claro é gelo e **laranja é perigo** (avisos de ataque, espinhos e projéteis). Os golpes do chefe são azuis, mas o aviso antes deles é um brilho laranja. Os braseiros usam dourado suave e forma própria, para não parecerem perigo.
- Crie `docs/ART_GUIDE.md` com a lista de animações necessárias, quadros sugeridos, tamanho e nome de cada arquivo, para eu substituir depois.

## 11. Como trabalhar

Trabalhe **uma etapa por vez**. Ao fim de cada etapa: rode o projeto e os testes, corrija os erros, faça um commit, publique, me passe o link, diga em poucas linhas o que ficou pronto e como eu testo no celular, e **pare para eu jogar e aprovar**. Escreva respostas curtas, porque leio em tela pequena.

1. **Fundação:** projeto, pastas, `CLAUDE.md`, serviços, controles de toque, máquina de estados e publicação. Entrega: um link que abre no celular com um bloco que anda e pula pelos botões da tela.
2. **Movimento:** jogador completo em uma sala de teste. Só avance quando estiver gostoso de controlar.
3. **Combate:** garras, Corte Dimensional, crítico, aparo, postura, execução e um boneco de treino.
4. **Inimigos:** o diabrete (chão e voo), o portador de escudo e o minichefe em uma arena de teste.
5. **Mundo:** as dez salas conectadas, altar, save, morte, atalho e mapa.
6. **Progressão:** pulo duplo, bênçãos, NPC e segredo.
7. **Chefe:** luta completa e tela de fim de fase.
8. **Acabamento:** menus, som, efeitos, equilíbrio e correções.

**Regras de conduta:**

- Não deixe funções vazias nem "TODO" dentro de uma etapa dada como pronta.
- Não acrescente sistemas que eu não pedi. Anote ideias em `docs/IDEAS.md`.
- Diga com clareza o que você testou de verdade e o que só eu consigo avaliar jogando.
- Se algo neste documento se contradisser, aponte e sugira uma solução antes de programar.

**Testes automáticos mínimos:** o projeto compila sem erro de tipos; todas as salas carregam sem erro; toda porta leva a uma porta existente; salvar e carregar mantém o progresso; cálculo de dano, crítico, postura, fervor e morte; o Corte Dimensional causa 60 e nunca é usado sem 40 de fervor; a lentidão dura 2,5 s e não acumula; o Congelamento Atmosférico dura 15 s, causa 30 no total e para perto de um braseiro aceso; altura real do pulo simples menor que 6 tiles e do pulo duplo maior que 6.

Se houver um navegador disponível no seu ambiente, teste também em tamanho de celular, com toque simulado, e confira capturas de tela. Se não houver, me avise.

**Menu de debug (abre com `?debug=1` no link, tudo por toque):** mostrar hitboxes e estado atual, mostrar quadros por segundo, teleportar entre salas, ligar invencibilidade, liberar todas as habilidades e copiar o último erro para eu colar aqui.

## 12. A fase 1 está pronta quando

- [ ] Dá para jogar da S1 até derrotar o chefe sem erro nem travamento.
- [ ] O pulo duplo abre de fato caminhos que antes eram impossíveis.
- [ ] Morrer, salvar, fechar e continuar funcionam corretamente.
- [ ] Dá para terminar a fase inteira só com o toque, no celular.
- [ ] O jogo se mantém fluido no meu aparelho.
- [ ] Teclado e controle Bluetooth também funcionam.
- [ ] Dá para criar um inimigo novo copiando uma pasta e editando um JSON.
- [ ] Dá para criar uma sala nova seguindo um passo a passo em `docs/`.

---

## Comece agora

1. Leia tudo e olhe a pasta `references/`, se existir.
2. Resuma em até 10 linhas o que você entendeu e faça no máximo 3 perguntas, só sobre o que realmente impedir o começo.
3. Depois da minha resposta, execute **apenas a Etapa 1** e pare.
