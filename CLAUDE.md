# Paulinho do Grau

Metroidvania 2D em Phaser 3 + TypeScript + Vite, jogado no navegador do celular.
O documento completo do jogo é `docs/GDD.md`. Ele manda sobre qualquer dúvida de design.

## Com quem você está falando

- O dono do projeto é iniciante e usa **só o celular**. Nunca peça para instalar programas ou abrir terminal.
- Responda em português do Brasil, com frases simples e respostas curtas, um passo por vez.
- Código e nomes de arquivos em inglês; comentários em português.

## Como trabalhar

- Uma etapa por vez (seção 11 do GDD). No fim de cada etapa: testes, commit, publicação, link, e **pare para aprovação**.
- Sem funções vazias, sem "TODO" e sem sistemas que não foram pedidos. Ideias vão para `docs/IDEAS.md`.
- Não acrescente bibliotecas sem aprovação. No jogo só entra o Phaser; Vite, Vitest e TypeScript são ferramentas.
- A cada publicação com mudanças, aumente a versão em `package.json` (ela aparece na tela de título).

**Etapa atual:** cenário do Inferno Absoluto, o último mundo (0.14.0), esperando aprovação. Salas ainda vazias, de propósito. Depois os monstros, um por um, pelos GIFs do dono, e o chefe.
O dono pediu que este mundo tenha **mapa maior e mais inimigos** que os outros: são 12 salas compridas, com arenas; ao pôr os monstros, usar mais deles por sala e hordas maiores.
Aprovado na 0.13.0: movimentos novos do Demônio de Chifres e da Viúva e a cutscene do portal do Belzebu.
Mais à frente: polimento (opções, copiar o save) e o APK.

## Comandos

| Comando | Para quê |
|---|---|
| `npm run dev` | Roda o jogo durante o desenvolvimento |
| `npm test` | Testes automáticos |
| `npm run build` | Confere os tipos e compila para `dist/` |
| `npm run test:phone` | Joga em um navegador de tamanho de celular com toque simulado. Rode `npm run build` antes. Se o Playwright não for encontrado, use `NODE_PATH=$(npm root -g)` na frente. Capturas em `test-results/` |

## Publicação

Todo envio roda os testes. Só a `main` vai para o GitHub Pages, por `.github/workflows/deploy.yml`.
Link: https://paulopereira0220-arch.github.io/Paulinho-do-grau-/

Opções no link: `?debug=1` abre o menu de debug; `?room=T2` abre direto em uma sala (sem mexer no save); `?res=1` usa a resolução simples.

## Arquitetura

- `src/App.ts` monta tudo e controla título -> jogo -> título. As peças são passadas pelo objeto `Services`.
- `src/data/*.json` guarda **todos os números**. `src/data/index.ts` valida cada arquivo ao abrir.
- `src/services/EventBus.ts` lista todos os eventos. A interface só fala com o jogo por eventos e serviços.
- `src/input/InputManager.ts` é a única fonte de comandos. Toque, teclado e controle só chamam `press` e `release`.
- `RoomScene.step()` roda 60 vezes por segundo em qualquer tela: comandos, lógica e física, nesta ordem.
  **Toda regra de jogo entra no passo fixo.** `update()` serve só para desenho.
- Lógica e desenho separados: `Player` (lógica, testável sem Phaser) e `PlayerView` (desenho).
- Estados: um arquivo por estado, usando `core/state-machine/StateMachine.ts`.
- Jogador: `PlayerMotor` cuida da velocidade e dos tempos (coyote, recarga); `states/transitions.ts` reúne as saídas comuns.
- Combate: `core/combat/CombatSystem.ts` resolve quem acerta quem; `AttackTimeline` conta preparação, acerto e recuperação;
  `PlayerCombat` guarda o golpe atual. Números em `combat.json`. Vida e fervor ficam em `services/Vitals.ts`, fora da sala.
- Inimigos: uma pasta por tipo em `src/enemies/` (lógica, estados, desenho). `shared/BaseEnemy.ts` tem vida, postura, corpo,
  golpes e os estados comuns (ferido, atordoado, quebrado, morrendo). `shared/Pack.ts` limita o grupo: 2 atacam, 1 atira.
  Projéteis em `projectiles/`. Números em `src/data/enemies/`.
- **Desenho dos inimigos:** são PNGs do dono em `src/enemies/sprites/`, copiados pixel por pixel de `references/inimigos-fase1.jpg`.
  **Nunca repintar nem redesenhar.** `rig.ts` anima só movendo partes inteiras (pernas, tronco, inclinação); as poses ficam em `poses.ts`
  e o tamanho, em `scale` de `enemyArt.ts` (múltiplos de 0,5). `tests/sprites.test.ts` garante que nenhum pixel muda.
- **Inimigo novo:** copie a pasta `shield-bearer` e o `shieldBearer.json`; depois registre o esquema em `data/index.ts`,
  o nome em `ENEMY_KINDS`, o desenho em `sprites/enemyArt.ts` e a fábrica em `createEnemy.ts`. Variação só de números: basta outro JSON
  (o herege voador é um `Imp` com `heretic.json`).
