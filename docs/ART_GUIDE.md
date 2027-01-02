# Guia de arte

A arte atual é provisória e desenhada por código. Para trocar por sprites finais, basta uma imagem com a **mesma chave** e os mesmos quadros.
As imagens de guia ficam em `references/`.

## Regras

- Pixel art, sem bordas borradas. Tile de 16x16.
- Personagem olhando para a **direita**; o jogo espelha sozinho.
- Cores com significado: vermelho = protagonista, violeta = Corte Dimensional, amarelo = crítico, azul-claro = gelo,
  **laranja vivo = perigo**. O capim seco é ocre apagado para não confundir.
- Fundos frios em tom médio atrás da área de jogo. O protagonista tem contorno claro.

## Paulinho do Grau (chave `player`)

- Arquivo: `src/player/sprites/hero.png`, 11 colunas, 69 quadros de 159x105, virado para a direita. Pés em (58, 92).
- Veio do vídeo do dono (`references/paulinho-espada.mp4`, ampliado 3 vezes). Só foi tirado o fundo cinza e o ruído da compressão.
- Ordem: 0-5 parado, 6-11 corrida, 12-19 corte de cima, 20-29 corte de lado, 30-41 estocada, 42-50 meia-lua, 51-57 queda com a espada, 58-65 chama na mão (cura), 66-68 pirueta.
- Que quadro cada ação usa: `heroArt.ts`. Velocidades: `playerView.json`.

## Boneco de treino (chave `training-dummy`)

Quadro de **88x72 px**, chão na linha 68 e centro na coluna 44. Desenho em `src/enemies/training-dummy/dummyArtist.ts`.
Quadros: `still-` (parado) ou `armed-` (com maça) mais `idle`, `stunned`, `broken`; `armed-windup`, `armed-active`, `armed-recovery`; e `fallen`.

## Inimigos da fase 1

Desenhos do dono, em `src/enemies/sprites/`, iguais a `references/inimigos-fase1.jpg` (só virados para a direita). **Não repintar.**

| Arquivo | Tamanho | Na tela | Inimigo |
|---|---|---|---|
| `flail-brute`, `club-brute` | 27x34, 24x33 | 1,5x | Brutamontes do chão |
| `heretic` | 37x51 | 1,5x | Herege voador |
| `brown-pikeman`, `black-pikeman` | 40x36, 40x35 | 1,5x | Lanceiros |
| `projectile` | 34x28 | 1x | `fireball`, `shockwave` (desenhados por código) |

O Demônio de Chifres tem folha própria, feita dos GIFs do dono: `src/enemies/bell-ringer/images/demon.webp`, na escala 2x. Não repintar.

As animações só deslocam partes inteiras (`poses.ts`). Todo golpe tem três quadros: preparação (com uma **brasa laranja** na arma), acerto e recuperação.
Para trocar um desenho, substitua o PNG e confira em `enemyArt.ts` o tamanho, o centro e as caixas das pernas.

## Efeitos de combate

Desenhados em `src/effects/effectArt.ts`: `fx-slash` (96x80, 4 quadros por golpe), `fx-digits` (7x9, de 0 a 9) e `fx-spark` (3x3).
Cores com significado: vermelho é o Paulinho, violeta é o Corte Dimensional, amarelo é crítico, laranja vivo é perigo.

## Cenário da fase 1: cemitério do mosteiro

| Chave | Tamanho | Conteúdo | Velocidade do parallax |
|---|---|---|---|
| `bg-sky` | 1024x360 | Nuvens verde-claras em camadas, com borda serrilhada | 0,03 |
| `bg-far` | 1024x512 | Mosteiro e túmulos quase sumidos na névoa | 0,12 |
| `bg-middle` | 2048x512 | Lápides, cruzes, monumento e capim queimado | 0,35 |
| `bg-fog` | 512x128 | Névoa em pedaços, usada em quatro faixas | 0,2 a 1,15 |
| `tiles` | 800x16 | Todas as bordas de pedra (`tileArt.ts`), em 3 versões; depois pedra funda e breu | 1 |

Partes que se mexem (quadros chamados `tipo-balanço`, do vento para a esquerda ao vento para a direita):

| Chave | Quadro | Conteúdo |
|---|---|---|
| `bg-clouds` | 1024x256 | Nuvens que andam devagar |
| `bg-tree` | 340x270 | 3 árvores da névoa x 7 balanços |
| `bg-giant-tree` | 470x290 | 2 troncos escuros da frente, com luz quente na beirada |
| `bg-wisp` | 26x32 | Fogo-fátuo, 6 quadros |
| `bg-bell` | 11x13 | Sino do mosteiro |
| `grass` | 34x26 | 8 moitas x 7 balanços: 4 no sol, 4 na sombra |
| `fx-blood` | 26x16 | Gotas, manchas, escorridos e pedaços (`bloodArt.ts`) |
| `gloom`, `fx-glow`, `ground-shadow`, `overhang-shadow` | vários | Luz e sombra (`shadowArt.ts`) |
| `crow` | 20x16 | `rest`, `look`, `peck`, `up`, `middle`, `down` |
| `fg-front` | 120x84 | Silhuetas na frente de tudo, 4 tipos x 7 balanços |
| `fx-leaf`, `fx-puff` | 5x3, 9x7 | Folha e poeira, em branco: a cor vem na hora |

