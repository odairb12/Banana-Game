# Banana Game → 3D — checkpoint pronto para publicar

Repositório: `odairb12/Banana-Game` (público), branch `main`,
head conferido `030576bbfd73dda44ee4da890fe5aeb2f04ece79`.
Jogo original: Banana Chase 2D em canvas (React + Vite + TypeScript),
10 fases, herói banana, abacaxi fugitivo, macacos, morcegos e Gorilla King.

## O que foi feito (overlay/, 8 arquivos — manifesto em paths.txt)

- `src/game3d/logic.ts` — lógica pura: plataformas 2D das 10 fases viram
  caixas 3D com faixas de profundidade (Z), física com gravidade, coyote
  time, jump buffer e pulo variável, fuga do abacaxi, pontuação.
- `src/game3d/levels.ts` — as 10 fases originais com tema 3D próprio
  (céu, neblina, chão, plataforma).
- `src/components/Game3D.tsx` — cena Three.js 0.188: herói banana, abacaxi,
  macacos, morcegos e Gorilla King com coroa, todos low-poly procedurais
  animados (corrida, asas, perseguição do chefe); árvores, flores, sombras,
  câmera terceira pessoa com giro por arrastar/Q/E; HUD, seleção de fase,
  pausa, game over e vitória; controles de toque (direcional + PULAR + 🔥).
- `src/game3d/music.ts` — trilha eletrônica moderna procedural (WebAudio,
  zero assets) por cenário: floresta encantada (fases 1–4, 7: lídio, harpa,
  passarinhos, four-on-the-floor), floresta macabra (5, 6, 8, 9: menor
  harmônico, drone desafinado, sino de trítono, coração, vento) e chefe
  (10: frígio a 138 BPM). Menu ambiente, jogo cheio, pausa abaixa; botão
  🔊/🔇 no HUD com preferência salva; troca de clima na virada do compasso.
- `src/App.tsx` — abre o 3D (o 2D continua no repo, intacto).
- `package.json` — `three` + `@types/three` 0.188, nome banana-chase-3d, v2.0.0.
- `index.html` — título/descrição 3D, pt-BR, viewport-fit.
- `README.md` — como jogar e arquitetura.

Mecânicas: WASD/setas em X e Z, espaço pula, F atira, pisada derrota
inimigo comum, captura do abacaxi fecha as fases 1–9, chefe com 15 HP
persegue na fase 10, bananas coletáveis, 3 corações, queda custa coração.

## Introduções super dinâmicas (pedido do Odair, 27/12)

- Abertura cinematográfica pulável sobre a cena 3D viva: câmera orbital,
  herói perseguindo o abacaxi em círculo, 420 partículas 3D caindo +
  emojis CSS, raios girando, logo BANANA CHASE 3D despencando letra a
  letra com gradiente animado, marquee e chamada pulsante.
- Menu translúcido sobre a cena: título animado, mascotes flutuando,
  cartões e botões em cascata com brilho varrendo, jingle WebAudio.
- Cada fase abre com cartão atravessando a tela (nome/tema/objetivo;
  alerta vermelho no chefe), contagem 3-2-1-VAI com bips e varredura de
  câmera até a posição de jogo. Captura com explosão de emojis.
- `prefers-reduced-motion` desliga as animações CSS.

## Evidência

- `testes/harness.mjs`: **10/10** (conversão de plataformas, pouso só vindo
  de cima, movimento X/Z, pulo e pouso, plataforma elevada, fuga com
  limites, contagem de inimigos, pontuação).
- Balanceamento de chaves/parênteses do Game3D.tsx conferido.
- `testes/music-harness.mjs`: **8/8** (clima por cenário, camadas de cada
  humor, chefe mais denso, menu sem bateria, faixas de nota/gain).
- Sintaxe do Game3D.tsx (669 linhas, com introduções) conferida com
  `bun build` (react/three externos) sem erro; suíte segue 10/10.

## Limite honesto

O clone local falhou numa checagem de risco de execução do ambiente, então
**não rodei npm install/build/tsc nem o jogo no navegador** — só leitura do
código original e testes da lógica nova isolada. O build precisa ser
conferido na publicação (Vercel/CI) ou localmente com autorização do Odair
para processar o repositório.

## Publicação (um cartão, Odair presente)

1. Reverificar head da main (esperado `030576b`).
2. Push único dos 7 arquivos de `overlay/` (manifesto `paths.txt`) na main.
3. Conferir deployment (se houver projeto Vercel ligado) ou build do CI;
   `package-lock.json` será atualizado pelo primeiro `npm install`.
4. Smoke: abrir, jogar fase 1 (mover em profundidade, pular, atirar,
   capturar o abacaxi), seleção de fase 10 e chefe.

## Skins de combate (pedido do Odair, 27/12)