- Tela: o jogo pensa em 360 px de altura, mas é desenhado com 2 pixels por pixel (`resolution` em `App.ts`, `core/GameCamera.ts`).
  Use `viewOf(scene)`, nunca `camera.width`. `?res=1` força a simples.
- **Fluidez** (o dono reclamou de travadinhas; não desfazer):
  - Posição de quem se mexe usa `snap` (`core/pixelSnap.ts`), nunca `Math.round`: arredondar para o pixel do jogo faz o passo sair 2, 3, 2, 3.
  - `core/FramePacer.ts` conta quadros atrasados: em tela rápida passa a desenhar metade, em ritmo igual; se não bastar, a resolução cai para 1.
  - `prepareTextures` deixa na memória só os desenhos do mundo atual (`world/cast.ts`). Desenho novo entra no grupo do ambiente ou do inimigo, em `placeholderTextures.ts`.
  - Na interface durante o jogo, nada de animação sem fim nem de medir a tela (`offsetWidth`).
- Efeitos: `src/effects/CombatEffects.ts` só escuta eventos. Nenhuma regra de jogo entra ali.
- Sangue: `src/effects/Blood.ts` (gotas, manchas, pedaços e poças, tudo reaproveitado). Quantidades em `effects.json`. `bleeds` diz quem sangra.
- Luz e sombra: `GroundShadows.ts` (sombra dos personagens), `RoomView.ts` (sombra das plataformas), `gloom` (breu em volta do Paulinho).
- Cenário vivo: `src/world/scenery/`. `Wind` é o vento único; capim, árvores e folhas obedecem a ele. Números em `scenery.json`.
  Cada desenho tem quadros prontos (`livingArt.ts`) e em jogo só se troca o quadro. É só enfeite, sem regra de jogo.
- **Desenho do Paulinho:** `src/player/sprites/hero.png`, 69 quadros do vídeo do dono (`references/paulinho-espada.mp4`), pixel por pixel. **Não repintar.**
  `heroArt.ts` diz que quadros cada animação e cada golpe usa; a velocidade fica em `playerView.json`. O rastro da espada já vem no desenho.
  `heroParts.ts` corta o quadro parado para a cena do demônio.
- **Barra do chefe:** `src/ui/images/boss-frame.webp` (moldura vazia) e `boss-blood.webp` (sangue), da imagem do dono. O CSS corta o sangue pela variável `--health`.
- **Tela de início:** `src/ui/TitleScreen.ts` (nome e menu) e `src/ui/title/DemonArt.ts`, que toca o **GIF do dono, pixel por pixel** (`demon.webp`, de `references/inicio-demonio.gif`). **Não repintar.** Números em `title.json`.
  O dono pediu o menu **básico**: só Continuar, Novo jogo e Tela cheia. Perfil, loja e conquistas ficam nas abas da tela seguinte. Não voltar a pôr botões ali.
  Fluxo: início -> escolha de herói -> escolha de mundo -> jogo. `Voltar` desce um passo.
- **Escolha de herói:** aba "Heróis" do `HeroScreen` (`HeroesPage.ts`), que só existe antes de jogar (`HeroPick`). Em jogo novo, as outras abas somem. Heróis em `data/heroes.json`; `soon` são as vagas em sombra.
  No meio, `HeroFigure` toca o **GIF do dono sem mudar nada** (`paulinho-live.webp`, sem perdas, de `references/heroi-selecao.gif`). Ao ser escolhido, ele surge na imagem de energia do dono (`paulinho-burst.webp`), que tem a mesma pose do primeiro quadro. **Não repintar.** Ali a espada é sempre a do GIF; a equipada aparece na ficha e no Perfil.
  O rosto do quadradinho (`paulinho.webp`) é `references/heroi-avatar.png`.
  O Paulinho 3D do Perfil (`title/images/hero.webp`, recorte da imagem do dono) é o `HeroPortrait`, que muda de página junto com a aba; na escolha de herói ele desenha só o círculo de runas (`clear`). `sway.png` diz o que o vento mexe (vermelho = capa, verde = cabelo, azul = saia).
- **Barraca da loja:** `ui/hero/ShopStall.ts`, só desenho, pintado por nós em camadas (`hero/images/stall`) em uma cena de 1000 x 470 pontos (`--u`, no CSS). **Seu Nonato** (nome nosso) fala as frases de `data/merchant.json`, de até 45 letras.
- **Escolha de mundo:** `src/ui/worlds/WorldScreen.ts`, depois de Jogar, Continuar ou Novo jogo. Mundos em `data/worlds.json`; a regra de abrir fica em `world/worlds.ts`.
  Cada mundo abre com a marca `worldFlag(id)` do anterior no save, gravada ao entrar no portal do chefe (objeto `portal` da sala, com `flag` e `needs`). Mundo aberto com `start: null` avisa que ainda está sendo criado.
