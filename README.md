# Banana Chase 3D 🍌

Evolução 3D do Banana Game: as mesmas 10 fases, plataformas, inimigos e o
Gorilla King do jogo 2D, agora em mundo 3D de verdade (Three.js), com
personagens low-poly procedurais — sem depender dos sprites antigos.

## Introduções 🎬

- **Abertura cinematográfica** (pulável com um toque): a cena 3D já nasce
  viva — câmera orbital, herói perseguindo o abacaxi em círculo, chuva de
  folhas/confete 3D e CSS, raios girando, logo despencando letra a letra
  com gradiente animado e marquee na base.
- **Menu sobre a cena**: título animado, mascotes flutuando, botões com
  brilho varrendo e jingle sintetizado (WebAudio, sem asset).
- **Introdução de cada fase**: cartão que atravessa a tela com nome, tema e
  objetivo (alerta vermelho na batalha final), contagem **3-2-1-VAI** com
  bips e câmera varrendo até alinhar atrás do herói.
- Respeita `prefers-reduced-motion`.

## Trilha sonora 🎧

Música eletrônica moderna **procedural** (WebAudio, zero assets) que muda
com o cenário, trocando na virada do compasso ao mudar de fase:

- **Floresta encantada** (fases 1–4 e 7): modo lídio luminoso, progressão
  pop I–V–vi–IV, bateria four-on-the-floor, baixo pulsante com sub, harpa/
  marimba, pads brilhantes e passarinhos.
- **Floresta macabra** (fases 5, 6, 8 e 9): menor harmônico, drone grave
  desafinado, sino dissonante de trítono, batida de coração, vento e pads
  escuros filtrados.
- **Covil do Gorilla King** (fase 10): frígio martelado a 138 BPM, kick
  duplo e acordes diminutos.

No menu a trilha é só ambiente (pad + arpejo); jogando, a bateria entra;
pausado, ela abaixa. A intensidade é **adaptativa**: chefão vivo/perto/
caindo, perigo próximo, HP baixo e combo quente sobem as camadas
(contratempo, arpejo denso, coração extra) com transição suave; na Lua
a trilha vira lenta e espaçada (72 BPM). Botão 🔊/🔇 no HUD silencia
tudo — música, efeitos e ambiente — com preferência salva.

## Sonoplastia 🎚️

Efeitos 100% procedurais (`src/game3d/ultraAudio.ts`, zero assets, sons
originais): camadas corpo+sub+brilho, reverb por convolução gerada,
compressor+limiter no master e **ducking** (dano/vitória abrem espaço
na trilha, que volta macia). O som responde ao gameplay:

- **Passos por superfície e velocidade** — grama, folhas, madeira,
  pedra, areia/cinza e poeira lunar abafada; a passada abre correndo e
  o pé alterna o pan.
- **Pulo/pouso/derrapagem suaves** — pitch pela força do salto, baque
  pela velocidade de queda e material do chão, skid sem clique.
- **Coleta em combo** — arpejo pentatônico crescente (marco de combo
  ganha acorde), pisada em cadeia sobe a escala.
- **Ambiente selva/Lua** — vento, folhas e chirps esparsos na selva;
  hum grave e brilhos raros na Lua; vento grave sem chirp no chefão.
- Robô com beeps expressivos, pedra-papel-tesoura com suspense/
  coração/revelação, contagem 3-2-1-VAI, fanfarras próprias.
- **Mobile**: teto de vozes por aparelho (10–24) com roubo por
  prioridade e cooldown por efeito; aba oculta descarta tudo sem
  enfileirar — voltar do segundo plano nunca despeja backlog.

## Skins de combate 🥷👑

8 skins desbloqueáveis **jogando** (sem pagar nada), no botão **Skins** do
menu — troca ao vivo, até no meio da pausa, e fica salva no aparelho:

| Skin | Raridade | Como liberar |
| --- | --- | --- |
| 🍌 Banana Clássica | comum | liberada |
| 🥷 Ninja da Sombra | rara | 25 bananas no total |
| 🪖 Soldado da Selva | rara | alcançar a fase 4 |
| 🏴‍☠️ Capitã Casca | épica | 60 bananas no total |
| 🤖 Robô Neon | épica | alcançar a fase 7 |
| 🔥 Fúria Ígnea | épica | 110 bananas no total |
| 👻 Fantasma Macabro | lendária | 180 bananas no total |
| 👑 Rei Banana | lendária | derrotar o Gorilla King |

Cada skin muda tudo: cores do corpo/membros/tênis, acessório 3D (bandana,
capacete, chapéu pirata, visor neon, moicano de chamas animado, capuz com
capa, coroa), cinto e luvas de combate, formato e cor do projétil
(orbe, shuriken girando, espinho, estrela), rastro luminoso do tiro e aura
giratória no chão. Ao liberar uma skin nova, o jogo avisa na tela.
Progresso (bananas acumuladas, fase máxima, vitórias) salvo em
`localStorage`.

## Como jogar

- **W A S D / setas** — mover (inclusive para frente e para trás, em profundidade)
- **Espaço** — pular (segure para pular mais alto; coyote time e jump buffer)
- **F / Shift** — atirar
- **Arrastar / Q / E** — girar a câmera · **P / Esc** — pausar
- **Celular** — botões na tela: direcional, PULAR e 🔥

Objetivo das fases 1–9: capturar o **abacaxi fugitivo** (ele corre de você).
Colete bananas (+100) e mate os **monstros híbridos** atirando ou pisando:
corpo de um animal, cabeça de outro — Lagartixa-Mosca, Larva-Aranha,
Mosca-Lagartixa, Sapo-Coruja, Mosquito-Larva, Cobra-Macaco,
Aranha-Mosquito, Morcego-Sapo, Macaco-Cobra, Onça-Aranha,
Escorpião-Leão e Jacaré-Leão, cada um com seu jeito de se mover.
Chefões: **Jacaré-Leão Gigante** (fase 5), **Aranha-Morcego da Caverna**
(fase 8) e **Gorila Abacaxi Podre** (fase 10, 15 HP) — eles perseguem você.
O painel 🐊🦁 Monstros no menu lista todos.

## Arquitetura

- `src/game3d/logic.ts` — lógica pura e testável: conversão das plataformas
  2D para caixas 3D, física do jogador (gravidade, coyote, buffer, pulo
  variável), fuga do abacaxi, pontuação.
- `src/game3d/levels.ts` — as 10 fases originais com tema 3D próprio.
- `src/game3d/music.ts` — trilha procedural por cenário (encantada/macabra/
  chefe/Lua), intensidade adaptativa e ducking; padrão puro e testável.
- `src/game3d/ultraAudio.ts` — SFX/ambiente procedurais (passos por
  superfície, combo, robô, RPS), pool de vozes com teto mobile, mudo
  consistente e anti-backlog; planos puros e testáveis.
- `src/game3d/framing.ts` — enquadramento plataforma de console:
  FOV 48, câmera afastada por proporção da tela (retrato/paisagem),
  herói pequeno no quadro, lookahead pela direção (puro e testável).
- `src/game3d/skins.ts` — catálogo das skins de combate, desbloqueio por
  progresso e persistência (puro e testável).
- `src/components/Game3D.tsx` — cena Three.js: herói banana, abacaxi,
  macacos, morcegos, chefe com coroa, árvores, sombras, câmera terceira
  pessoa suave, HUD e controles de toque.

O jogo 2D original continua no repositório (`src/game/`, `src/components/Game.tsx`);
o `App.tsx` agora abre a versão 3D.

## Rodar

```bash
npm install
npm run dev    # http://localhost:3000
npm run build
npm run lint   # tsc --noEmit
```