Incorporadas ao overlay: `src/game3d/skins.ts` (8 skins, raridades,
desbloqueio por bananas acumuladas/fase/vitória, progresso e escolha
salvos em localStorage) + `Game3D.tsx` (acessórios 3D procedurais, cinto/
luvas, projétil por skin com rastro luminoso, aura giratória, painel de
skins no menu com cadeado/condição, troca ao vivo sem reiniciar a fase,
aviso ao liberar skin nova, skin equipada no HUD). Manifesto atualizado
para incluir `src/game3d/skins.ts`. Evidência: `testes/skins-harness.mjs`
**7/7**. Build/tsc seguem para conferir na publicação (mesmo limite acima).

## Monstros híbridos e chefões (27/12, publicado)

12 híbridos corpo+cabeça mesclados (lagartixa-mosca, larva-aranha,
mosca-lagartixa, sapo-coruja, mosquito-larva, cobra-macaco,
aranha-mosquito, morcego-sapo, macaco-cobra, onça-aranha,
escorpiao-leao, jacare-leao) com movimento próprio, painel no menu e
chefões nas fases 5 (Jacaré-Leão Gigante), 8 (Aranha-Morcego da
Caverna) e 10 (Gorila Abacaxi Podre). Commit `b0c7a98` na main;
projeto Vercel `banana-game` ligado ao repo, produção READY em
https://banana-game-pearl.vercel.app (deployment
`dpl_5NiceYs41hfa49r8iZtwGdu5Rxt1`). Evidência: tsc limpo, vite build
verde, harnesses 10/10 + 8/8 + 7/7 + monstros 19/19 e roster por fase.

## Robô lunar + plataforma lateral (pedido do Odair, 27/12 noite)

- **Plataforma 3D esquerda → direita (padrão, estilo Mario):** pista única
  (Z achatado), câmera lateral que acompanha a banana, barra de progresso
  🍌→🏁🍍, bandeira de chegada à direita e abacaxi esperando no fim.
  Modo **3D livre** anterior preservado no seletor do menu.
- **Robô B.O.L.A.** nas fases 2, 4, 7 e 9: NPC 3D procedural que flutua,
  acena e chama quando a banana chega perto (tecla T ou botão na tela).
  Conversa com 3 perguntas, botão "Vamos para a Lua!" com animação de
  decolagem e, na Lua, **pedra-papel-tesoura** contra o robô
  (vitória = +250 pontos, placar da sessão, voltar para a selva retoma
  a fase de onde parou — jogo congela durante a conversa).
- Lógica pura em `src/game3d/robotMoon.ts`; evidência:
  `testes/robot-moon-harness.mjs` **10/10**, `tsc --noEmit` limpo e
  `vite build` verde no `build/` (bundle ~828 kB, gzip ~225 kB).
- Publicação: junto do pacote dos monstros, um cartão com Odair presente;
  conferir no smoke a fase 2 (robô + Lua + RPS) e o avanço lateral.

Publicado em 27/12 noite: commit `c761752` na main (Game3D.tsx +
robotMoon.ts), deployment `dpl_DLx8HVTBaak9mGPGnArseSPUME7k` READY em
produção, https://banana-game-pearl.vercel.app respondendo 200.

## Fix tela em branco no celular (27/12 noite)

Causa: `html/body/#root` sem altura e App/Game3D com `h-full` → altura 0,
`overflow-hidden` cortava canvas e UI (tela vazia no celular, apesar de
home 200 e deploy READY). Correção: `src/index.css` com altura 100% em
html/body/#root, App e Game3D em `h-dvh min-h-dvh`, tela de carregamento
no `index.html`. Commit `3836a46` na main, deployment
`dpl_AuXqVCFL3JNCsNKw2BHpJAFncYAb` READY em produção; tsc limpo e
vite build verde local. Smoke visual no aparelho segue com o Odair.

## Logs/diagnóstico (27/12 noite, pedido do Odair)

Análise Vercel: build/deploy/alias OK, zero erro de runtime — SPA estática,
erro JS/WebGL no celular não aparece na Vercel. Correção de altura (100dvh,
commit 3836a46) já em produção às 19:17. Instrumentação preparada no overlay
(ainda não publicada): `src/debug.ts` (boot log com etapas, ring buffer,
persistência, `?debug=1`, copiar diagnóstico), watchdog de 10s + captura
pré-bundle no `index.html`, `ErrorBoundary`, checagem WebGL com retry sem AA,
context-lost, marcos game:effect→renderer:created→stage:built→first-frame.
Evidência: tsc limpo, vite build verde, diagnóstico presente no bundle.
Publicar: um cartão com Odair presente (arquivos novos src/debug.ts e
src/components/ErrorBoundary.tsx + index.html, App.tsx, Game3D.tsx).

## Animais mais reais (pedido do Odair, 27/12 noite)