- **Portal do chefe:** regra em `Exploration` (`openPortal`, `cross`), desenho em `world/PortalView.ts`. Depois do escuro, `App.leaveByPortal` abre a escolha de mundo e
  `ui/worlds/ChainBreak.ts` mostra as correntes do próximo mundo se quebrando (`brokenChains.ts` corta a imagem em pedaços). Só na primeira vez.
- **Hordas:** `hordes` no arquivo da sala; regra em `world/Hordes.ts`, desenho em `effects/Summoning.ts`. A sala cria os monstros em `RoomScene.addEnemy`. `again: false` é horda que não volta depois de vencida.
- **Grades nas portas:** regra em `world/Locks.ts`, desenho em `RoomProps` (`bars`). A saída da direita só abre sem monstros nem hordas; a marca `limpa:<sala>` no save a deixa aberta para sempre. Com chefe vivo, fecham todas as portas.
  Chefe novo: ponha o nome em `BOSSES` e um `once` na sala. Salas de teste nunca fecham. `tests/world.test.ts` garante que todo monstro é alcançável.
- **Agarrão:** botão Agarrar. Apertado no meio de um golpe, emenda nele. A mão conta até a borda do corpo nos monstros largos. Regra em `PlayerCombat` (`beginGrab`, `advanceGrab`) e `GrabState`; o inimigo fica no estado `grabbed`. Momentos em `grab`, no `combat.json`.
  O movimento da cena é calculado em `core/combat/grabScript.ts`, igual para a regra e o desenho. `effects/GrabbedBody.ts` mostra o inimigo em pedaços (`sprites/victimParts.ts`)
  e `player/GrabArm.ts`, o braço. Inimigo novo só pode ser agarrado se tiver `head` no `rig` de `enemyArt.ts`.
- **Barra de vida:** `src/ui/Hud.ts`, embaixo: globo de vida, globo de fervor e seis habilidades com o tempo de espera.
  Os tempos vêm de `Player.waits` pelo evento `player:waits`. A moldura `hud-frame.webp` tem 654 x 164 pontos; no CSS, `--u` é um ponto.
- **Espadas:** `data/swords.json` (preço, números, poder e especial) e `src/weapons/`. `Armory` cuida de moedas, compra e troca; `SwordPowers`, dos poderes;
  `Specials`, dos golpes especiais (só regra); `effects/SpecialsView.ts` desenha cada um. Fogo, veneno e frio ficam em `core/combat/Afflictions.ts`.
  O `hero.png` não muda: em jogo, `swordArt.ts` faz uma cópia sem a espada (`blade-mask.png`) e `HeldSword` desenha a equipada no punho (`bladeGrip.json`).
- **Loja e mochila:** `ui/hero/shopItems.ts` descreve tudo o que se compra (`ShopItem`); `ShopPage` e `ProfilePage` só mostram. Coisa nova na loja = mais um item lá.
- **Arcos:** `data/bows.json` e `weapons/Arrows.ts` (mira sozinho, voo e poder; só regra). `ShootState` é o estado, `player/HeldBow.ts` desenha o arco na mão e `effects/ArrowsView.ts`, as flechas.
  A pose são os quadros 30 e 31 do `hero.png`, sem a espada. Tiro, poça e onda têm `isShot`, para o arco não mirar neles. O botão Flecha só aparece com um arco equipado.
- **Artefatos:** `data/artifacts.json` (texto, preço, número e quantos ao mesmo tempo) e `src/artifacts/ArtifactPowers.ts`. Os de moeda e de vida máxima ficam em `Armory` e `GameState`.
- **Poções:** ficam no save (`potions`), cabem cinco e são usadas depois dos frascos (`PotionBag`, em `Vitals`).
- **Desenhos da loja:** `bows`, `arrows` e `relics.webp`, em `weapons/images`, com seis quadros por linha, na ordem de `BOW_IDS` e `ARTIFACT_IDS` (a poção é a última linha). Carregados por `lootArt.ts`.
- **Anéis de conquista:** `data/rings.json`. Tem o anel quem tem a marca do chefe (`flag`) no save; nada mais é gravado. `effects/RingDrop.ts` é a cena da queda; `ui/rings/`, a aba e o aviso.
  Os anéis são recortes da imagem do dono (`references/aneis.jpg`, 40 anéis). **Não repintar.** Chefe novo: recorte o anel, ponha em `ui/rings/images`, na folha `weapons/images/rings.webp` e no JSON.
- **Espada nova:** uma linha em `swords.webp` na ordem de `SWORD_IDS`, um item em `swords.json`, um caso em `SpecialsView` e um em `specialPicture.ts`.
- **Perfil e loja:** `src/ui/hero/`. `HeroScreen` tem as abas; abre na escolha de herói, na pausa e no botão das espadas. Fora do jogo usa as moedas e as espadas do save.
  Salas de teste usam as espadas do save, mas não gravam nada. Listas que rolam precisam da classe `scrolls`.
  `HeroPortrait` põe a espada equipada na mão do Paulinho 3D: `hero-blade.png` marca a espada do desenho original, que sai (a mão fica),
  e `smoothSword.ts` aumenta a nova com contornos lisos. 
