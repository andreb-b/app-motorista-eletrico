// Camada de dados: lê e grava na planilha 2027 via Apps Script
// (config.js). Sem demo disfarçado: se a API falhar, as telas mostram
// erro claro e o registro do dia NÃO é apagado.
(function () {
  "use strict";

  var cache = null;
  var CHAVE_SENHA = "senhaAppMotoristaEletrico";
  // Última resposta já processada (só os dados que as telas exibem:
  // metas, janeiro, eventos, base) pra abrir na hora enquanto a
  // planilha responde em segundo plano (~6s do Apps Script).
  // Nunca guarda senha nem a resposta bruta da API.
  var CHAVE_CACHE_LOCAL = "cacheDadosMotoristaEletricoV1";
  var senhaSessao = null;
  var pedidoSenha = null;

  function senhaSalva() {
    try { return localStorage.getItem(CHAVE_SENHA) || null; }
    catch (e) { return null; }
  }
  function guardarSenha(senha, salvar) {
    senhaSessao = senha;
    try {
      if (salvar) localStorage.setItem(CHAVE_SENHA, senha);
      else localStorage.removeItem(CHAVE_SENHA);
    } catch (e) { /* segue só nesta sessão */ }
  }
  function apagarCacheLocal() {
    try { localStorage.removeItem(CHAVE_CACHE_LOCAL); } catch (e) {}
  }
  function salvarCacheLocal(dados) {
    try {
      localStorage.setItem(CHAVE_CACHE_LOCAL, JSON.stringify({
        salvoEm: Date.now(),
        dia: new Date().toLocaleDateString("en-CA"),
        dados: dados
      }));
    } catch (e) { /* sem espaço/sem permissão: segue sem cache */ }
  }
  // Devolve {dados, salvoEm} ou null. Valida o formato (cache de
  // versão antiga/corrompido é descartado) e não deixa dado de ontem
  // fingir ser de hoje: "hoje" zera e eventos passados saem.
  function lerCacheLocal() {
    var bruto;
    try { bruto = JSON.parse(localStorage.getItem(CHAVE_CACHE_LOCAL)); }
    catch (e) { return null; }
    var d = bruto && bruto.dados;
    if (!d || !d.metas || !d.janeiro || !Array.isArray(d.eventos) ||
        !Array.isArray(d.janeiro.dias)) {
      apagarCacheLocal();
      return null;
    }
    var hojeISO = new Date().toLocaleDateString("en-CA");
    if (bruto.dia !== hojeISO) d.hoje = null;
    d.eventos = d.eventos.filter(function (e) {
      return e && e.Data >= hojeISO;
    });
    return { dados: d, salvoEm: bruto.salvoEm || null };
  }
  function esquecerSenha() {
    senhaSessao = null;
    cache = null;
    apagarCacheLocal(); // sair/trocar senha não mostra dado de antes
    try { localStorage.removeItem(CHAVE_SENHA); } catch (e) {}
  }
  function pedirSenha(mensagem) {
    if (pedidoSenha) return pedidoSenha;
    pedidoSenha = new Promise(function (resolve) {
      var tela = document.getElementById("tela-senha");
      var form = document.getElementById("form-senha");
      var campo = document.getElementById("campo-senha-app");
      var salvar = document.getElementById("salvar-senha-app");
      var erro = document.getElementById("erro-senha-app");
      if (!tela || !form || !campo) {
        var digitada = window.prompt("Senha do app") || "";
        guardarSenha(digitada, false);
        resolve(digitada);
        return;
      }
      erro.textContent = mensagem || "";
      campo.value = "";
      tela.hidden = false;
      setTimeout(function () { campo.focus(); }, 0);
      form.onsubmit = function (ev) {
        ev.preventDefault();
        var senha = campo.value.trim();
        if (!senha) { erro.textContent = "Digite a senha do app."; return; }
        guardarSenha(senha, !!(salvar && salvar.checked));
        tela.hidden = true;
        campo.value = "";
        resolve(senha);
      };
    }).then(function (senha) { pedidoSenha = null; return senha; });
    return pedidoSenha;
  }
  function obterSenha(mensagem) {
    if (mensagem) return pedirSenha(mensagem);
    if (senhaSessao) return Promise.resolve(senhaSessao);
    var salva = senhaSalva();
    if (salva) { senhaSessao = salva; return Promise.resolve(salva); }
    return pedirSenha("");
  }
  function erroSenha() {
    var e = new Error("Senha recusada pela planilha");
    e.senhaRecusada = true;
    return e;
  }

  // Uma busca só por vez, compartilhada entre todas as abas:
  // quem chamar carregar() de novo recebe a mesma promessa, sem
  // bater no Apps Script outra vez. carregar(true) força busca nova
  // (atualização automática/manual), mas nunca duas ao mesmo tempo:
  // se já há uma em andamento, devolve ela.
  var buscaEmAndamento = null;
  function buscar(forcar) {
    if (buscaEmAndamento) return buscaEmAndamento;
    if (cache && !forcar) return cache;
    var url = window.APP_CONFIG.ENDPOINT;
    if (!url) return Promise.reject(new Error("Endpoint não configurado"));
    function tentar(mensagem) {
      return obterSenha(mensagem).then(function (senha) {
        return fetch(url + "?token=" + encodeURIComponent(senha));
      }).then(function (r) {
        if (!r.ok) throw new Error("A planilha respondeu " + r.status);
        return r.json();
      }).then(function (r) {
        if (!r.ok) throw erroSenha();
        return r;
      }).catch(function (e) {
        if (e && e.senhaRecusada) {
          esquecerSenha();
          return tentar("Senha incorreta. Digite a senha do app de novo.");
        }
        throw e;
      });
    }
    buscaEmAndamento = tentar("").then(function (r) {
      buscaEmAndamento = null;
      return r;
    }).catch(function (e) {
      buscaEmAndamento = null;
      cache = null;
      throw e;
    });
    cache = buscaEmAndamento;
    return cache;
  }

  function numero(v) {
    if (typeof v === "number" && isFinite(v)) return v;
    if (typeof v !== "string") return 0;
    var m = v.match(/-?\d[\d.,]*/);
    if (!m) return 0;
    var t = m[0].replace(/[.,]+$/, "");
    if (t.indexOf(",") >= 0) t = t.replace(/\./g, "").replace(",", ".");
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
    var n = parseFloat(t);
    return isFinite(n) ? n : 0;
  }
  function numeroOuNull(v) {
    var n = numero(v);
    return n > 0 ? n : null;
  }
  // Primeiro valor numérico positivo entre chaves possíveis do objeto
  // (a API pode nomear o campo de mais de um jeito).
  function primeiroNumero(obj, chaves) {
    if (!obj) return null;
    for (var i = 0; i < chaves.length; i++) {
      var v = numeroOuNull(obj[chaves[i]]);
      if (v !== null) return v;
    }
    return null;
  }
  // Bateria pode vir em % (0–100) ou fração (0–1, como o
  // Porcentagem_bateria_final do Respostas_App). Normaliza pra %.
  function percentual(v) {
    if (typeof v !== "number" || !isFinite(v) || v < 0) return null;
    return v <= 1 ? v * 100 : v;
  }
  function primeiroPercentual(obj, chaves) {
    if (!obj) return null;
    for (var i = 0; i < chaves.length; i++) {
      var v = percentual(obj[chaves[i]]);
      if (v !== null) return v;
    }
    return null;
  }

  window.DataLayer = {
    carregar: function (forcar) {
      return buscar(forcar).then(function (r) {
        var m = r.metas || {};
        var p = m.parametros || {};
        var metas = {
          metaDiaria: numero(m["Meta_Diaria_Bruta_R$"]),
          metaMensal: numero(m["Meta_Mensal_R$"]),
          metaKm: numero(m["Meta_diaria_km"]),
          metaHora: numero(m["Meta_hora"]),
          kmDia: numero(m["Meta_km_dia"]),
          // Meta de horas/dia (Parametro_eletrico Meta_horas_diarias,
          // pode vir número ou texto "10 Horas"); sem ela, app usa 10.
          metaHorasDia: (function () {
            var fontes = [m, p];
            for (var i = 0; i < fontes.length; i++) {
              for (var chave in fontes[i]) {
                if (!/meta.*horas.*diar|horas.*diar/i.test(chave)) continue;
                var v = fontes[i][chave];
                var n = typeof v === "number" ? v
                  : parseFloat(String(v).replace(",", "."));
                if (isFinite(n) && n > 0 && n <= 24) return n;
              }
            }
            return null;
          })(),
          custoEnergiaKm: numero(p["Custo por km Combutivel"]),
          custoFixoDia: (function () {
            if (numero(r.custoFixoDia) > 0) return numero(r.custoFixoDia);
            var fontes = [p, m, r.custoCarroEletrico || {}];
            for (var i = 0; i < fontes.length; i++) {
              for (var chave in fontes[i]) {
                if (/custo.*fixo.*(dia|diario)|fixo.*diario/i.test(chave) &&
                    numero(fontes[i][chave]) > 0) return numero(fontes[i][chave]);
              }
            }
            return null;
          })(),
          capacidadeBateria: numero(p["Capacidade_bateria"]) || 44.9
        };

        // DIÁRIO UBER JAN: linhas após o cabeçalho (índice 5).
        // Colunas: 1 Data, 2 Bruto Uber+99, 4 KM Rodados, 11 Lucro Limpo.
        // Número da célula do diário: aceita número puro (API) ou
        // texto formatado ("R$ 381,77", "165 km", "67%"). Sem número
        // legível, null — a tela mostra "—", nunca inventa.
        function celulaNumero(v) {
          if (typeof v === "number" && isFinite(v)) return v;
          if (typeof v !== "string") return null;
          // Primeiro número do texto: célula G é "24,5 kw de 55% da
          // capacidade" — concatenar os dois dava 24,555 kWh.
          var m = v.match(/-?\d[\d.,]*/);
          if (!m) return null;
          var t = m[0].replace(/[.,]+$/, "");
          if (t.indexOf(",") >= 0) t = t.replace(/\./g, "").replace(",", ".");
          else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
          var n = parseFloat(t);
          return isFinite(n) ? n : null;
        }
        // Hora trabalhada do diário: fração de dia (0,366 = 8:47),
        // horas decimais (>1 e <=24) ou texto "8:47:00". Devolve ms.
        function celulaDuracaoMs(v) {
          if (typeof v === "string" && /^\d+:[0-5]\d/.test(v.trim())) {
            var partes = v.trim().split(":");
            return ((+partes[0]) * 3600 + (+partes[1]) * 60 +
              (+(partes[2] || 0))) * 1000;
          }
          var n = celulaNumero(v);
          if (n === null || n <= 0) return null;
          return (n <= 1 ? n * 24 : n) * 3600000;
        }
        var linhas = ((r.diarioJan || {}).resumo || []).slice(6).filter(function (l) {
          return l && typeof l[1] === "string" && /^\d{4}-\d{2}-\d{2}/.test(l[1]);
        });
        var brutoMes = 0, kmMes = 0, diasTrabalhados = 0, lucroMes = 0;
        // Dias do diário pra tela Diário: só dia com bruto ou km
        // registrado (janeiro zerado = lista vazia, sem inventar).
        // Lucro limpo só quando a planilha entrega número na coluna 11
        // (pode ser negativo); sem número, null e a tela mostra "—".
        var diasDiario = [];
        linhas.forEach(function (l) {
          // Só dia trabalhado entra nas somas do mês: dia futuro tem
          // lucro limpo negativo (custo fixo sem bruto) e somar tudo
          // dava -R$ 7.616,03 na Inteligência em vez de R$ 98,13.
          var brutoDia = celulaNumero(l[2]) || 0;
          var kmDiaSoma = celulaNumero(l[4]) || 0;
          if (brutoDia > 0 || kmDiaSoma > 0) {
            brutoMes += brutoDia;
            kmMes += kmDiaSoma;
            lucroMes += celulaNumero(l[11]) || 0;
            diasTrabalhados++;
            diasDiario.push({
              data: l[1].slice(0, 10),
              bruto: celulaNumero(l[2]),
              lucroLimpo: celulaNumero(l[11])
            });
          }
        });
        diasDiario.sort(function (a, b) {
          return a.data < b.data ? -1 : a.data > b.data ? 1 : 0;
        });
        // Performance por dia, direto do DIÁRIO (mesma fonte em
        // qualquer aparelho — antes era só o histórico local do
        // celular que fechou). Colunas do DIÁRIO UBER JAN:
        // 2 bruto, 3 odômetro final, 4 km, 5 preço, 6 kWh rodados,
        // 7 média km/kWh, 8 custo energia, 9 custo/km, 10 fixo dia,
        // 11 lucro limpo, 12 avaliação, 13 R$/km, 16 R$/hora,
        // 17 hora trabalhada, 18 bruto 99, 19 bruto Uber,
        // 21 kWh abastecido, 22 valor abastecido, 24 abasteceu,
        // 25 corridas, 26 bateria final %, 27 % gasta,
        // 28 ticket médio, 29 meta diária do dia. Coluna que a API
        // não entregar vira null e a tela mostra "—".
        // Bateria inicial de cada dia = bateria final do dia anterior
        // no diário. No primeiro dia ela vem da abertura (preenchida
        // mais abaixo, quando a abertura já foi lida).
        var bateriaInicialPorData = {};
        var bateriaFinalAnterior = null;
        var linhasOrdenadas = linhas.slice().sort(function (a, b) {
          return a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0;
        });
        linhasOrdenadas.forEach(function (l) {
          if (bateriaFinalAnterior !== null) {
            bateriaInicialPorData[l[1].slice(0, 10)] = bateriaFinalAnterior;
          }
          var bateriaFinalLinha = percentual(celulaNumero(l[26]));
          if (bateriaFinalLinha !== null) {
            bateriaFinalAnterior = bateriaFinalLinha;
          }
        });
        var performanceDias = [];
        linhas.forEach(function (l) {
          var bruto = celulaNumero(l[2]);
          var kmDia = celulaNumero(l[4]);
          if (!((bruto || 0) > 0 || (kmDia || 0) > 0)) return;
          var brutoUber = celulaNumero(l[19]);
          var bruto99 = celulaNumero(l[18]);
          performanceDias.push({
            data: l[1].slice(0, 10),
            bruto: bruto, odoFinal: celulaNumero(l[3]), km: kmDia,
            precoEnergia: celulaNumero(l[5]),
            kwhRodados: celulaNumero(l[6]),
            mediaKmKwh: celulaNumero(l[7]),
            custoEnergia: celulaNumero(l[8]),
            custoPorKm: celulaNumero(l[9]),
            custoFixoDia: celulaNumero(l[10]),
            lucroLimpo: celulaNumero(l[11]),
            avaliacao: typeof l[12] === "string" && l[12] ? l[12] : null,
            rKm: celulaNumero(l[13]),
            rHora: celulaNumero(l[16]),
            msTrabalhado: celulaDuracaoMs(l[17]),
            bruto99: bruto99, brutoUber: brutoUber,
            // Bônus não tem coluna no diário: só aparece se der pra
            // derivar (bruto − Uber − 99), senão null.
            bonusMissao: bruto !== null && brutoUber !== null &&
              bruto99 !== null && bruto - brutoUber - bruto99 > 0.005
              ? bruto - brutoUber - bruto99 : null,
            kwhAbastecido: celulaNumero(l[21]),
            valorAbastecido: celulaNumero(l[22]),
            abasteceu: typeof l[24] === "string"
              ? /sim/i.test(l[24]) : null,
            corridas: celulaNumero(l[25]),
            bateriaInicial: bateriaInicialPorData[l[1].slice(0, 10)] || null,
            // % pode vir fração (0,67) ou número (67): normaliza.
            bateriaFinal: percentual(celulaNumero(l[26])),
            bateriaGastaPct: (function () {
              var v = celulaNumero(l[27]);
              return v === null ? null : (v <= 1 ? v * 100 : v);
            })(),
            ticketMedio: celulaNumero(l[28]),
            metaDiariaDia: celulaNumero(l[29])
          });
        });
        performanceDias.sort(function (a, b) {
          return a.data < b.data ? -1 : a.data > b.data ? 1 : 0;
        });

        // Fechamentos do Respostas_App (campo novo da API): clima,
        // horários dos turnos e detalhe das recargas, que o DIÁRIO
        // não tem. Se a API ainda não entregar `fechamentos`, fica
        // lista vazia e nada muda nas telas.
        function dataFechamento(v) {
          if (typeof v === "number" && isFinite(v) && v > 30000) {
            // Serial de data da planilha (dias desde 30/12/1899).
            return new Date(Date.UTC(1899, 11, 30) +
              Math.floor(v) * 86400000).toISOString().slice(0, 10);
          }
          if (typeof v !== "string") return null;
          var t = v.trim();
          var iso = /^(\d{4}-\d{2}-\d{2})/.exec(t);
          if (iso) return iso[1];
          var br = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(t);
          return br ? br[3] + "-" + br[2] + "-" + br[1] : null;
        }
        function horaFechamento(dataISO, v) {
          if (!dataISO || v === null || v === undefined || v === "") {
            return null;
          }
          var h = null, m = 0, s = 0, achou;
          if (typeof v === "number" && isFinite(v) && v > 0) {
            // Fração de dia (0,55 = 13:12) ou serial com hora.
            var fracao = v > 24 ? v - Math.floor(v) : (v <= 1 ? v : v / 24);
            var segundos = Math.round(fracao * 86400) % 86400;
            h = Math.floor(segundos / 3600);
            m = Math.floor((segundos % 3600) / 60);
            s = segundos % 60;
          } else if (typeof v === "string") {
            achou = /(?:T|\s)(\d{1,2}):([0-5]\d)(?::([0-5]\d))?/.exec(v) ||
              /^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/.exec(v.trim()) ||
              /^(\d{1,2})h([0-5]?\d)?$/.exec(v.trim());
            if (!achou) return null;
            h = parseInt(achou[1], 10);
            m = parseInt(achou[2] || "0", 10);
            s = parseInt(achou[3] || "0", 10);
          } else {
            return null;
          }
          if (h === null || h < 0 || h > 23) return null;
          function dois(n) { return String(n).padStart(2, "0"); }
          return dataISO + "T" + dois(h) + ":" + dois(m) + ":" + dois(s);
        }
        function climaFechamento(v) {
          if (typeof v !== "string") return null;
          var t = v.trim().toLowerCase();
          var validos = {
            sol: "Sol", nublado: "Nublado",
            chuva: "Chuva", temporal: "Temporal"
          };
          return validos[t] || null;
        }
        function numeroPositivoOuNull(v) {
          var n = celulaNumero(v);
          return n !== null && n > 0 ? n : null;
        }
        var fechamentos = (Array.isArray(r.fechamentos)
          ? r.fechamentos : []).map(function (f) {
          if (!f || typeof f !== "object") return null;
          var data = dataFechamento(f.data);
          if (!data) return null;
          var recargas = [
            { precoKwh: numeroPositivoOuNull(f.precoKwh1),
              qtdKwh: numeroPositivoOuNull(f.qtdKwh1) },
            { precoKwh: numeroPositivoOuNull(f.precoKwh2),
              qtdKwh: numeroPositivoOuNull(f.qtdKwh2) }
          ].filter(function (recarga) {
            return recarga.precoKwh !== null || recarga.qtdKwh !== null;
          });
          var qtdRecargas = numeroPositivoOuNull(f.qtdRecargas);
          qtdRecargas = qtdRecargas === null
            ? (recargas.length || null) : Math.round(qtdRecargas);
          if (qtdRecargas !== null) recargas = recargas.slice(0, qtdRecargas);
          return {
            data: data,
            turno1Inicio: horaFechamento(data, f.horaInicioT1),
            turno1Fim: horaFechamento(data, f.horaFimT1),
            turno2Inicio: horaFechamento(data, f.horaInicioT2),
            turno2Fim: horaFechamento(data, f.horaFimT2),
            climaTarde: climaFechamento(f.climaTarde),
            climaNoite: climaFechamento(f.climaNoite),
            qtdRecargas: qtdRecargas,
            recargas: recargas,
            precoKwh1: numeroPositivoOuNull(f.precoKwh1),
            qtdKwh1: numeroPositivoOuNull(f.qtdKwh1),
            precoKwh2: numeroPositivoOuNull(f.precoKwh2),
            qtdKwh2: numeroPositivoOuNull(f.qtdKwh2)
          };
        }).filter(function (f) { return f !== null; })
          .sort(function (a, b) {
            return a.data < b.data ? -1 : a.data > b.data ? 1 : 0;
          });
        // Merge por data nos dias da Performance (a tela também
        // reaplica por cima do histórico local, sem sobrescrever o
        // que o aparelho já tem).
        var fechamentoPorData = {};
        fechamentos.forEach(function (f) { fechamentoPorData[f.data] = f; });
        performanceDias.forEach(function (dia) {
          var f = fechamentoPorData[dia.data];
          dia.climaTarde = f ? f.climaTarde : null;
          dia.climaNoite = f ? f.climaNoite : null;
          dia.turno1Inicio = f ? f.turno1Inicio : null;
          dia.turno1Fim = f ? f.turno1Fim : null;
          dia.turno2Inicio = f ? f.turno2Inicio : null;
          dia.turno2Fim = f ? f.turno2Fim : null;
          dia.qtdRecargas = f ? f.qtdRecargas : null;
          dia.recargas = f ? f.recargas : [];
          if (!f) return;
          var qtdKwhRecargas = f.recargas.reduce(function (soma, recarga) {
            return soma + (recarga.qtdKwh || 0);
          }, 0);
          var valorRecargas = f.recargas.reduce(function (soma, recarga) {
            return soma + (recarga.precoKwh && recarga.qtdKwh
              ? recarga.precoKwh * recarga.qtdKwh : 0);
          }, 0);
          if (dia.kwhAbastecido === null && qtdKwhRecargas > 0) {
            dia.kwhAbastecido = qtdKwhRecargas;
          }
          if (dia.valorAbastecido === null && valorRecargas > 0) {
            dia.valorAbastecido = valorRecargas;
          }
          if (dia.abasteceu === null && f.qtdRecargas > 0) {
            dia.abasteceu = true;
          }
        });

        // Base do dia vinda da planilha, em ordem de recência:
        // 1) ultimoFechamento: última linha do Respostas_App (odômetro,
        //    bateria e preço do último dia fechado de verdade);
        // 2) abertura: estado de abertura de 2027 no DIÁRIO UBER JAN
        //    (odômetro inicial D2, preço O2, bateria P2) — vale enquanto
        //    nenhum dia de 2027 foi fechado;
        // 3) última linha do diário com odômetro final (coluna 3).
        var doDiario = null;
        linhas.forEach(function (l) {
          if (numero(l[3]) > 0) {
            doDiario = {
              data: l[1],
              odoFinal: numero(l[3]),
              bateriaFinal: null,
              precoEnergia: numero(l[5]) > 0 ? numero(l[5]) : null,
              fonte: "diario"
            };
          }
        });

        var aberturaBruta = r.abertura || null;
        var abertura = aberturaBruta ? {
          // Abertura é o fechamento de 31/12/2026 lançado em janeiro;
          // a data serve só pra comparar recência com a base local.
          data: "2026-12-31",
          odoFinal: primeiroNumero(aberturaBruta,
            ["odometroInicial", "odoInicial", "odometro", "odoFinal"]),
          bateriaFinal: primeiroPercentual(aberturaBruta,
            ["bateriaPct", "bateriaFinalPct", "bateriaFinal", "bateria"]),
          precoEnergia: primeiroNumero(aberturaBruta,
            ["precoEnergia", "precoCombustivel", "Preco_Combustivel"]),
          fonte: "abertura"
        } : null;
        if (abertura && !abertura.odoFinal &&
            abertura.bateriaFinal === null && !abertura.precoEnergia) {
          abertura = null; // abertura ainda não lançada (células vazias)
        }
        // Primeiro dia do diário: bateria inicial é a da abertura
        // (fechamento de 31/12/2026), ex.: 37% → 67% em 01/01.
        if (abertura && abertura.bateriaFinal !== null &&
            performanceDias.length && linhasOrdenadas.length &&
            performanceDias[0].data === linhasOrdenadas[0][1].slice(0, 10) &&
            performanceDias[0].bateriaInicial === null) {
          performanceDias[0].bateriaInicial = abertura.bateriaFinal;
        }

        var ultimoBruto = r.ultimoFechamento || null;
        var ultimoFechamento = ultimoBruto ? {
          data: typeof (ultimoBruto.data || ultimoBruto.Data) === "string"
            ? (ultimoBruto.data || ultimoBruto.Data).slice(0, 10) : null,
          odoFinal: primeiroNumero(ultimoBruto,
            ["odometroFinal", "odoFinal", "Odômetro_Final", "odometro"]),
          bateriaFinal: primeiroPercentual(ultimoBruto,
            ["bateriaFinalPct", "Porcentagem_bateria_final",
             "bateriaFinal", "bateriaPct"]),
          precoEnergia: primeiroNumero(ultimoBruto,
            ["precoEnergia", "Preco_Combustivel", "precoCombustivel"]),
          fonte: "ultimoFechamento"
        } : null;
        if (ultimoFechamento && !ultimoFechamento.odoFinal &&
            ultimoFechamento.bateriaFinal === null &&
            !ultimoFechamento.precoEnergia) {
          ultimoFechamento = null;
        }

        // Junta campo a campo: o mais recente manda, o anterior completa
        // o que faltar (ex.: abertura tem bateria, diário tem preço).
        var ultimoFechamentoPlanilha = null;
        [abertura, doDiario, ultimoFechamento].forEach(function (parte) {
          if (!parte) return;
          if (!ultimoFechamentoPlanilha) {
            ultimoFechamentoPlanilha = {
              data: parte.data, odoFinal: parte.odoFinal,
              bateriaFinal: parte.bateriaFinal,
              precoEnergia: parte.precoEnergia, fonte: parte.fonte
            };
            return;
          }
          if (parte.odoFinal) ultimoFechamentoPlanilha.odoFinal = parte.odoFinal;
          if (parte.bateriaFinal !== null) {
            ultimoFechamentoPlanilha.bateriaFinal = parte.bateriaFinal;
          }
          if (parte.precoEnergia) {
            ultimoFechamentoPlanilha.precoEnergia = parte.precoEnergia;
          }
          if (parte.data) ultimoFechamentoPlanilha.data = parte.data;
          ultimoFechamentoPlanilha.fonte = parte.fonte;
        });

        var hojeISO = new Date().toLocaleDateString("en-CA");
        var linhaHoje = null;
        linhas.forEach(function (l) { if (l[1] === hojeISO) linhaHoje = l; });

        var resultado = {
          metas: metas,
          janeiro: {
            bruto: brutoMes,
            lucroLimpo: lucroMes,
            km: kmMes,
            diasTrabalhados: diasTrabalhados,
            dias: diasDiario,
            performanceDias: performanceDias,
            comecou: brutoMes > 0 || kmMes > 0
          },
          hoje: linhaHoje ? {
            bruto: numero(linhaHoje[2]),
            km: numero(linhaHoje[4]),
            lucroLimpo: numero(linhaHoje[11])
          } : null,
          ultimoFechamentoPlanilha: ultimoFechamentoPlanilha,
          fechamentos: fechamentos,
          abertura: abertura,
          ultimoFechamento: ultimoFechamento,
          revisao: r.revisao || r.proximaRevisao || null,
          // Aba Revisões (linhas por cabeçalho) + odômetro atual, se a
          // API entregar; ausentes = null e a tela diz que não tem.
          revisoes: Array.isArray(r.revisoes) ? r.revisoes : null,
          // Abas Imposto de Renda / Multas / Desempenho e Autonomia
          // (linhas por cabeçalho); ausentes = null, tela explica.
          imposto: Array.isArray(r.imposto) ? r.imposto : null,
          multas: Array.isArray(r.multas) ? r.multas : null,
          desempenho: Array.isArray(r.desempenho) ? r.desempenho : null,
          // Ranking da Jornada: objeto {ano:[linhas cab. linha 5],
          // mensal:[linhas cab. linha 18]} ou array (só ano).
          // Painel da Jornada: linhas cab. linha 4.
          ranking: (r.ranking && typeof r.ranking === "object")
            ? r.ranking : null,
          jornada: Array.isArray(r.jornada) ? r.jornada : null,
          odometroAtual: primeiroNumero(r,
            ["odometroAtual", "odometro", "odoAtual"]),
          eventos: (r.eventos || []).map(function (e) {
            if (!e) return e;
            var copia = {};
            for (var k in e) copia[k] = e[k];
            copia.Data = dataFechamento(e.Data) || e.Data;
            return copia;
          }).filter(function (e) { return e && e.Data >= hojeISO; })
            .sort(function (a, b) { return a.Data < b.Data ? -1 : 1; })
        };
        salvarCacheLocal(resultado);
        return resultado;
      });
    },

    // Últimos dados exibidos, salvos neste aparelho (ou null).
    // A tela mostra isso na hora e busca o fresco com carregar().
    cacheLocal: function () { return lerCacheLocal(); },

    // Grava o fechamento do dia no Respostas_App da planilha 2027 via
    // Apps Script. text/plain evita o preflight CORS (o corpo continua
    // sendo JSON). Resolve com {ok:true, linha} ou rejeita com erro
    // claro — quem chama mantém o registro e oferece tentar de novo.
    fecharDia: function (dados) {
      var url = window.APP_CONFIG.ENDPOINT;
      if (!url) return Promise.reject(new Error("Endpoint não configurado"));
      // Números sempre como número no JSON (bateria gravou "74%" texto
      // no teste): coage e tira "%"/vírgula de qualquer campo numérico.
      function numPost(v) {
        if (v === null || v === undefined || v === "") return null;
        var t = String(v).replace("%", "").trim();
        if (t.indexOf(",") >= 0) t = t.replace(/\./g, "").replace(",", ".");
        var n = typeof v === "number" ? v : parseFloat(t);
        return isFinite(n) ? n : null;
      }
      // Horas: internamente são horas decimais (8,783 = 8:47) e a
      // validação continua nessa unidade. Mas a coluna Horas_trabalhada
      // da planilha é duração (fração de dia): mandar 8,783 fazia a
      // célula ler 210:48. No POST vai horas/24 (0,366 = 8:47).
      var horasDecimais = numPost(dados.horasTrabalhada);
      var qtdKwh1Post = numPost(dados.qtdKwh1);
      var qtdKwh2Post = numPost(dados.qtdKwh2);
      var corpo = {
        token: senhaSessao || senhaSalva() || "",
        acao: "fecharDia",
        data: dados.data,
        ganhosUber: numPost(dados.ganhosUber),
        odometroFinal: numPost(dados.odometroFinal),
        precoEnergia: numPost(dados.precoEnergia),
        ganhos99: numPost(dados.ganhos99),
        horasTrabalhada: horasDecimais === null ? null : horasDecimais / 24,
        idTurno: dados.idTurno,
        horaInicioT1: dados.horaInicioT1,
        horaFimT1: dados.horaFimT1,
        horaInicioT2: dados.horaInicioT2,
        horaFimT2: dados.horaFimT2,
        qtdCorridas: numPost(dados.qtdCorridas),
        bateriaFinalPct: numPost(dados.bateriaFinalPct),
        abasteceuHoje: dados.abasteceuHoje,
        qtdRecargas: numPost(dados.qtdRecargas),
        precoKwh1: numPost(dados.precoKwh1),
        qtdKwh1: qtdKwh1Post,
        precoKwh2: numPost(dados.precoKwh2),
        qtdKwh2: qtdKwh2Post,
        // Compatibilidade: total das recargas do dia, que a API grava
        // na coluna legada Litros_Abastecidos (o diário lê dali o kWh
        // abastecido). Sem recarga, 0.
        qtdKwh: (qtdKwh1Post || 0) + (qtdKwh2Post || 0),
        bonusMissao: numPost(dados.bonusMissao),
        climaTarde: dados.climaTarde,
        climaNoite: dados.climaNoite
      };
      // Dia sem trabalho grava horas zeradas de propósito (só
      // odômetro/bateria, pra continuidade); dia trabalhado continua
      // exigindo tempo online maior que zero.
      if (!dados.naoTrabalhou && !(horasDecimais > 0)) {
        return Promise.reject(new Error("tempo online inválido (zero) — confira o campo"));
      }
      if (dados.naoTrabalhou) corpo.horasTrabalhada = 0;
      if (corpo.bateriaFinalPct === null || corpo.bateriaFinalPct < 0 ||
          corpo.bateriaFinalPct > 100) {
        return Promise.reject(new Error("bateria final inválida — informe entre 0 e 100"));
      }
      function enviar(mensagem) {
        return obterSenha(mensagem).then(function (senha) {
          corpo.token = senha;
          return fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(corpo)
      }).then(function (r) {
        if (!r.ok) throw new Error("A planilha respondeu " + r.status);
        return r.json();
      }).then(function (r) {
        if (!r || !r.ok) {
          var msg = r && (r.erro || r.mensagem);
          if (!msg || /senha|token|acesso|autoriz/i.test(msg)) throw erroSenha();
          throw new Error(msg);
        }
        cache = null; // próxima leitura já enxerga o dia gravado
        return r;
          });
        }).catch(function (e) {
          if (e && e.senhaRecusada) {
            esquecerSenha();
            return enviar("Senha incorreta. Digite a senha do app de novo para gravar.");
          }
          throw e;
        });
      }
      return enviar("");
    },

    sair: function () {
      esquecerSenha();
      return pedirSenha("Digite a nova senha do app.");
    },
    invalidarCache: function () { cache = null; apagarCacheLocal(); }
  };

  // Cálculo do dia (mesma lógica do registro AppSheet): odômetro inicial e
  // bateria inicial vêm do último fechamento (base), nunca são digitados.
  // Desempenho do carro e custos são calculados, não digitados.
  function intervaloMs(inicioISO, fimISO, agoraMs) {
    if (!inicioISO) return 0;
    var ini = new Date(inicioISO).getTime();
    var fim = fimISO ? new Date(fimISO).getTime() : agoraMs;
    if (!isFinite(ini) || !isFinite(fim)) return 0;
    if (fim < ini) fim += 24 * 3600000; // turno que vira a meia-noite
    return Math.max(0, fim - ini);
  }

  // Tempo online digitado no formato h:min (como no app da Uber).
  // parse devolve horas decimais ou null se o formato estiver errado
  // (minutos 0–59, total maior que zero e no máximo 24:00).
  window.TempoOnline = {
    // Aceita "10", "10:00", "10h", "10h30", "10,5", "10.5" (ele digitou
    // só "10" no teste e gravou 00:00:00 — nunca mais zero silencioso).
    parse: function (texto) {
      if (typeof texto === "number") texto = String(texto);
      if (typeof texto !== "string") return null;
      var t = texto.trim().toLowerCase().replace(/\s+/g, "");
      var horas = null, m;
      if ((m = /^(\d{1,2}):([0-5]\d)(?::[0-5]\d)?$/.exec(t))) {
        horas = parseInt(m[1], 10) + parseInt(m[2], 10) / 60;
      } else if ((m = /^(\d{1,2})h(?:([0-5]?\d)(?:min)?)?$/.exec(t))) {
        horas = parseInt(m[1], 10) + (m[2] ? parseInt(m[2], 10) / 60 : 0);
      } else if ((m = /^(\d{1,2})(?:[.,](\d+))?$/.exec(t))) {
        horas = parseFloat(m[1] + "." + (m[2] || "0"));
      }
      return horas !== null && horas > 0 && horas <= 24 ? horas : null;
    },
    formatar: function (ms) {
      var minutos = Math.max(0, Math.round(ms / 60000));
      return Math.floor(minutos / 60) + ":" +
        String(minutos % 60).padStart(2, "0");
    }
  };

  window.CalculoDia = {
    duracaoTurnosMs: function (reg, agoraMs) {
      reg = reg || {};
      agoraMs = agoraMs || Date.now();
      return intervaloMs(reg.turno1Inicio, reg.turno1Fim, agoraMs) +
        intervaloMs(reg.turno2Inicio, reg.turno2Fim, agoraMs);
    },
    calcular: function (reg, base, capacidadeKwh, agoraMs) {
      reg = reg || {};
      agoraMs = agoraMs || Date.now();
      var cap = capacidadeKwh > 0 ? capacidadeKwh : 44.9;

      var msTrabalhado =
        intervaloMs(reg.turno1Inicio, reg.turno1Fim, agoraMs) +
        intervaloMs(reg.turno2Inicio, reg.turno2Fim, agoraMs);
      var horasTurnos = msTrabalhado / 3600000;
      // Tempo online (app da Uber) é outro número: vem pré-preenchido
      // com a duração dos turnos, mas ele pode corrigir. É ele que vai
      // como horasTrabalhada e que é a base do R$/hora; a duração dos
      // turnos continua existindo separada (msTrabalhado/horasTurnos).
      var horasOnline = window.TempoOnline.parse(reg.tempoOnlineTexto);
      if (horasOnline === null &&
          typeof reg.tempoOnlineHoras === "number" &&
          reg.tempoOnlineHoras > 0 && reg.tempoOnlineHoras <= 24) {
        horasOnline = reg.tempoOnlineHoras;
      }
      var horas = horasOnline !== null ? horasOnline : horasTurnos;

      var brutoUber = numero(reg.ganhosUber);
      var bruto99 = numero(reg.ganhos99);
      // Bônus de missão soma no bruto do dia (padrão 0, nunca negativo).
      var bonusMissao = Math.max(0, numero(reg.bonusMissao));
      var brutoTotal = brutoUber + bruto99 + bonusMissao;
      var climasValidos = ["Sol", "Nublado", "Chuva", "Temporal"];
      var climaTarde = climasValidos.indexOf(reg.climaTarde) >= 0
        ? reg.climaTarde : null;
      var climaNoite = climasValidos.indexOf(reg.climaNoite) >= 0
        ? reg.climaNoite : null;

      var odoInicial = base && numero(base.odoFinal) > 0 ? numero(base.odoFinal) : null;
      var batInicial = base && typeof base.bateriaFinal === "number" ? base.bateriaFinal : null;
      var odoFinal = numero(reg.odoFinal) > 0 ? numero(reg.odoFinal) : null;
      var batFinal = typeof reg.bateriaFinal === "number" ? reg.bateriaFinal : null;
      var preco = numero(reg.precoEnergia) > 0 ? numero(reg.precoEnergia) : null;

      var km = odoInicial !== null && odoFinal !== null && odoFinal >= odoInicial
        ? odoFinal - odoInicial : null;

      // Energia consumida pela variação da bateria. Se carregou no meio do
      // dia (ele marcou "Carregou hoje? Sim" ou a bateria final ficou
      // maior que a inicial), a variação subestima o consumo — nesse
      // caso não inventamos desempenho: fica null e a tela explica.
      var carregouHoje = reg.carregouHoje === true;
      var qtdRecargas = carregouHoje
        ? (numero(reg.qtdRecargas) === 2 ? 2 : 1) : 0;
      var recargas = [];
      if (qtdRecargas >= 1) {
        recargas.push({ precoKwh: numero(reg.precoKwh1) || null,
          qtdKwh: numero(reg.qtdKwh1) || null });
      }
      if (qtdRecargas >= 2) {
        recargas.push({ precoKwh: numero(reg.precoKwh2) || null,
          qtdKwh: numero(reg.qtdKwh2) || null });
      }
      var qtdKwhTotal = recargas.reduce(function (soma, r) {
        return soma + (r.qtdKwh || 0);
      }, 0);
      var qtdKwh = qtdKwhTotal > 0 ? qtdKwhTotal : null;
      var kwh = null;
      if (!carregouHoje && batInicial !== null && batFinal !== null &&
          batFinal <= batInicial) {
        kwh = ((batInicial - batFinal) / 100) * cap;
      }

      // Com recarga no dia: kWh gastos rodando = variação da bateria +
      // kWh recarregados (dá pra medir, não é invenção).
      var kwhGastos = null;
      if (batInicial !== null && batFinal !== null) {
        kwhGastos = ((batInicial - batFinal) / 100) * cap + (qtdKwh || 0);
        if (kwhGastos <= 0) kwhGastos = null;
      }
      if (kwh === null && carregouHoje) kwh = kwhGastos;
      var desempenho = km !== null && kwh !== null && kwh > 0 ? km / kwh : null;
      var custoAbastecido = recargas.reduce(function (soma, r) {
        return soma + (r.precoKwh && r.qtdKwh ? r.precoKwh * r.qtdKwh : 0);
      }, 0);
      var custoTotalEnergia = kwh !== null && preco !== null ? kwh * preco : null;
      var custoPorKm = custoTotalEnergia !== null && km !== null && km > 0
        ? custoTotalEnergia / km : null;

      var resultado = {
        naoTrabalhou: reg.naoTrabalhou === true,
        horas: reg.naoTrabalhou === true ? 0 : horas,
        horasOnline: horasOnline,
        msOnline: horasOnline !== null ? horasOnline * 3600000 : null,
        horasTurnos: horasTurnos,
        msTrabalhado: msTrabalhado,
        brutoUber: brutoUber,
        bruto99: bruto99,
        bonusMissao: bonusMissao,
        brutoTotal: brutoTotal,
        climaTarde: climaTarde,
        climaNoite: climaNoite,
        corridas: numero(reg.corridas),
        odoInicial: odoInicial,
        batInicial: batInicial,
        odoFinal: odoFinal,
        batFinal: batFinal,
        km: km,
        kwh: kwh,
        desempenhoKmKwh: desempenho,
        custoTotalEnergia: custoTotalEnergia,
        custoPorKm: custoPorKm,
        rHora: horasOnline !== null && horasOnline > 0 && brutoTotal > 0
          ? brutoTotal / horasOnline : null,
        rKm: km !== null && km > 0 && brutoTotal > 0 ? brutoTotal / km : null,
        precoEnergia: preco,
        carregouHoje: carregouHoje,
        qtdRecargas: qtdRecargas,
        recargas: recargas,
        qtdKwh: qtdKwh,
        batGastaPct: batInicial !== null && batFinal !== null
          ? batInicial - batFinal + (qtdKwh ? (qtdKwh / cap) * 100 : 0) : null,
        kwhGastos: kwhGastos,
        custoAbastecido: carregouHoje ? custoAbastecido : null,
        custoRodado: null, // preenchido abaixo (precisa do custo total)
        lucroParcial: null,
        rCorrida: numero(reg.corridas) > 0 && brutoTotal > 0
          ? brutoTotal / numero(reg.corridas) : null,
        carregouNoDia: carregouHoje ||
          (batInicial !== null && batFinal !== null && batFinal > batInicial)
      };
      resultado.custoRodado = resultado.custoTotalEnergia;
      resultado.lucroParcial = resultado.custoTotalEnergia !== null
        ? brutoTotal - resultado.custoTotalEnergia : null;
      return resultado;
    }
  };

  // Etapas do registro do dia, igual ao AppSheet: cada campo só aparece
  // quando a ação dele foi executada. Em especial, os campos do
  // Fechamento do dia NÃO ficam abertos durante o turno — eles só
  // aparecem depois de encerrar o turno vigente E clicar "Fechar o dia"
  // (reg.fechamentoAberto). Encerrado o Turno 1, as opções são iniciar
  // o Turno 2 OU fechar o dia; iniciando o Turno 2, o fechamento some
  // de novo até encerrar o Turno 2 e clicar "Fechar o dia".
  function etapaDoDia(reg) {
    if (!reg) return "sem-registro";
    // Dia sem trabalho: sem turnos, direto no fechamento simplificado.
    if (reg.naoTrabalhou) return "fechamento";
    if (!reg.turno1Inicio) return "sem-registro";
    var podeFechar = (!!reg.turno1Fim && !reg.turno2Inicio) ||
      (!!reg.turno2Inicio && !!reg.turno2Fim);
    if (reg.fechamentoAberto && podeFechar) return "fechamento";
    if (reg.turno2Inicio && !reg.turno2Fim) return "turno2-aberto";
    if (podeFechar) return "opcoes";
    return "turno1-aberto";
  }

  window.EtapasDia = {
    etapa: etapaDoDia,
    visibilidade: function (reg) {
      var etapa = etapaDoDia(reg);
      reg = reg || {};
      var fechamento = etapa === "fechamento";
      return {
        etapa: etapa,
        // Turno 2: opção (desabilitada com o Turno 1 aberto) some quando
        // ele já iniciou ou quando ele escolheu fechar o dia — é OU.
        turno2Opcao: !reg.naoTrabalhou && !reg.turno2Inicio && !fechamento,
        turno2InicioHabilitado: etapa === "opcoes" && !reg.turno2Inicio,
        turno2Campos: !reg.naoTrabalhou && !!reg.turno2Inicio,
        botaoT1Fim: !reg.naoTrabalhou && !reg.turno1Fim,
        botaoT2Fim: !!reg.turno2Inicio && !reg.turno2Fim,
        // Fechamento: botão-opção só com o turno vigente encerrado;
        // campos/calculado/confirmação só depois de clicar nele.
        fechamentoOpcao: etapa === "opcoes",
        fechamentoCampos: fechamento,
        calculado: fechamento,
        confirmarFechamento: fechamento,
        voltarDoFechamento: fechamento && !reg.naoTrabalhou,
        naoTrabalhou: reg.naoTrabalhou === true
      };
    }
  };
})();
