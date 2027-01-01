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

Quadro de **96x84 px**. O chão fica na linha 80 e o centro do corpo na coluna 48. Corpo com cerca de 48 px, sem contar os chifres.
Nome de cada quadro: `animação-número`, começando em 0. Exemplo: `run-3`.

| Animação | Quadros | Repete | Quando |
|---|---|---|---|
| `idle` | 16 | sim | Parado: respira, mexe as garras e pisca |
| `run` | 12 | sim | Correndo |
| `jump` | 4 | sim | Subindo |
| `apex` | 4 | sim | No topo do pulo |
| `doubleJump` | 8 | não | Casaco batendo como asas |
| `fall` | 4 | sim | Caindo |
| `land` | 5 | não | Tocando o chão |
| `turn` | 3 | não | Virando durante a corrida |
| `dash` | 4 | sim | Avanço rápido |
| `attack1`, `attack2`, `attack3` | 9 | não | Combo de garras |
| `airAttack` | 9 | não | Garra no ar |
| `dimensional` | 9 | não | Corte Dimensional |
| `parry` | 9 | não | Aparo |
| `execute` | 9 | não | Execução |
| `hurt` | 4 | não | Levando dano |
| `dead` | 9 | não | Caindo |

Nos golpes, os quadros 0 a 2 são a preparação, 3 e 4 o acerto, 5 a 8 a recuperação. A duração vem de `src/data/combat.json`.

As velocidades ficam em `src/data/playerView.json`. As poses ficam em `src/player/heroPoses.ts` e o desenho em `src/player/heroArtist.ts`.

## Boneco de treino (chave `training-dummy`)

Quadro de **88x72 px**, chão na linha 68 e centro na coluna 44. Desenho em `src/enemies/training-dummy/dummyArtist.ts`.
Quadros: `still-` (parado) ou `armed-` (com maça) mais `idle`, `stunned`, `broken`; `armed-windup`, `armed-active`, `armed-recovery`; e `fallen`.

## Inimigos da fase 1

Poses em `impArtist.ts`, `shieldArtist.ts` e `ringerArtist.ts`, sempre olhando para a direita. Todo golpe tem três quadros:
preparação (com algo **laranja aceso**), acerto e recuperação.

| Chave | Quadro | Pés em | Animações |
|---|---|---|---|
| `imp` | 76 x 64 | 38, 54 | idle, walk, fly, punch, spit, dive, laugh, scared, hurt, stunned, broken |
| `shield-bearer` | 128 x 80 | 64, 74 | idle, walk, turn, thrust, hurt, stunned, broken |
| `bell-ringer` | 190 x 128 | 95, 120 | idle, walk, hammer, quake, chargeReady, charge, stunned, broken |
| `projectile` | 34 x 28 | meio | fireball, shockwave |

## Efeitos de combate

Desenhados em `src/effects/effectArt.ts`: `fx-slash` (96x80, 4 quadros por golpe), `fx-digits` (7x9, de 0 a 9) e `fx-spark` (3x3).
Cores com significado: vermelho é o Paulinho, violeta é o Corte Dimensional, amarelo é crítico, laranja vivo é perigo.

## Cenário da fase 1: cemitério do mosteiro

| Chave | Tamanho | Conteúdo | Velocidade do parallax |
|---|---|---|---|
| `bg-sky` | 800x360 | Céu esverdeado com névoa | fixo |
| `bg-far` | 1024x512 | Mosteiro, colinas e árvores ao longe | 0,12 |
| `bg-middle` | 1024x512 | Túmulos, cruzes e monumento | 0,35 |
| `bg-fog` | 512x128 | Névoa, usada em duas faixas | 0,4 e 0,7 |
| `tiles` | 32x16 | Quadro 0: chão. Quadro 1: parede | 1 |
| `wall` | 16x16 | Parede em volta da sala | 1 |

Partes que se mexem (quadros chamados `tipo-balanço`, do vento para a esquerda ao vento para a direita):

| Chave | Quadro | Conteúdo |
|---|---|---|
| `bg-clouds` | 1024x256 | Nuvens, em duas faixas que andam |
| `bg-tree` | 410x270 | 2 árvores x 9 balanços |
| `bg-wisp` | 26x32 | Fogo-fátuo, 6 quadros |
| `bg-bell` | 11x13 | Sino do mosteiro |
| `grass` | 24x18 | 6 tufos x 7 balanços |
| `crow` | 20x16 | `rest`, `look`, `peck`, `up`, `middle`, `down` |
| `fg-front` | 120x84 | Silhuetas na frente de tudo, 4 tipos x 7 balanços |
| `fx-leaf`, `fx-puff` | 5x3, 9x7 | Folha e poeira, em branco: a cor vem na hora |

As camadas se repetem para os lados sem emenda. Só a parte de cima (360 px) aparece na tela.

## Referência de cenário por fase (`references/cenarios-por-fase.jpg`)

De cima para baixo:

1. **Cemitério com névoa:** verde-água, túmulos, árvores secas, capim seco. É o clima da fase 1, que esfria e congela perto do chefe.
2. **Cripta roxa:** colunas quebradas, caveiras e um braseiro grande.
3. **Capela dos vitrais:** pedra azulada, estátuas, vitrais coloridos e um selo dourado.
4. **Caverna dos mortos:** marrom e âmbar, raízes, velas e túmulos.
5. **Árvore antiga:** lua enorme, ruínas e folhas em brasa.

Só o clima e as cores servem de inspiração; o desenho final precisa ser original.