- **Enfeites vivos:** `world/scenery/ambiencePlan.ts` escolhe os lugares (sempre iguais) e `Ambience.ts` anima. Distâncias por ambiente em `ambience`, no `scenery.json`.
- **Bênçãos:** `data/blessings.json` (texto e números) e `src/blessings/`. `Blessings` cuida da oferta, da escolha e da lista; `BlessingPowers`, do efeito na luta
  (só regra; `echoes` é o que ficou na sala). `effects/BlessingsView.ts` desenha. Tela em `ui/blessings/`, medalhões em `medals.webp` na ordem de `medal.ts`.
  O dano extra usa `plain: true` no golpe: nunca é crítico e não gasta a abertura do contra-ataque.
- **Bênção nova:** um item em `blessings.json`, o `id` em `data/index.ts`, um medalhão e um caso em `BlessingPowers` e `BlessingsView`.
- **Sineira:** falas em `data/dialogues.json`, da mais importante à mais comum; `world/dialogue.ts` escolhe. `ui/talk/TalkPanel.ts` mostra.
  `GameState` guarda quem matou (`killer`, pelo `breed` de cada inimigo ou `spikes`) e as conversas já ouvidas.
- Sineira, sino e relíquia: pixels em `world/sacredArt.ts`, movimento em `world/SacredViews.ts`, regras em `Exploration`.
- Arte provisória: `src/art/PixelCanvas.ts` desenha pixels; `graveyardArt.ts` faz o cenário.
- `tests/level.test.ts` tenta subir na saliência de 6 tiles com a colisão do mapa real. Repita a ideia nas salas da fase.
- Interface em HTML por cima do jogo (`src/ui/`), para textos nítidos e botões em pixels reais de tela.
- Salas: cada `.json` em `src/world/rooms/` vira uma sala sozinho. `#` é sólido, `.` é vazio, `^` espinho, `~` água rasa. As portas são de mão dupla.
- **Sala nova:** siga `docs/NEW_ROOM.md`. Banho Sangrento: `S1` a `S8` e `S10`. Vale do Enxofre: `V1` a `V9` (a V9 é o ninho da chefe). Vômito do Belzebu: `B1` a `B3` (adro), `B4` a `B6` (campanário), `B7` e `B8` (salão da fonte, lugar do chefe). Inferno Absoluto: `I1` a `I4` (portão), `I5` a `I9` (caverna de lava), `I10` e `I11` (corredores do trono), `I12` (trono, lugar do chefe).
- **Mundos no save:** cada sala tem `world`; `camps` guarda o último altar de cada mundo, e `App.continueGame` volta para ele. O mapa só mostra o mundo atual.
- **Monstros do Vale:** uma classe só, `src/enemies/fiend/Fiend.ts`, com golpes descritos em `data/enemies/{butcher,hound,bones,worm}.json` (`fiendSchema`). Golpe novo costuma ser só um item em `moves`.
  Só podem ser agarrados com a **barra amarela** cheia (`grabReady`): ela enche com os golpes, até a vida cair a 70% (`grab.below`), ou de uma vez ao quebrar a postura. Testes em `tests/fiends.test.ts`.
- **Monstros do Vômito do Belzebu:** mesma classe `Fiend` e mesmo `FiendView`, mas o desenho é o **GIF do dono, pixel por pixel** (`references/lobisomem-*.gif`, `morcego-*.gif`, `minotauro-*.gif`). **Não repintar nem redesenhar.**
  A folha (`fiend/images/werewolf.webp`) tem os quadros recortados, e o JSON tem `cells` (lugar na folha e no quadro) e `anims` (lista de quadros). Nomes: `<golpe>Ready`, `<golpe>`, `<golpe>End`; `<golpe>2` para o segundo da sequência; `death` toca a morte desenhada no lugar dos pedaços.
  Nos quadros do salto, a subida do GIF foi tirada do desenho e é feita pela física (`gravity` e `time` iguais aos do GIF). `strikesAt` diz quando as garras começam a ferir. `backlight`, em `fiendArt.ts`, é uma luz atrás do corpo, para bicho preto não sumir no escuro.
  `scale`, em `fiendArt.ts`, muda só o tamanho na sala: o morcego usa 0,75, com os pixels misturados para não perder linhas. O desenho não muda.
  O minotauro (`scale` 0,5) não tem GIF andando: no `walk`, as pernas do próprio desenho mudam de lugar, linha por linha, sem pixel novo. A B7 é a arena dele: três hordas (2, 2 e 3), que não voltam depois de vencidas, para não atrapalhar quem morre no chefe. `cuts` aceita várias caixas por pedaço.
  **Quem voa** tem `flight` no JSON (altura, subida, tempo da batida de asas; `null` em quem anda) e usa `HoverState` no lugar de `StalkState`: paira ao alcance da espada, contorna plataformas e sai dos cantos.
  O golpe `swoop` (`SwoopState`) recua subindo, mergulha em diagonal e passa rasgando. Golpe comum não derruba; aparo e postura quebrada, sim. `plunge`, em `fiendArt.ts`, leva a queda da morte desenhada até o chão de verdade.
