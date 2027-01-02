# Como criar uma sala nova

1. Copie um arquivo de `src/world/rooms/` (por exemplo `S4.json`) e troque o `id` e o nome do arquivo. A sala entra no jogo sozinha.
2. Desenhe os `tiles`, um caractere por tile de 16 px. Uma tela tem 40 x 22.
   `#` parede, `.` vazio, `^` espinhos, `~` água rasa (enfeite).
3. Preencha os campos:
   - `world`: mundo da sala (`id` em `worlds.json`). `null` = sala de teste. Portas não levam de um mundo para outro.
   - `theme`: `graveyard` (ao ar livre), `crypt` (pedra e janelas) `frost` (gelo) ou `blood` (salão do demônio; só para salas de chão plano, com uns 17 tiles de altura livre).
     No Vale: `swamp` (floresta), `waxcave` (caverna de cera) e `titans` (pântano dos gigantes).
     No Vômito do Belzebu: `terrace` (adro; a primeira linha é céu e não aparece), `belfry` (campanário) e `fountain` (salão da fonte).
     No Inferno Absoluto: `gate` (portão das caveiras), `lava` (caverna; `^` vira lava) e `throne` (salão do trono).
   - `map`: canto da sala no mapa, em telas. `null` deixa fora do mapa (salas de teste).
   - `doors`: portas na borda, de mão dupla. **Entrada na esquerda, saída na direita.**
     `needs` diz a habilidade necessária para alcançar. `gate` é a marca que destranca uma passagem no meio da sala. `seal` é a marca que derruba as estacas de uma saída da borda.
   - `enemies`: `once` é a marca gravada quando ele morre para sempre.
   - `hordes`: emboscadas. Ao pisar em `area`, as `waves` saem do chão, uma depois da outra. Todos nascem em pé sobre chão firme, até os que voam. `again: false` = não volta depois de vencida.
     A saída da direita só abre quando todos os monstros e hordas caem: todos precisam ficar em lugar alcançável.
   - `props`: `altar`, `lever` e `portal` se usam, `oldRinger` (a sineira), `shrine` (sino da bênção) e `relic` também; `statue`, `candles`, `skulls`, `fountain` e `throne` são enfeite. A alavanca, o portal e a relíquia ligam `flag` e podem exigir `needs`; o portal só aparece com `needs`.
   - `hints`: texto curto que aparece na faixa de tiles de `x` até `x + w`.
4. Medidas: pulo simples sobe 4 tiles, pulo duplo sobe 7. Saliência que exige pulo duplo tem **6**. Buraco do caminho principal: até 5.
   Deixe **3 tiles livres** embaixo de plataformas, senão o Paulinho não passa.
5. Rode `npm test`. `tests/world.test.ts` joga a sala com a física real e avisa se algo é inalcançável ou se dá para ficar preso.
6. Veja no celular com `?room=ID` no fim do link.
