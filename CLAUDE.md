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

**Etapa atual:** 1 (Fundação), aguardando aprovação.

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

Opções no link: `?debug=1` abre o menu de debug; `?room=T2` abre direto em uma sala (sem mexer no save).

## Arquitetura

- `src/App.ts` monta tudo e controla título -> jogo -> título. As peças são passadas pelo objeto `Services`.
- `src/data/*.json` guarda **todos os números**. `src/data/index.ts` valida cada arquivo ao abrir.
- `src/services/EventBus.ts` lista todos os eventos. A interface só fala com o jogo por eventos e serviços.
- `src/input/InputManager.ts` é a única fonte de comandos. Toque, teclado e controle só chamam `press` e `release`.
- `RoomScene.step()` roda 60 vezes por segundo em qualquer tela: comandos, lógica e física, nesta ordem.
  **Toda regra de jogo entra no passo fixo.** `update()` serve só para desenho.
- Lógica e desenho separados: `Player` (lógica, testável sem Phaser) e `PlayerView` (desenho).
- Estados: um arquivo por estado, usando `core/state-machine/StateMachine.ts`.
- Interface em HTML por cima do jogo (`src/ui/`), para textos nítidos e botões em pixels reais de tela.
- Salas: cada `.json` em `src/world/rooms/` vira uma sala sozinho. `#` é sólido, `.` é vazio. As portas são de mão dupla.
- Save: ao mudar o formato, aumente `SAVE_VERSION` e escreva a conversão em `MIGRATIONS`.

## Decisões

- **Phaser 3.90**, pedido pelo dono, apesar de já existir o Phaser 4.
- **Salas menores que a tela** ficam centralizadas, e a sobra vira parede.
- **Chão extra embaixo** (`bottomMargin` em `camera.json`), para os botões não cobrirem o personagem.
- **Folga de 2 px no pulo** (`jumpClearance`): 64 px exatos deixariam a borda de 4 tiles no limite.
- **Pontos de bênção** voltam a funcionar depois de cada morte (Etapa 6), senão o chefe seria enfrentado sem bênçãos.
- **Só aparecem botões de ações prontas.** A lista fica em `ENABLED_ACTIONS`, em `RoomScene.ts`.
- As salas `T1` e `T2` são de teste. A sala inicial é definida em `START_ROOM_ID`.