- **Demônio de Chifres:** `src/enemies/bell-ringer/`. `demon.webp` são os **GIFs do dono, pixel por pixel** (`references/chefe-fase1-*.gif`): corrida e soco, salto e rugido. **Não repintar nem redesenhar.**
  `demonArt.ts` lê a folha e `DemonView` escolhe o quadro. A subida do salto saiu do desenho e é feita pela física. `demonParts.ts` corta o quadro parado para a morte dele.
  Folhas de GIF com `cells` e `anims` usam `enemies/sprites/gifSheet.ts`.
- **Chefe do Vale:** `src/enemies/widow/`. `Widow` é um `Fiend` com golpes extras (puxão de cabelo, chuva de ácido, rastro) em `data/enemies/widow.json`; `fury: true` só depois do rugido, com metade da vida.
  São os **GIFs do dono, pixel por pixel**. **Não repintar nem redesenhar**: ele recusou uma versão refeita. Há duas folhas: `widow.png` (`references/chefe-vale.gif`) é ela parada, e serve às garras, ao cabelo e ao salto, só inclinando o corpo inteiro;
  `moves.webp` (`chefe-vale-jato`, `-espinhos`, `-mergulho` e `-morte.gif`) tem o jato, os espinhos, o grito, o mergulho e a morte. As manchas cinza e escuras no corpo vêm dos GIFs dele: não tirar.
  `hits`, em `moves.json`, é a área de dano do jato e dos espinhos em cada quadro. `WidowView.show` corta o desenho na parede da arena. Cabelo, auras e gotas continuam sendo desenhos à parte (`fx`, `gold`, `acid`, `skeleton`).
  Poças e gotas ficam em `projectiles/Puddle.ts` e `AcidDrop.ts`. A cena em que ela derrete o Paulinho é `effects/Melting.ts` (tempos em `meltTimes.ts`); `finisher` no chefe escolhe a cena.
  Enfeites do ninho (`cocoon`, `web`, `eggs`) são `props` da sala, desenhados por `world/vale/NestView.ts`. Testes em `tests/widow.test.ts`.
- **Belzebu (duas formas):** `src/enemies/beelzebub/`. `Beelzebub` é a base (golpes que se repetem em `beats`, fúria, fim); `BeelzebubMan`, o homem; `BeelzebubFly`, a mosca. Números das duas em `data/enemies/beelzebub.json`.
  `beelzebub.webp` são os **GIFs do dono, pixel por pixel** (`references/belzebu-*.gif`). **Não repintar nem redesenhar.** O corpo só se inclina e treme; moscas soltas, tiros, anéis (`waves.ts`) e rastros são desenhos à parte.
  O homem não morre: `health.floor` segura a vida, o estado `change` toca a transformação e enche a barra, e `heir` diz quem entra no lugar dele (`RoomScene.clearFallen`). Só a mosca dá moedas, marca a vitória e abre o portal.
  Conversa: `data/bossTalks.json` e `world/bossSpeech.ts` (inteira na primeira vez, uma frase nas outras; marca `ouviu:<chefe>:<cena>`). O chefe emite `boss:speak` e a sala abre o `TalkPanel`. Durante a fala a sala continua viva, sem regra nenhuma andando.
  **Cutscene do dono:** depois da fala da transformação passa o vídeo dele (`references/belzebu-cutscene.mp4`), inteiro e com som, e só então vem o GIF. `ui/film/FilmPlayer.ts` toca; eventos `film:prepare` e `film:play`; o motivo de pausa é `film`.
  Os vídeos baixam uma sala antes do chefe (`filmsNear`, em `world/bossFilms.ts`), fora da lista do `sw.js`, que os guarda depois. Pular pede dois toques. Se falhar, a luta segue. Filme novo: `.mp4` e `.webm` em `ui/film/videos`, o nome em `FilmId` e o chefe em `BOSS_FILMS`.
- **Cutscene do portal do Belzebu:** `portalFilm`, em `world/bossFilms.ts`. `UiRoot.arriveByPortal` passa o filme (`absoluteHell`) e só depois as correntes do Inferno se quebram. Passa toda vez que se entra no portal, para quem já tinha entrado antes de ela existir também ver.
- **Entrada dos chefes com cutscene:** o Demônio de Chifres e a Viúva esperam parados e sem barra (`dormant`, no JSON deles). Chegar perto (ou acertar de longe) passa o filme do dono, ele ruge e a luta começa.
  Estados em `enemies/shared/entranceStates.ts`. Passa toda vez que a luta recomeça. Testes em `tests/bossEntrance.test.ts`; nos testes do celular, `meetBoss`.
