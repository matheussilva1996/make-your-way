# Make Your Way

Corrida multiplayer no navegador, inspirada em *Make Way*: a cada rodada cada jogador escolhe um trecho de pista e um
objeto para atrapalhar, e depois todos correm na pista que montaram juntos. Uma sala só, sem login. Dá para completar a sala
(ou jogar sozinho) com bots.

## Como se joga

1. Entre com um nome e escolha um carro (todos liberados e com a mesma física).
2. O anfitrião, que é quem entrou primeiro, escolhe quantas rodadas a partida terá (até 10) e quantas
   tentativas cada trecho dá antes de ser pulado (1, 2, 3, 5, 10 ou sem limite), e começa.
   Ele também escolhe quantos **bots** entram e o nível deles: **Fácil** (devagar, não desvia dos objetos), **Médio**
   ou **Difícil** (mais rápido, desvia e usa os poderes logo). Se alguém entrar com a sala cheia, um bot cede a vaga.
3. **Montagem:** cada um encaixa um trecho no fim da pista e põe um objeto em qualquer lugar dela. O botão **Girar**
   vira as curvas para um lado ou outro, planas, subindo ou descendo. Se a pista bater nela mesma (o jogo avisa antes e
   pede um segundo toque), os trechos e objetos daquela rodada saem, de todos, e a montagem recomeça.
   O anfitrião escolhe as **paredes**: como cada trecho, em tudo ou nenhuma.
4. **Corrida:** sempre desde a largada. Com 4 jogadores são 4 trechos na primeira rodada, 8 na segunda, 12 na terceira.
5. **Ranking** em barras, e a próxima rodada.

| Regra | Valor |
|---|---|
| Trecho completado | 50 pontos |
| Primeiro a chegar na rodada | +50 pontos |
| Caiu ou explodiu | volta quando alguém alcançar o próximo checkpoint, sem ganhar aquele trecho |
| Todos caíram | todos voltam no último checkpoint |
| Todos caíram no mesmo trecho até acabar as tentativas | o trecho é pulado, sem pontos (em "sem limite", só segue quando alguém passar) |
| Todos ausentes por 2 min | a rodada acaba |
| O primeiro passou um checkpoint | os outros têm 15 s; quem não passar é levado até lá, sem os pontos do trecho |
| 9 s parado | eliminado (quem continua ausente sai em 2 s, para não segurar os outros) |
| Capotado | o carro é desvirado sozinho em 2,5 s (ou na hora, com ↺ / R) |
| Depois que o primeiro chega | os outros têm 20 s |

Esses números ficam em `shared/config/game.js`.

**Sair:** o botão fica no alto da tela e pede um segundo toque. No menu da sala dá para entrar de novo na hora. No
meio de uma partida, quem saiu espera na tela inicial até ela terminar ou até todas as pessoas saírem (bots não contam).

**Controles** (escolhidos na sala, cada um com sua sensibilidade de 1 a 5): setas/WASD, volante na tela ou inclinar o celular. Espaço usa o poder das caixas "?"
(turbo, onda de choque ou pulo), C troca a câmera (perseguição ou aérea) e R (ou ↺) desvira o carro.
O volante fica à esquerda (gire com o polegar; soltou, ele centraliza) e os dois pedais à direita.
No celular, frear solta o acelerador; um toque no acelerador trava, outro solta, e segurando ele acelera só com o dedo em cima.

## Rodar

```bash
npm install
npm run dev            # jogo em http://localhost:5320, servidor na porta 3000
npm run bots -- 3      # em outro terminal: 3 clientes automáticos entram pela rede, para testar o servidor
npm test
```

Produção local: `npm run build && npm start` (porta 3000) ou `docker compose up --build`.

## Coolify

1. New Resource → este repositório → Build Pack **Dockerfile**.
2. Ports Exposes: **3000**. Um processo só entrega o jogo e o WebSocket (`/ws`), então basta um domínio com HTTPS.
   Sem HTTPS o celular não libera o sensor de inclinação.
3. Environment Variables (todas opcionais; mudou, é só reiniciar):

| Variável | Padrão | O que faz |
|---|---|---|
| `MAX_PLAYERS` | 6 | limite de jogadores na sala (até 24) |
| `BUILD_SECONDS` | 60 | segundos que cada um tem para escolher e colocar trecho e objeto; acabou, o jogo decide |
| `RESULT_SECONDS` | 10 | segundos do ranking na tela até a próxima rodada (o anfitrião pode adiantar) |
| `PORT` | 3000 | porta do servidor |

Use **uma réplica só**: a sala vive na memória do processo. Um deploy no meio da partida encerra a partida.
`/health` responde o estado do servidor.

## Organização

```
shared/   regras que valem dos dois lados (servidor e navegador)
  config/     regras da partida, física, carros
  track/      TrackBuilder (desenha trechos), pieces/ (catálogo), Layout (encaixe), geometry (malha)
  objects/    catálogo, onde podem ficar, efeitos e movimento
  physics/    Simulation, vehicle (suspensão, pneus, loop), powers
server/   net/ (arquivos e WebSocket), game/ (Room, Race) e game/phases/ (menu, montagem, corrida, ranking)
client/   race/ (previsão e câmera), build/ (montagem), world/, entities/, ui/, input/, audio/
tools/    dev, robôs e piloto automático usado nos testes
```

**Rede.** O servidor roda a física que vale (Rapier, 60 passos/s) e manda 30 retratos por segundo. Cada navegador roda a
mesma física para o carro responder na hora: a cada retrato ele volta para o estado do servidor e refaz os comandos que
o servidor ainda não viu (`client/race/Prediction.js`). Por isso tudo o que mexe no carro precisa estar em `shared/`, e
tudo o que muda o futuro dele precisa entrar em `Car.save()` e em `shared/protocol.js`.

**Trecho novo:** uma entrada em `shared/track/pieces/`. Comece e termine com `straight` plano; a miniatura, a malha, a
colisão e o teste (`npm test` passa um piloto automático por ele, largando parado) saem de graça.

**Objeto novo:** uma entrada em `shared/objects/catalog.js`, o efeito em `effects.js` (ou o movimento em `motion.js`) e
o desenho em `client/world/objects.js`.

## Créditos

Carros do Sketchfab, com autores e licenças em [public/creditos.md](public/creditos.md). Alguns proíbem uso comercial.
Os sons são sintetizados no navegador.