Incorporado ao deep review/redesign em curso: novo
`src/game3d/animalRealism.ts` aplicado em `makeHybrid` (uma chamada,
antes da escala) sobre os 12 híbridos e 3 chefões — olhos com
esclera/íris/pupila por espécie (vertical cobra/lagartixa, horizontal
sapo, composto facetado mosca/aranha) e brilho, superfície por espécie
(escamas jacaré/lagartixa/cobra, rosetas onça, tufos de pelo
macaco/gorila/morcego, cerdas aranha/insetos, bandas larva/escorpião,
verrugas e pele úmida sapo), juba em fios + narinas + dentes
(leão/macaco), garras (onça/jacaré/lagartixa/aranha/escorpião), asas
membranosas translúcidas com nervuras (mosca/mosquito/morcego) e
sombreamento suave com rugosidade por superfície. Teto de meshes
extras: 72 por monstro, 90 por chefão. Evidência: contagem por
monstro 15/15 dentro do teto (12–58 detalhes), tsc limpo, vite build
verde. Publicação junto do pacote do redesign, um cartão com Odair
presente; smoke visual no celular segue pendente.

## Deep review visual + banana de verdade (27/12 noite, pedido do Odair)

Diagnóstico: herói era TubeGeometry de raio constante (tubo redondo =
minhoca amarela); terra da plataforma 0,18 acima da grama; fog escuro
contra céu pastel; pinheiros de Natal; confete quadrado permanente;
câmera de retrato cortando a fase e o herói; HUD estourando no celular.

Correções no overlay (ainda não publicadas):
- `src/game3d/bananaShape.ts` (novo): crescente, pontas afinadas, seção
  de 5 quinas, cor por vértice (verde no talo, ponta escura, vales,
  pintinhas). Harness `testes/banana-shape-harness.mjs` 6/6.
- Herói redesenhado: casca varrida com quinas, talo inclinado, collar de
  casca aberta (3 abas), rosto grande com branco/pupila/brilho, braços e
  pernas com pivô, tênis com sola, sombra de contato que fica no chão,
  squash & stretch. Acessórios reposicionados.
- Abacaxi com anéis + losangos, coroa em 2 camadas, rosto/braços/pés;
  coletável virou mini-banana com a mesma geometria.
- Cena: flatShading unificado, ACES + luz de preenchimento, fog na cor
  do céu, colinas/nuvens brancas, palmeiras de bananeira e copas redondas
  (fora pinheiro), plataformas com estratos/tufos/borda, flores com caule
  dentro da plataforma, confete só fora do jogo, sombras suaves com bias.
- Câmera: plataforma mais perto, retrato adaptativo, segue a altura,
  contagem já em câmera lateral sem corte; HUD compacto no celular;
  `?play=N` entra direto na fase (smoke).
- Evidência: tsc limpo, vite build verde, harnesses 6/6+10/10+8/8+7/7+
  19/19+10/10, screenshots headless em `smoke-fase1.png` e
  `smoke-fase1-retrato.png` (conferidos visualmente).
- ATENÇÃO: frentes irmãs "animais/objetos mais reais" editando o mesmo
  Game3D.tsx em paralelo — reconciliar antes de publicar, um cartão com
  Odair presente (junto da instrumentação de logs já preparada).

## Monstros e objetos mais reais — superfícies procedurais (27/12 noite)

Pedido do Odair ("os monstros e objetos também"), complementar ao
detalhe anatômico de `animalRealism.ts`: novo `src/game3d/realism.ts`
gera texturas de canvas por código (zero assets), em cinza para a cor
tingir, reusadas como bumpMap — escamas em fileira, pelo em fios,
penas, rosetas da onça, casca dura segmentada, pele úmida brilhante,
diamante do abacaxi podre com manchas, asa translúcida com veias,
bigodes do leão/macaco. Objetos: grama com lâminas e terra com
torrões nas plataformas, casca de árvore nos troncos, folha com
nervura nas copas, pedra rachada nas rochas, tecido na bandeira,
metal escovado no mastro e no robô. Ligação mínima no Game3D:
`applyMonsterRealism` após `addAnimalRealism` em makeHybrid e
`applyObjectRealism(world)` no fim do buildStage (pula monstros,
coletáveis, transparentes e brilhantes). Evidência:
`testes/realism-harness.mjs` **25/25**, `tsc --noEmit` limpo e
`vite build` verde (JS 856 kB, gzip 235 kB). Ainda não publicado:
vai junto das frentes irmãs (deep review/design e animais reais)
num cartão só, com Odair presente; smoke visual no celular depois
(checar fase 1, um chefão e o robô da fase 2).

## Colisão, pulo e botões (27/12 noite, relato do Odair com foto)

Causas: `stepPlayer` só pousava por cima (sem colisão lateral → atravessava
a parede da plataforma); pulo subia ~2,1 (10,5²/52) contra degraus de
2,25–3,0; botões 64px + PULAR 96px e grade de 3 colunas com vazios no
modo plataforma estouravam a largura do celular e se sobrepunham.
Correções no overlay (não publicado, junto do pacote redesign/logs):
colisão AABB por eixo (X/Z bloqueiam na parede até ~2,2 abaixo do topo,
que é onde o visual da terra desce; Y pousa e bate a cabeça; degrau de
0,32 sobe sem bloquear), pulo 14,6 com gravidade -30 (altura ~3,55,
vence o degrau de 3,0 da fase 10), botões 56px/PULAR 80px, grade de
2 colunas no modo plataforma e soltar um botão só limpa a tecla dele
(multitoque andar+pular). Evidência: harness 13/13 (novos: parede
bloqueia, pulo vence 3,0 e pousa, cabeça bate em flutuante), tsc limpo,
vite build verde.

