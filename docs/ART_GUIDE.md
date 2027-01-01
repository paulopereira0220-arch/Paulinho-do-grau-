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

| Animação | Quadros hoje | Sugestão final | Velocidade (quadros/s) | Quando |
|---|---|---|---|---|
| `idle` | 6 | 6 | 6 | Parado, respirando, casaco balançando |
| `run` | 8 | 8 | 14 | Correndo, inclinado, casaco para trás |
| `jump` | 1 | 2 | 1 | Subindo |
| `doubleJump` | 4 | 4 | 12 | Casaco aberto como asas |
| `fall` | 2 | 2 | 8 | Caindo, casaco subindo |
| `dash` | 2 | 3 | 16 | Avanço rápido, rente ao chão |
| `attack1`, `attack2`, `attack3` | 3 | 5 | por fase | Combo de garras |
| `airAttack` | 3 | 4 | por fase | Garra no ar |
| `dimensional` | 3 | 8 | por fase | Corte Dimensional |
| `parry` | 3 | 3 | por fase | Aparo |
| `execute` | 3 | 6 | por fase | Execução |
| `hurt` | 1 | 2 | 1 | Levando dano |
| `dead` | 1 | 5 | 1 | Caído |

"Por fase": quadro 0 na preparação, 1 no acerto e 2 na recuperação. A duração vem de `src/data/combat.json`.

As velocidades ficam em `src/data/playerView.json`. As poses ficam em `src/player/heroPoses.ts` e o desenho em `src/player/heroArtist.ts`.

## Boneco de treino (chave `training-dummy`)

Quadro de **88x72 px**, chão na linha 68 e centro na coluna 44. Desenho em `src/enemies/training-dummy/dummyArtist.ts`.
Quadros: `still-` (parado) ou `armed-` (com maça) mais `idle`, `stunned`, `broken`; `armed-windup`, `armed-active`, `armed-recovery`; e `fallen`.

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
| `bg-near` | 1024x512 | Árvores secas | 0,6 |
| `tiles` | 32x16 | Quadro 0: chão. Quadro 1: parede | 1 |
| `grass` | 96x16 | 6 tufos de capim | 1 |
| `wall` | 16x16 | Parede em volta da sala | 1 |

As camadas se repetem para os lados sem emenda. Só a parte de cima (360 px) aparece na tela.

## Referência de cenário por fase (`references/cenarios-por-fase.jpg`)

De cima para baixo:

1. **Cemitério com névoa:** verde-água, túmulos, árvores secas, capim seco. É o clima da fase 1, que esfria e congela perto do chefe.
2. **Cripta roxa:** colunas quebradas, caveiras e um braseiro grande.
3. **Capela dos vitrais:** pedra azulada, estátuas, vitrais coloridos e um selo dourado.
4. **Caverna dos mortos:** marrom e âmbar, raízes, velas e túmulos.
5. **Árvore antiga:** lua enorme, ruínas e folhas em brasa.

Só o clima e as cores servem de inspiração; o desenho final precisa ser original.