- **Outro chefe falante:** falas em `bossTalks.json`, o rosto em `ui/talk/images` e o nome em `TalkPanel`. `effects/Feasting.ts` é a cena em que as moscas comem o Paulinho; `effects/FlyCloud.ts`, a nuvem. Testes em `tests/beelzebub.test.ts`.
- **Letras de sangue:** avisos, dicas e nomes de sala passam por `ui/bloodText.ts` (fonte Nosifer, licença livre em `public/assets/fonts/`). Textos longos, menus e números continuam na fonte normal, para dar para ler.
- **Cenário do Vale:** `src/world/vale/`. `ValeBackdrop` desenha as camadas e as peças vivas do fundo (`livingSpots.json`); `scenery/valeOrnaments.ts`, os enfeites presos à sala. `isValeTheme` e `isOutdoors` ficam em `roomData.ts`.
  As pedras são um desenho grande cortado em tiles (`valeTiles.ts`), por isso a textura continua de um tile para o outro.
- **Cenário do Vômito do Belzebu:** `src/world/vomit/`, com temas `terrace`, `belfry` e `fountain`. `VomitBackdrop` e `ValeBackdrop` herdam de `world/painted/PaintedBackdrop.ts` (camadas que se repetem e peças vivas de `livingSpots.json`).
  `FountainView` é a fonte da B8 (objeto `fountain` da sala); `scenery/vomitOrnaments.ts`, os enfeites. No adro a primeira linha da sala é céu: segura o jogador, mas não aparece. A lua abre o olho a cada 13 s.
- **Cenário do Inferno Absoluto:** `src/world/inferno/`, com temas `gate`, `lava` e `throne`. `InfernoBackdrop` é como os outros dois; `fall`, em `LayerMove`, faz a camada escorrer para baixo (as cascatas de lava).
  `LavaPools` desenha lava no lugar dos espinhos (`^`) da caverna: a regra é a mesma dos espinhos. `ThroneView` é o trono da I12 com o vulto sentado (objeto `throne`), só enfeite até o chefe existir. `scenery/infernoOrnaments.ts`, os enfeites, um tom mais escuros que os personagens (`DIM`).
- `world/Exploration.ts` tem as regras fora da luta (altar, alavanca, passagens, espinhos, dicas, cinzas), testáveis sem Phaser.
  `world/RoomProps.ts` só desenha. `world/mapModel.ts` monta o mapa e `ui/MapScreen.ts` mostra.
- `tests/world.test.ts` percorre todas as salas com a física real (`tests/reach.ts`): caminho possível, sem ficar preso, da esquerda para a direita.
- Ambientes: `theme` da sala escolhe pedra (`tileArt.ts`) e fundo (`Backdrop.ts` ao ar livre, `CryptBackdrop.ts` para cripta e gelo, `BloodHall.ts` para o salão do demônio).
- Cenas do chefe: `bell-ringer/DemonView.ts` (morte dele) e `effects/Devouring.ts` (ele despedaça o Paulinho). As duas usam `effects/BrokenBody.ts`.
  São só desenho; a câmera chega perto em `RoomScene.aimCamera` e os números ficam em `closeUp`, no `camera.json`.
- Save: ao mudar o formato, aumente `SAVE_VERSION` e escreva a conversão em `MIGRATIONS`.

## Decisões

- **Phaser 3.90**, pedido pelo dono, apesar de já existir o Phaser 4.
- **Salas menores que a tela** ficam centralizadas, e a sobra vira parede.
- **Chão extra embaixo** (`bottomMargin` em `camera.json`), para os botões não cobrirem o personagem.
- **Folga de 2 px no pulo** (`jumpClearance`): 64 px exatos deixariam a borda de 4 tiles no limite.
- **Pontos de bênção** voltam a funcionar depois de cada morte (Etapa 6), senão o chefe seria enfrentado sem bênçãos.
- **Só aparecem botões de ações prontas.** A lista fica em `ENABLED_ACTIONS`, em `RoomScene.ts`.
- **Recarga do dash** conta a partir do começo do dash. Pular interrompe o dash.
- **Pulo duplo** vem desde o começo (`STARTING_ABILITIES`), com dois toques em Pular. Pedido do dono. O segundo toque ainda vale até 0,14 s depois de pousar (`lateJumpTime`).
  O segundo pulo completa a altura que faltou no primeiro e não é cortado ao soltar o botão: dois toques rápidos sempre chegam a 7 tiles.