## Performance (27/12 noite, relato do Odair: "muito lento")

Diagnóstico: pixelRatio até 2 (4x os pixels no celular) + sombra
PCFSoft 2048 com **todo** mesh projetando (centenas de meshes do
cenário + realismo no passe de sombra) + material único por mesh no
realismo + HUD re-renderizando a 60/s + backdrop-blur sobre o canvas
+ getObjectByName varrendo a árvore ~30x/frame + rastro do tiro
criando geometria/material por frame sem descartar. Correções no
overlay (não publicado, junto do pacote redesign/logs/colisão):
governador adaptativo novo `src/game3d/perf.ts` (celular começa
equilibrado: pixelRatio ≤1,25 e sombra 1024; cai para leve 1x/512 com
sombra em frames alternados se ficar abaixo de ~42 FPS, sobe se
sobrar fôlego), sombra PCF só dos personagens (`castAll`; cenário só
recebe), cache de materiais do realismo por superfície+cor,
cenário estático congelado (`matrixAutoUpdate=false`), menos
árvores/flores/pedras (18/14/8), HUD com throttle de 10/s e sem
backdrop-blur em jogo, partes animadas com cache, rastro com
geometria compartilhada a cada 2 frames e descarte. Bônus: corrigido
`isGlowing` recursivo infinito no realism.ts (material com emissivo
derrubaria o buildStage). Evidência: `testes/perf-harness.mjs`
**16/16**, demais harnesses verdes, tsc limpo, vite build verde,
smoke headless (SwiftShader, 393x851) renderizando com sombra.
Limite: FPS real só no aparelho do Odair após publicar.

## Pacote completo publicado (27/12 noite)

Commit `f9fb4f5` na main de `odairb12/Banana-Game` (11 arquivos, um cartão
aprovado com Odair presente): redesign/banana de verdade, animais,
monstros e objetos mais reais, colisão lateral + pulo mais alto, botões
menores sem sobreposição, performance adaptativa e logs/diagnóstico
(`?debug=1`). Deployment de produção `dpl_ANqjMqFBG326ZknKd5viEqX8u6ry`
READY com o commit conferido; home respondendo em
https://banana-game-pearl.vercel.app. Evidência local: `tsc --noEmit`
limpo e `vite build` verde (JS 859 kB, gzip 237 kB) + harnesses das
frentes. Smoke no aparelho segue com o Odair (fase 1: parede, pulo,
botões e fluidez; fase 2: robô/Lua).

## Gráficos de primeira qualidade (27/12 noite, pedido do Odair)

Não estavam: céu de cor única, sem ambiente PBR, sem luz de contorno,
partícula quadrada. Novo `src/game3d/premiumGraphics.ts` (zero assets):
cúpula de céu em gradiente de 3 paradas com halo do sol e dither
anti-bandas na paleta de cada fase, ambiente PMREM pintado em canvas
por fase (brilho/reflexo coerente com o céu em casca, escama e metal),
luz de contorno na cor de destaque da fase, neblina casando com o
horizonte, sprite redondo macio nas partículas, polimento de materiais
(envMapIntensity por metalicidade, anisotropia até 8) e vinheta
cinematográfica sobre o canvas. Nível bonito do governador sobe para
sombra suave PCFSoft 2048 (celular só chega lá com FPS sobrando;
equilibrado/leve seguem PCF 1024/512). Evidência:
`testes/premium-graphics-harness.mjs` **28/28**, demais harnesses
verdes, tsc limpo, vite build verde, smoke headless SwiftShader em
`smoke-premium-jogo.png` (gradiente + halo + vinheta conferidos).
Ainda não publicado: vai junto do pacote redesign/logs/colisão/
performance, um cartão com Odair presente. Limite honesto: é o teto
procedural sem assets/modelos externos; FPS real só no aparelho.

## Animações, sons e jeito de jogar estilo Mario Switch (27/12 noite)

Pedido do Odair (referência: Mario do Switch, 3D plataforma). Novo
`src/game3d/feel.ts` (puro, zero assets) + física em `logic.ts`:
- **Jeito de jogar:** aceleração/atrito em vez de velocidade instantânea
  (arranca, desliza ao soltar, derrapa ao inverter em velocidade),
  controle no ar mais suave, gravidade assimétrica (flutua no ápice
  segurando o pulo, cai mais rápido que sobe, teto de queda), pisada
  com impulso maior segurando o pulo. Eventos do passo
  (`justJumped/justLanded/bumpedHead/skidding`) alimentam som/animação.
