# Motorista Elétrico — app próprio (v1)

Aplicativo web instalável (PWA) do Andrébp: lucro, metas e calculadora de
carga do BYD Dolphin GS. HTML/CSS/JS puro, **sem build step e sem Node** —
é só abrir os arquivos.

Ligado na planilha 2027 ("Gestão de lucro e custo UBER 2027") via Apps
Script: metas, janeiro e eventos ao vivo, sem demo. A tela **Hoje**
espelha o AppSheet, por etapas: botão "Iniciar trabalho" abre o
registro do dia (Turno 1; encerrado ele, as opções são iniciar o
Turno 2 opcional **ou** tocar em "Fechar o dia" — os campos do
fechamento, odômetro **final**, bateria final, ganhos Uber/99,
bônus de missão (R$, padrão 0, soma no bruto calculado), clima da
tarde e da noite (botões Sol/Nublado/Chuva/Temporal), corridas,
tempo online do app da Uber (h:min, pré-preenchido com a
duração dos turnos e editável — é ele que vai como horas trabalhadas
e é a base do R$/hora; a duração dos turnos aparece separada) e
"Carregou hoje?" (Sim abre quantas recargas, 1 ou 2, cada uma com
preço do kWh e quantidade de kWh — não há campo geral de preço,
preço só nos campos de cada recarga, e o do dia é o da primeira;
com Não nenhum campo de preço aparece e o cálculo/POST usam escondido o
último preço registrado, com nota discreta no calculado), só aparecem depois
desse clique, nunca durante o turno); odômetro/bateria
iniciais vêm do último fechamento e desempenho/custos são calculados.
Ao confirmar o fechamento, o dia é **gravado na planilha 2027**
(POST no Apps Script → linha no `Respostas_App`; a tela mostra a linha
gravada). Se a gravação falhar, o registro continua neste aparelho
(localStorage) com botão "Tentar gravar de novo" — nada é apagado.
A base do dia (odômetro/bateria/preço) vem do `ultimoFechamento` ou da
`abertura` (estado de abertura de janeiro) que a API devolve.
`app.html` é a versão de arquivo único para o PC.

## Como abrir

- **Jeito rápido:** dar dois cliques em `index.html` (abre no navegador).
  Funciona, mas sem instalar e sem offline.
- **Jeito completo (instalar + offline):** servir a pasta por http e abrir
  no navegador. Sem Node, dá com Python:

  ```
  cd app-motorista-eletrico
  python -m http.server 8000
  ```

  Depois abrir `http://localhost:8000` no computador. No celular, usar o
  IP do computador na mesma rede Wi-Fi, ex. `http://192.168.0.10:8000`
  (instalar como app de verdade pede https ou localhost; na rede local
  dá para criar atalho na tela inicial).

## Como instalar

- **Celular (Android/Chrome):** abrir o endereço → menu ⋮ →
  "Adicionar à tela inicial" / "Instalar app". Vira ícone igual aplicativo.
- **Desktop (Chrome/Edge):** abrir o endereço → ícone de instalar na barra
  de endereços → "Instalar". Abre em janela própria e desinstala como
  programa.
- Para desinstalar: segurar o ícone no celular → Desinstalar; no desktop,
  menu do app → Desinstalar.

## Estrutura

| Arquivo | O que é |
|---|---|
| `index.html` | Telas: Hoje, Mês, Metas, Carga |
| `styles.css` | Visual azul profundo + verde elétrico, Lexend, responsivo |
| `app.js` | Lógica das telas e da calculadora de carga |
| `data.js` | **Camada de dados** — único lugar que sabe de onde vêm os números |
| `config.js` | Configuração: só `ENDPOINT` (nenhum segredo no código) |
| `manifest.webmanifest` + `icon.svg` | Identidade do app instalável |
| `sw.js` | Offline básico (cache dos arquivos) |

## Fonte de dados

O `data.js` lê o Apps Script Web App da planilha 2027 (URL no
`config.js`; senha do app pedida na primeira abertura e, se ele
quiser, salva só neste aparelho em localStorage — botão discreto
"Sair / trocar senha" no rodapé) e expõe `CalculoDia` com a lógica do registro do dia.

Se um dia o app for vendido, troca-se o Apps Script por um servidor
próprio com banco de dados — de novo, só o `ENDPOINT` muda. As telas
nunca conversam direto com a fonte de dados, só com `data.js`.

## Números de referência (planilha 2027)

- Meta diária **R$ 275,87** · meta mensal **R$ 8.551,87**
- Meta **R$ 1,71/km** · **R$ 27,59/h** · **161 km/dia**
- Custo de energia **R$ 0,29/km** · bateria **44,9 kWh**
- Curva de carga: 66 kW até 66%, 44 até 85%, 27 até 95%, 13 até 100%;
  carga dividida = sessão inteira a 47% da potência do totem.

- Turnos registram HH:MM:SS (segundos); duração exata, sem arredondar pro minuto.

- 28/12 noite: tempo online aceita 10 / 10:00 / 10h30 / 10,5 e zero nunca grava; POST coage números (bateria sem "%"); tela Performance do Dia pós-fechamento (status meta, R$/h, R$/km, custos rodado/abastecido, lucro limpo se custo fixo vier da API senão parcial rotulado, bateria/kWh/desempenho, clima, semana/mês, planejamento amanhã, horários; sem base = "aguardando abertura").