- **Cenário da fase 1** é o cemitério diante do mosteiro, **igual ao primeiro quadro** de `references/cenarios-por-fase.jpg`, a pedido do dono. Ver `docs/ART_GUIDE.md`.
- **Parada do golpe** (`hitStop`) é curta, de 0,02 a 0,08 s: mais longa, parecia travamento.
- **Execução** usa o botão de golpe, perto de um inimigo com a postura quebrada.
- **Crítico** é sempre x2 e nunca se acumula: o Corte Dimensional causa 60 mesmo em inimigo atordoado.
- **Arma: espadona** (chave `sword` em `combat.json`), no lugar das garras, a pedido do dono. Mais alcance e dano, um pouco mais lenta: 10, 10 e 20; no ar, 12.
- **Pulo cancela a recuperação da espada**, como o dash. Sem isso, o botão Pular parecia falhar durante os golpes.
- **Morrer** volta ao último altar (ou à S1) com tudo cheio. As cinzas ficam no último chão seguro; morrer de novo antes de buscar perde as antigas.
- **Espinhos** ferem até durante o dash e devolvem ao último chão seguro. Inimigo que cai neles morre.
- **Frasco** só é gasto no fim do gole; dash ou dano interrompem.
- **Vencer o demônio** quebra o selo da porta da torre (S3 para S7), no lugar de dar o pulo duplo. Cinzas ainda não compram nada (ver `docs/IDEAS.md`).
- **Demônio de Chifres:** 420 de vida e seis golpes (soco, sequência de socos, rugido com colunas de sangue, salto no lugar com ondas, corrida que acaba em soco, salto em cima do Paulinho). Com metade da vida ruge e fica mais rápido.
- **Morrer com o demônio vivo** mostra a cena dele; um toque pula.
- **S6**: entra pela esquerda e o atalho fica à direita. A S9 foi tirada junto com o Azhariel, e o portal do fim da fase fica também na S8. O segredo da S10 é a relíquia.
- **Barra de vida embaixo**, com anjo e demônio, pedido do dono a partir de uma arte de fã assinada. A nossa moldura foi pintada do zero; não copiar a original.
- **Bênçãos:** um sino rachado na S4 e outro no alto da S7, perto da saída: quem morre no chefe e volta ao altar da S8 pega outra logo atrás.
  A escolha é obrigatória depois de tocar o sino, para não dar para sortear de novo. Valem junto com os poderes das espadas.
- **Raimundinha** (nome dado pelo dono), a sineira cega, fica no Refúgio e também na Gruta das velas, no Vale, e conversa com o Paulinho, que responde debochado. O sininho em cima dela avisa que há novidade.
- **Relíquia** (S10): +20 de vida máxima para sempre, marca `relicario`. Novo jogo recomeça sem ela.
- **Viúva do Enxofre** (nome nosso, o dono pode trocar): 820 de vida, dez golpes, 2.000 moedas. Aparece igual ao GIF do dono. Vencê-la abre o portal para o Vômito do Belzebu.
- **Belzebu:** homem com 620 de vida e cinco golpes (dois socos e um chute, voadora, enxame, ritual com colunas de sangue, sumir em moscas e aparecer nas costas); mosca com 780 e seis (cuspe, explosão, travessia, mergulho, chuva de sangue, ninhada). 2.000 moedas.
  Os golpes que não estão nos GIFs foram ideia nossa, feitos com o desenho dele. Com a barra em 10% ele fala e se transforma.
- **Mundos:** Banho Sangrento (a fase 1), Vale do Enxofre, Vômito do Belzebu e, embaixo, Inferno Absoluto. Save novo começa só com o primeiro aberto.
  Quem abre o próximo é o Demônio de Chifres, pelo portal que surge onde ele morreu (pedido do dono). Em saves em que ele já morreu, o portal espera no meio da sala. O Azhariel foi descartado pelo dono. Emblemas pintados por nós no estilo da referência do dono.
- **Hordas** em S2, S4, S5, S7, V2, V5, V7 e B7. Voltam (menos a da B7) ao entrar de novo na sala e dão um frasco a quem vence. S8 fica sem inimigos, por causa do altar.
- **Golpes dos inimigos:** brutamontes: murro, salto esmagador, giro, mergulho e fogo. Herege: fogo, leque, colunas, mergulho e giro. Lanceiro: estocada, estocada dupla e investida.
  As chances ficam em `chance`, nos arquivos de cada inimigo. Continua valendo: 2 atacam ao mesmo tempo e 1 atira.
- **Vida dos monstros comuns** (pedido do dono): "quantidade razoável", para dar tempo de agarrar. Brutamontes 45, herege 40, lanceiro 60 (o Corte ainda o mata), cão 80, açougueiro 100, lobisomem 110, morcego 90, minotauro 130, túmulo 110, verme 120. Uma sequência de três golpes enche a barra amarela. No primeiro mundo não há barra: dá para agarrar desde o começo. Chefes ficam de fora. A bola de fogo devolvida pelo aparo causa 45, para continuar matando quem atirou.
- **Agarrão** (pedido do dono, a partir de um vídeo de outro jogo: copiamos só a ideia do movimento, com os nossos desenhos): corta as pernas e bate a cara do inimigo no chão três vezes. Sempre mata inimigo comum, passa pelo escudo
  e ninguém acerta o Paulinho durante a cena. Por isso tem 5 s de espera. Não funciona no demônio nem no boneco de treino. No vazio, só estica a mão e não gasta a espera.
- **Moedas** (pedido do dono): 10 por inimigo e 2.000 pelo chefe (`coins` em cada inimigo). Não se perdem ao morrer; as cinzas, sim. Boneco de treino não dá nada.
  Quem já tinha vencido o demônio recebeu as 2.000 na conversão do save. Novo jogo recomeça sem espadas compradas.