- **Animações:** ciclo de corrida pela distância/velocidade (não relógio),
  corpo inclinado correndo, bob, pose de pulo (braços para cima, pernas
  recolhidas/esticadas), pose de derrapagem, idle respirando,
  squash proporcional ao impacto do pouso + stretch no ar.
- **Sons sintetizados** (WebAudio, receitas em `SFX`): pulo com varredura
  ascendente, moeda/banana em duas notas com pitch subindo no combo,
  pisada, dano, cabeçada, pouso forte, derrapagem (ruído), tiro, fanfarra
  de captura e queda. Mudo agora silencia também bipes/efeitos, não só
  a trilha.
- Evidência: `testes/feel-harness.mjs` **10/10**, demais harnesses verdes
  (16/16, 19/19, 25/25, 28/28, 20/20, 15/15, 8/8, 8/8, 7/7, 6/6),
  `tsc --noEmit` limpo, `vite build` verde. Manifesto ganhou
  `src/game3d/feel.ts`. Ainda não publicado: vai junto das frentes irmãs
  (wonder/moon/deep review/gráficos), um cartão com Odair presente;
  conferir no celular a sensação de arranque/derrapagem e os sons.

## Lua interativa com cena completa (27/12 noite, pedido do Odair)

Antes era só cartão com texto/emoji sobre a selva. Agora:
- **Decolagem na cena:** foguete cartoon surge ao lado do robô, banana e
  robô sobem juntos com tremida e chama tremulando, câmera acompanhando
  (2,6 s), banner discreto no topo — nada de modal cobrindo a tela.
- **Superfície lunar jogável** (`src/game3d/moonScene.ts`, zero assets,
  ~163 drawables): solo com crateras, rochas, cristais brilhantes,
  montanhas, céu estrelado, Terra grande girando, bandeira ondulando,
  rover com antena varrendo, módulo lunar dourado, pegadas e luzinhas
  piscando. Layout jogável em `MOON_BOXES` (chão + 4 plataformas-ilha).
- **Gravidade lunar de verdade:** `stepPlayer` ganhou física opcional
  (`MOON_PHYSICS`: gravidade -11, pulo flutuante que alcança a plataforma
  de 3,0); banana anda em X/Z (toque ganha ▲▼ na Lua), coleta 8 bananas
  lunares (+100), queda não tira coração. Selva congela e é restaurada
  exatamente onde parou (posição, caixas, robô, céu e luz).
- **Pedra-papel-tesoura encenado:** escolher dispara "Pedra… papel…
  tesoura… JÁ!" com botões quicando, robô bombeando o braço e props 3D
  (pedra facetada, folha pautada, tesoura de lâminas) quicando sobre
  banana e robô até a revelação; vitória +250 como antes. Painel lunar
  compacto no topo, controles livres embaixo.
- `?moon=1` entra direto (fase 2 → robô → decolagem → Lua) para smoke.
- Evidência: `testes/robot-moon-harness.mjs` **15/15** (novos: layout,
  gravidade, alcance do pulo, coletáveis), `tsc --noEmit` limpo,
  `vite build` verde (JS 924 kB, gzip 259 kB). Manifesto ganhou
  `src/game3d/moonScene.ts`. Ainda não publicado: junto das frentes
  irmãs, um cartão com Odair presente. Limite honesto: sem smoke visual
  nesta frente — conferir `?moon=1` e a fase 2 no celular (decolagem,
  pulo lunar, coleta e RPS). Atenção: `testes/harness.mjs` falhava num
  check da frente irmã (`findClearGroundX`, fase 3) durante esta frente.

## Criatividade/disruptividade: Estilo + Eventos do Caos (27/12 noite)

