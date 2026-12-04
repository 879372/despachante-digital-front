import { ArrowRight, FileText, Gift, Lock } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, brl, dataHora } from "../api";
import { useAuth } from "../auth";
import { Botao, Esqueleto, PlacaInput, PlacaMini, Status, Vazio } from "../components/ui";
import { useConfig } from "../config";
import { iconeServico } from "../servicos";

import EscolhaServico, { primeiroServico } from "../components/EscolhaServico";
import ComunicadoVenda, { novoComunicado, validarComunicado } from "../components/ComunicadoVenda";
import { ConfirmarSolicitacao, ResumoPagamento, usePagamento } from "../components/Solicitacao";

const PLACA_OK = /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/;

export default function Inicio() {
  const { usuario } = useAuth();
  const navegar = useNavigate();
  const [dados, setDados] = useState(novoComunicado);
  const formularioRef = useRef(null);
  const [servicos, setServicos] = useState(null);
  const [servico, setServico] = useState("");
  const [placa, setPlaca] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const [recentes, setRecentes] = useState(null);

  useEffect(() => {
    api("/servicos/").then((s) => { setServicos(s); setServico(primeiroServico(s)); });
    api("/pedidos/").then((r) => setRecentes(r.results.slice(0, 6)));
  }, []);

  const escolhido = servicos?.find((s) => s.codigo === servico);
  const pg = usePagamento(escolhido);
  const { comunicado, semSaldo, pagarOnline, falta } = pg;
  const continuar = () => { if (!comunicado || validarComunicado(formularioRef)) setConfirmar(true); };
  const placaValida = PLACA_OK.test(placa);
  const nome = (usuario.first_name || usuario.username).split(" ")[0];
  const cfg = useConfig();

  return (
    <>
      <div className="pagina-topo">
        <div>
          <h1>Olá, {nome} 👋</h1>
          <p>O que você precisa emitir hoje?</p>
        </div>
      </div>

      <Link to="/indique" className="banner-indique">
        <div className="item-icone"><Gift size={18} /></div>
        <div><strong>Indique e ganhe {brl(cfg.bonus_indicacao_centavos)}</strong><br /><span>Seu código: <b className="mono">{usuario.codigo_indicacao}</b>. Indique um colega: quem tiver o acesso criado com ele também ganha.</span></div>
        <ArrowRight size={18} />
      </Link>

      <div className="grade-2">
        <section className="cartao">
          <div className="passo"><span className="passo-num">1</span>Escolha o serviço</div>
          {!servicos ? <Esqueleto linhas={2} /> : (
            <EscolhaServico servicos={servicos} servico={servico} onEscolher={setServico} onAbrirConsultas={() => navegar("/consultas")} />
          )}

          <div className="passo"><span className="passo-num">2</span>Digite a placa do veículo</div>
          <PlacaInput valor={placa} onChange={setPlaca} onKeyDown={(e) => e.key === "Enter" && placaValida && escolhido && (!semSaldo || pagarOnline) && continuar()} />
          <p className="suave" style={{ textAlign: "center", margin: "10px 0 22px" }}>
            {placa.length === 7 && !placaValida ? <span style={{ color: "var(--vermelho)" }}>Placa inválida</span> : "Padrão antigo (ABC1234) ou Mercosul (ABC1D23)"}
          </p>

          {comunicado && <ComunicadoVenda placa={placa} onPlaca={setPlaca} ref={formularioRef} dados={dados} onChange={setDados} />}

          <ResumoPagamento pg={pg} />
          <Botao variante="primario" className="btn-grande" icone={pagarOnline ? Lock : ArrowRight}
            disabled={!placaValida || !escolhido || (semSaldo && !pagarOnline)} onClick={continuar}>
            {pagarOnline ? `Pagar ${brl(falta)} e solicitar` : "Continuar"}
          </Botao>
          {pagarOnline && <p className="suave" style={{ textAlign: "center", marginTop: 10 }}>ou <Link to="/carteira">adicione saldo</Link> para pagar várias consultas</p>}
        </section>

        <section className="cartao">
          <div className="cartao-topo"><h2>Pedidos recentes</h2><Link to="/pedidos">Ver todos <ArrowRight size={15} /></Link></div>
          {!recentes ? <Esqueleto /> : recentes.length === 0 ? (
            <Vazio icone={FileText} titulo="Nenhum pedido ainda" texto="Seus pedidos aparecem aqui assim que você fizer o primeiro." />
          ) : (
            <div className="itens">
              {recentes.map((p) => {
                const Icone = iconeServico(p.servico_codigo);
                return (
                  <Link to={`/pedidos/${p.id}`} className="item" key={p.id}>
                    <div className="item-icone roxo"><Icone size={18} /></div>
                    <div className="item-corpo"><strong><PlacaMini placa={p.placa} /></strong><span>{p.servico} · {dataHora(p.criado_em)}</span></div>
                    <Status valor={p.status} texto={p.status_display} />
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <ConfirmarSolicitacao aberto={confirmar} onFechar={() => setConfirmar(false)} escolhido={escolhido} placa={placa} dados={dados} pg={pg} />
    </>
  );
}