- **Loja:** 13 espadas de 150 a 3.500 moedas, cada uma com um poder e um golpe especial só dela, no botão Corte (mesmo custo de fervor). A Espadona Sombria continua igual.
- **Arcos** (pedido do dono): 10, de 300 a 2.800 moedas, sem gastar flecha, mais fracos que a espada e com recarga. Não enchem fervor. Pintados por nós a partir da imagem dele, que é arte assinada.
- **Artefatos:** 8, de 400 a 1.800 moedas, dois ao mesmo tempo. Ideias e desenhos nossos ("liberdade artística").
- **Anéis:** olho vermelho para o Demônio de Chifres, pedra âmbar para a Viúva e mariposa para o Belzebu. O do olho em chamas (primeira fileira, quinto) fica guardado para o Inferno Absoluto. São só troféus, sem efeito na luta.
- **Arte das espadas e da moeda:** pintada por nós a partir das referências do dono, na versão tenebrosa que ele pediu. Não copiar as referências para o projeto.
- **Perfil:** só mostra coisas que existem no jogo; nada de enfeite sem função.
- **Ligar e desligar** tremor e vibração fica para as opções da Etapa 8.
- **Laranja** é aviso de golpe em todos os inimigos: uma brasa na arma, sem pintar o desenho. O **Demônio de Chifres** (código `bell-ringer`, antigo Sineiro) é o minichefe, tem barra de vida grande e não é interrompido por golpes comuns; só pelo aparo ou pela postura.
- **Inimigos mortos** voltam quando se entra de novo na sala. Só se vai para a próxima sala depois de derrotar todos da sala atual; da sala do chefe, só se sai depois de vencê-lo (pedido do dono). Voltar para a esquerda é sempre possível, e sala já vencida continua aberta.
- Salas de teste em linha, só pelo link ou debug: `T3` (treino), `T4` (diabretes), `T5` (escudo), `T6` (Sineiro), `T7` (açougueiro e cão), `T8` (túmulo e verme), `T9` (Viúva), `T10` (lobisomem), `T11` (morcego), `T12` (minotauro), `T13` (Belzebu inteiro), `T14` (só a mosca), `T1`, `T2`. A sala inicial é definida em `START_ROOM_ID`.

- **Vômito do Belzebu:** três ambientes a partir das imagens do dono (adro com lua laranja, campanário com sinos, salão da fonte de sangue), pintados por nós no mesmo estilo. As referências parecem ser de jogos comerciais: não copiar para o projeto. Ele quer bastante sombra, textura e sangue.

- **Caminho da esquerda para a direita:** entrar pela esquerda e sair pela direita, em todas as salas. Pedido do dono.

## Personagens (imagens oficiais)

- `references/inimigos-fase1.jpg`: os seis inimigos, para usar **exatamente** como estão. Mangual e clava: brutamontes (`imp`).
  Chapéu e cajado: herege voador (`impFlying`). Capuz marrom e preto: lanceiros (`shieldBearer`). Grandão: minichefe (`bellRinger`), hoje com os GIFs novos.

- `references/paulinho-espada.mp4`: **Paulinho do Grau** atual: loiro, armadura negra, capa com asas douradas e roxas e espadona de energia roxa.
  `references/protagonista.jpg` é o visual antigo, de vermelho, que não é mais usado.
- `references/inicio-demonio.gif`: o demônio da tela de início, para usar **exatamente** como está.
- `references/heroi-avatar.png`, `heroi-selecao.gif` e `heroi-selecao-clarao.webp`: o rosto, a animação e o clarão da escolha de herói, para usar **exatamente** como estão.
- `references/paulinho-3d.png`: o Paulinho 3D do perfil. `references/tela-inicial.jpg`: modelo da tela de início antiga.
- `references/chefe-fase1-*.gif`: o Demônio de Chifres (corrida e soco, salto, rugido), para usar **exatamente** como está.
- `references/chefe-vale*.gif`: a chefe do Vale (parada, jato, espinhos, mergulho, morte), para usar **exatamente** como está.
- `references/lobisomem-*.gif`: o lobisomem (garras, salto, corrida e morte), para usar **exatamente** como está.
- `references/morcego-*.gif`: o morcego gigante (voo, mergulho e morte), para usar **exatamente** como está.
- `references/minotauro-*.gif`: o minotauro (machadada, salto e morte), para usar **exatamente** como está.
- `references/belzebu-*.gif`: o Belzebu, chefe do terceiro mundo, para usar **exatamente** como está (`1` = primeira forma, `2` = a mosca, com a morte). Cada pixel do desenho tem 3 x 3 no GIF.
- `references/chefe-fase1-cutscene.mp4` e `chefe-vale-cutscene.mp4`: cutscenes de entrada do Demônio de Chifres e da Viúva. `inferno-cutscene.mp4`: a do portal do Belzebu.
- `references/aneis.jpg`: os 40 anéis de conquista, para usar **exatamente** como estão.
- `references/barra-chefe.jpg`: barra de vida dos chefes.
- `references/chefe-fase1.jpg`: Azhariel, **descartado pelo dono**. Não usar.
- As imagens mandam sobre o texto do GDD.