Pedido do Odair ("use toda a sua criatividade e disruptividade", "para
impactar quem for jogar"): novo `src/game3d/chaos.ts` — medidor de
**Estilo** (0–100) que enche coletando banana (+6), pisando (+14),
matando no tiro (+12), acertando chefão (+10) e capturando (+25),
decai após 2,5s sem ação e cai pela metade ao tomar dano. Ranks
D→C→B→A→S "BANANA SUPREMA" multiplicam os pontos x1–x5 (medidor +
rank + multiplicador no HUD, sob a pontuação). Ao estourar 100,
dispara um **Evento do Caos** sorteado (determinístico por fase, sem
repetir o anterior) que transforma a fase por 8–10s, anunciado na
tela com contagem no HUD: 🌙 Gravidade Lunar (pulo altíssimo),
💃 Monstros Dançando (girando/pulando no lugar, chefão só lento),
🌧️ Chuva Dourada (banana vale 5x), ⚡ Turbo Banana (velocidade e
pulo máximos), 🛡️ Escudo Dourado (invencível) e 🎉 Festa na Selva
(pontos em dobro, monstros lentos). Evento encerra ao trocar de fase
(física não vaza); estilo se mantém entre fases e zera ao recomeçar.
Integração mínima no Game3D (`award()` nos 4 pontos de pontuação,
física/velocidade via `chaosEffects`, dança no loop dos monstros).
Evidência: `testes/chaos-harness.mjs` **11/11**, demais harnesses
verdes (lógica 16/16, monstros 19/19, robô 15/15, feel 10/10),
`tsc --noEmit` limpo e `vite build` verde. Ainda não publicado: vai
junto do pacote das frentes irmãs (Mario Switch/Lua interativa/deep
review), um cartão com Odair presente; smoke no celular: encher o
Estilo na fase 1 e ver o primeiro Evento do Caos.

## Deep review geral corrigido + RPS interativo (27/12 noite)

Odair autorizou processar/corrigir/testar. Correções aplicadas no overlay
(reconciliadas com as frentes irmãs Mario Switch, Lua interativa e
animações/sons, sem sobrescrever): spawns fora de pilar
(`findClearGroundX` chefão/abacaxi/robô), fuga do abacaxi colidindo com
boxes, pisada com invulnerabilidade 0,7s, yaw travado em plataforma,
pausa com emit forçado, whitelist de sombra (só peças grandes),
culling por distância, câmera de sombra ±11 seguindo o jogador,
tier 0 sem sombra dinâmica, governador com paisagem/teto de toque/
dt real/cooldown inicial 0,8s, timestep único (`clampDt`), input
robusto (blur/visibility/repeat/Enter/multitoque com contagem),
música sem backlog + visibility + mudo nos bipes, progresso
sanitizado, layout retrato/safe-area/sobreposições, tiro com parede
e break, knockback sem entrar em parede, queda com respawn em -3,
bestLevel só ao concluir fase, troca de modo bloqueada no pause
(anti-farm) e RPS com anti-farm (250 só na 1ª vitória da sessão),
timers cancelados ao fechar e cena lunar interativa das frentes
irmãs (andar/pular na Lua, props 3D, shake→reveal). Draw calls
expostos em `window.__bananaDrawCalls` p/ `?debug=1`.
Evidência: tsc limpo (escopo src), vite build verde (50 módulos,
JS 932 kB/gzip 262 kB) e harnesses verdes: lógica 16/16, perf 20/20,
robô/Lua 15/15, monstros 19/19, realismo 25/25, premium 28/28,
música 8/8, skins 7/7, banana 6/6, feel 10/10, chaos 11/11,
ultra 8/8+17/17+111/111. Ainda não publicado: um cartão com Odair
presente; smoke no celular (fase 1, chefão 5, robô/Lua fase 2, FPS).

## Diorama plataforma 3D — referência do Odair (27/12 noite)

Odair enviou referência de plataforma moderna de console (céu azul vivo,
colinas pastel em camadas, nuvens fofas, grama recortada, árvore florida,
profundidade de maquete) e pediu "3D porém plataforma" parecido. Aplicado
com elementos próprios da selva/banana (sem assets/personagens de
terceiros): novo `src/game3d/wonderWorld.ts` ligado no `buildStage` —
mesas pastel ao fundo, 3 bandas de colinas (pálida→saturada), campo
florido instanciado, nuvens fofas de base achatada + riscos de vento,
árvore-herói de bananeira florida com cachos pendurados, tronco oco de
bambu, caixote com emblema de banana e blocos de terracota ao fundo,
recorte de grama (semicírculos instanciados) + terra pontilhada na frente
das plataformas e faixa de primeiro plano com flores na base da tela (só
modo plataforma). Fase 1 ganhou céu azul vivo (`#29b6f6`), terra quente
(`#8a5a33`) e grama saturada; chão distante suavizado. Só visual, nenhuma
colisão nova. Bônus: guarda do `applyObjectRealism` corrigida (material
básico opaco quebrava a montagem da fase — pego no screenshot headless).
Evidência: `testes/wonder-harness.mjs` 5/5 (96 meshes + 6 grupos
instanciados/371 instâncias), tsc limpo e vite build verde no conjunto
com as frentes irmãs em curso; screenshot headless do menu em
`smoke-wonder-fase1.png` (recortes/chão ajustados depois dele; screenshot
de gameplay estourou o tempo no SwiftShader). Publicação: junto do pacote
das frentes irmãs, um cartão com Odair presente; smoke no celular depois.

## Pacote ultra publicado (27/12 noite)

Commit `04a1e1f` na main de `odairb12/Banana-Game` (manifesto de 24
arquivos, um cartão aprovado com Odair presente): diorama plataforma
estilo console (wonderWorld), Lua interativa com cena jogável e
pedra-papel-tesoura encenado, feel/animações/sons, Estilo + Eventos
do Caos, gráficos premium e correções do deep review geral.
Deployment de produção `dpl_D2rMwMzuprigNEQp92pnApsQS7Sr` READY com o
commit conferido; https://banana-game-pearl.vercel.app.
Evidência local pré-push: tsc limpo, vite build verde (50 módulos,
JS 932 kB/gzip 262 kB) e harnesses verdes (lógica 16/16, perf 20/20,
premium 28/28, robô/Lua 15/15, feel 10/10, chaos 11/11, wonder 5/5,
monstros 19/19, realismo 25/25, música 8/8, skins 7/7, banana 6/6).
Nota: `ultraAudio.ts`/`ultraPolish.ts` seguem fora do manifesto e
não integrados (próxima leva); `ultraQuality.ts` foi no manifesto
mas ainda não é importado pelo Game3D. Smoke no aparelho segue com
o Odair (fase 1, robô/Lua fase 2, chefão 5, FPS).

## Botão esquerda no celular + animações suaves (27/12 noite, relato do Odair)

Causas do "andar para trás (esquerda) não funciona": botão de 44px a
12px da borda (zona do gesto de voltar do Android cancela o toque),
captura de ponteiro sem tratar deslizar entre botões e eixo
compartilhado (direita sobrescrevia esquerda; soltar um zerava os
dois). Correções no overlay (não publicado): controles por ponteiro
(mapa ponteiro→ação na ordem do toque, entrada derivada e testável
`touchInputFromPointers` em `logic.ts` — multitoque soma, última
direção vence, soltar só limpa o próprio ponteiro), deslizar o dedo
entre botões troca a ação, captura em `currentTarget` +
`preventDefault`/`contextmenu`, limpeza em pointerup/cancel fora,
blur e visibility, botões de 54px (PULAR 74px) afastados das bordas
(≥20px + safe-area), recipiente `pointer-events-none` em z-30 e
botão acendendo amarelo ao tocar (`aria-pressed`).

Animações duras: pose era aplicada seca a cada quadro e cada troca
de estado (idle/corrida, chão/ar, subida/queda em velY=1.5,
derrapagem) entrava num quadro só; giro de 180° era instantâneo.
Agora `feel.ts` tem pose contínua (misturas por velocidade/velY,
pesos chão/ar e derrapagem amortecidos), `blendPose` com taxas por
canal independente de FPS, `dampAngle` pelo caminho curto, molas
(`springStep`) para squash de pouso com repique e follow-through de
casca/talo/capa/caudas, antecipação (agacha ao pular), braços
atrasados em relação às pernas, bob sem quina, idle vivo
(respiração + troca de peso) e ciclo de corrida pela distância/
velocidade real (abertura e contagem também correm). Evidência:
`testes/feel-harness.mjs` **15/15** (novos: multitoque/última
direção, continuidade da pose, blend sem salto e independente de
FPS, mola com repique, giro curto, antecipação/idle), demais
harnesses verdes (16/16, 11/11, 19/19, 20/20, 28/28, 25/25, 15/15,
7/7, 6/6, 11/11, 11/11, 22/22, 111/111, 8/8, 5/5), `tsc --noEmit`
limpo e `vite build` verde (52 módulos, JS 963 kB/gzip 272 kB).
Manifesto ganhou `src/game3d/framing.ts` e `src/game3d/ultraAudio.ts`
(já importados pelo Game3D pelas frentes irmãs; `ultraPolish.ts`
segue fora). Não publicado: um cartão com Odair presente; smoke no
celular: segurar ◀, deslizar ▶→◀ sem levantar o dedo, andar+pular
juntos e sensação das animações.

## Sonoplastia premium integrada (27/12 noite, não publicado)

`ultraAudio.ts` integrado ao Game3D (antes órfão): saiu o
`AudioContext` local de beeps e o `feel.playSfx`; agora SFX, robô/RPS,
contagem, fanfarras e UI passam pela engine procedural com
compressor+limiter, reverb gerado, pool de vozes com roubo por
prioridade/cooldown e ducking na trilha (`Soundtrack.setDuck`).
Novidades: passos por superfície (grama/folhas/madeira/pedra/cinza/
Lua) e velocidade com passada que abre correndo; pulo pela força,
pouso por queda+material (suave a partir de 2.8, não só queda forte),
derrapagem macia por velocidade; coleta em combo pentatônico e pisada
em cadeia; ambiente contínuo selva (vento/folhas/chirps), selva
macabra, chefão e Lua (hum + brilhos, sem folhas) com crossfade e
chirps que nunca enfileiram; música adaptativa por intensidade
(chefão/perigo/HP/combo, camadas no clímax, trilha lunar 72 BPM);
mudo único e consistente (música+SFX+ambiente, mesma chave); teto de
vozes por aparelho (10 save-data / 12 fraco / 16 mobile / 24 desktop)
e nós proporcional; aba oculta descarta sem backlog (SFX, chirps e
scheduler da trilha). `paths.txt` ganhou `ultraAudio.ts` (e
`framing.ts`, importado pelo Game3D e fora do manifesto).
Evidência: tsc limpo, vite build verde (52 módulos, JS 963 kB/gzip
272 kB) e harnesses verdes — áudio ultra 22/22 (passos/ambiente/teto
mobile novos), música 11/11 (adaptativa/camadas/anti-backlog novos) e
os demais 14 harnesses da pasta. NÃO publicado (pedido da frente);
smoke audível no celular segue com o Odair.

## Escala/câmera estilo Mario Wonder (27/12 noite, não publicado)

Odair: "jogo ainda está gigante e não parece Mario do Switch".
Novo `src/game3d/framing.ts` (puro, no manifesto) + Game3D:
FOV 55→48 (achata camadas do diorama), câmera lateral 10,6u→16u em
paisagem 16:9 e ~15,4u→24,5u em retrato 393x851 (âncoras por
proporção: quadrado 19u), ângulo raso ~8,5° com chão no terço
inferior, lookahead pela direção/velocidade (±2,6u; antes fixo
+1,2u), olhar sobe só 38% do pulo, câmera já nasce enquadrada
(antes nascia na origem, dentro da plataforma). Herói visual
2,2u→~1,63u (escala 0,74, batendo com a altura física 1,5),
monstros 0,8x, chefões 0,88x, abacaxi 0,82x, robô 0,88x — centro/
raio de tiro, contato e pisada escalados junto. Resultado: herói
19,5%→11,4% da altura da tela em paisagem e 13,6%→7,5% em retrato;
largura visível 20→25,3u em paisagem e 7,5→10,0u em retrato.
Plataformas com topo/lip/estratos mais finos, bandeira e árvores
menores, sombra ±16, fog 48–120 e culling 26u para o quadro largo;
menu orbital, Lua, decolagem e 3D livre também afastados. HUD
mínimo: caixas/placar/barra de Estilo/progresso menores e mais
transparentes, pausa/som 44px no canto, botões de toque menores
(alvos ≥44px mantidos). Física intacta: topos, degraus, colisão
lateral, pulo e `boxBottom` sem mudança. Evidência:
`testes/framing-harness.mjs` **11/11** (inclui regressão degrau
3,0/parede), demais harnesses verdes, tsc limpo, vite build verde;
screenshots headless SwiftShader `smoke-wonder-escala-paisagem.png`
e `smoke-wonder-escala-retrato.png` (menu/diorama — `?play=1` não
entra no headless, pré-existente). Não publicado: um cartão com
Odair presente; smoke no celular em retrato e paisagem (herói
legível? cenário suficiente?).

## Publicado: botão/animações/escala/sonoplastia (28/12 noite)

Odair cobrou por voz que o jogo seguia horrível, botão para trás e pulo
ruins — as correções estavam prontas no overlay mas NÃO publicadas.
Publicado commit `1737b3c` na main (manifesto paths.txt, 26 arquivos,
um cartão aprovado com Odair presente): botão esquerda fora da zona do
gesto Android + multitoque por ponteiro, animações contínuas com blend/
molas, escala/câmera estilo console (framing.ts) e sonoplastia premium
(ultraAudio.ts). Deployment `dpl_9aTaWZdebXZqwLCYDfLpExuUe8mH` READY em
produção com o commit conferido; https://banana-game-pearl.vercel.app.
Evidência pré-push: 16 harnesses verdes, tsc limpo, vite build verde.
Smoke no aparelho segue com o Odair: segurar ◀, deslizar ▶→◀, pular
andando, retrato e paisagem.

## REBUILD completo (28/12/2026, pedido do Odair)

Odair rejeitou o remendo: "refazer de verdade", padrão altíssimo, fases
bem maiores estilo Mario, portas com área interna, plataforma bonita,
superpoderes, botões não travados e leve no celular, computador e
retrato/paisagem virando o celular. Motor novo em `src/game/`
(Game.tsx, courses.ts, physics.ts, characters.ts, world.ts, audio.ts);
o Game3D antigo saiu do App (fica no repo, fora do bundle).

- 10 fases longas (~110–150u, antes arena de 20u), gaps/stairs/
  plataformas móveis/trampolins/checkpoint, chefões 5/8/10 com barreira.
- Porta secreta em cada fase → sala bônus interna com poder e saída.
- Superpoderes em caixotes: ⭐ Casca Dourada invencível, 🪽 pulo duplo,
  🧲 ímã de bananas, 🔥 tiro triplo, 🛡️ escudo.
- Robô B.O.L.A. (2/4/7/9): Lua jogável com gravidade baixa +
  pedra-papel-tesoura valendo pontos.
- Física 120Hz: coyote/buffer/pulo variável/gravidade assimétrica,
  pisada com combo, hitstop leve, squash com mola.
- Toque: mapa de ponteiros, deslizar entre botões troca a ação,
  cancel/blur limpa tudo (nada travado), botões 72/84px longe das
  bordas anti-gesto; retrato jogável com aviso de girar; computador
  com teclado/mouse/controle e tela cheia.
- Leve: DPR adaptativo por FPS, sombras só nos personagens,
  instancing (flores/recorte de grama), culling por distância.
- Evidência: `testes/rebuild-harness.mjs` 76/76 (bot completa a
  fase 1), tsc limpo, vite build verde, screenshots headless
  menu/jogo/retrato conferidos (rebuild-*.png).
- Publicar: manifesto `paths-rebuild.txt`, um cartão com Odair
  presente. Smoke no aparelho: ◀ segurado, deslizar ▶→◀, pular
  andando, porta secreta, poder, girar o celular.