O modelo é o primeiro quadro de `references/cenarios-por-fase.jpg`, e as cores foram medidas nele: fundo claro e enevoado, pedra
escura na frente e capim laranja só onde o sol bate. O personagem escuro sempre fica contra o fundo claro.

As camadas se repetem para os lados sem emenda. Só a parte de cima (360 px) aparece na tela.

## Referência de cenário por fase (`references/cenarios-por-fase.jpg`)

De cima para baixo:

1. **Cemitério com névoa:** verde-água, túmulos, árvores secas, capim seco. É o clima da fase 1, que esfria e congela perto do chefe.
2. **Cripta roxa:** colunas quebradas, caveiras e um braseiro grande.
3. **Capela dos vitrais:** pedra azulada, estátuas, vitrais coloridos e um selo dourado.
4. **Caverna dos mortos:** marrom e âmbar, raízes, velas e túmulos.
5. **Árvore antiga:** lua enorme, ruínas e folhas em brasa.

Só o clima e as cores servem de inspiração; o desenho final precisa ser original.

## Cripta, gelo e objetos

- `cryptArt.ts`: parede com janelas em arco (`bg-crypt-wall`, `bg-frost-wall`) e colunas (`bg-crypt-columns`, `bg-frost-columns`), 512x320, que se repetem nos dois sentidos. As cores ficam em `CRYPT` e `FROST`.
- `propArt.ts`: folha `props`, quadros de 80x88, chão na linha 84 e centro na coluna 40: `altar`, `lever-off`, `lever-on`, `statue`, `candles`, `skulls`, `gate-closed`, `gate-open`. Também `fx-flame` (4 quadros), `spikes` e `water`.
- Chama de vela é dourada e apagada; laranja vivo continua só para perigo.

## Salão do demônio (`references/cenario-chefe.png`)

- Tema `blood`, em `bloodHallArt.ts` e `BloodHall.ts`. Refeito por código a partir da imagem do dono; o personagem da imagem não entra.
- `bg-hall-wall` (736x272): blocos grandes azul-petróleo e a porta com a caveira. `bg-hall-columns` (368x272): coluna, viga, ossos e sangue.
  `hall-floor` (368x64): lajes azuladas. A última linha da parede e das colunas é a linha do chão.
- Cores: pedra `#0C1418`, rejunte `#150606`, coluna `#45605A` / `#A9C6BF`, sangue `#270706` a `#E02A1C`, osso `#ECE4D2`.

## Mortes em pedaços

- `effects/BrokenBody.ts` move pedaços de um corpo: juntos ou arrancados, com queda e sangue.
- Demônio: `sprites/demonParts.ts` só corta o desenho original. Paulinho: `player/heroParts.ts` corta o quadro parado e põe sangue na beirada.
  **Se o desenho do Paulinho mudar, refaça os cortes em `partAt`.**

## Vale do Enxofre

Pintado por nós no estilo das referências do dono, que são de outros autores e por isso não entram no projeto.

- **Ambientes:** `src/world/vale/images/<ambiente>-<camada>.webp`, 1024x448, repetindo de lado, com a linha do chão em y = 392. Camadas: `far`, `canopy` (só na floresta), `mid` e `near`.
- **Pedras:** `<ambiente>-tiles.webp`, 32 colunas (pedaços de um desenho de 128x64) por 19 linhas: 16 bordas, sombra, breu e a franja que pende.
- **Peças vivas:** `props.webp` e `propsAtlas.json`. `livingSpots.json` diz onde cada uma fica no fundo.
- **Monstros:** `src/enemies/fiend/images/`, uma folha e um JSON por monstro.
- **Chefe:** `widow.png` e `moves.webp`, em `src/enemies/widow/images/`, são os GIFs do dono, pixel por pixel. Não repintar. Ácido, garras, cabelo e ossos são folhas separadas, pintadas por nós.
- **Ninho:** `nest.webp` (casulos, teias e ovos).
- Regra do lugar: textura em tudo, sangue em tudo e sempre algo se mexendo.

## Vômito do Belzebu

- **Regra do dono:** muito contraste, sombra pesada, textura em tudo e sangue. Só se vê bem o que está perto de vela, tocha, vitral ou lua.
- **Adro (`terrace`):** lua laranja enorme, que às vezes abre um olho; céu roxo, catedral carmesim ao longe, torres com vitral aceso, estátuas chorando sangue e gárgulas que vomitam.
- **Campanário (`belfry`):** tijolo verde-escuro, sinos de bronze que balançam, com um enforcado no lugar do badalo, engrenagens e vitrais quebrados com o céu vermelho atrás.
- **Salão da fonte (`fountain`):** tijolo em brasa, raízes de carne, espinheiros e a fonte com três mortos que respiram e choram sangue.
- Camadas de 1024 x 448, com o chão pintado na linha 392, como no Vale.

## Inferno Absoluto

Três ambientes, a partir das imagens do dono, pintados por nós no mesmo estilo (as referências parecem ser de jogos: não copiar).

- **Portão (`gate`):** céu vermelho, cidade queimada, muralha de pedra com três caveiras que vomitam sangue, dentes de lança e pedras flutuando.
- **Caverna (`lava`):** cascatas de lava que nunca param atrás da rocha, rostos com chifres esculpidos, teto negro. Os buracos são lava.
- **Trono (`throne`):** parede de costelas roxas, janelas em fogo, espinhos de cristal, luz rosada do teto e o rei encapuzado, que abre os olhos.
