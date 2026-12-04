import { ArrowLeft, ArrowRight, Eye, FileSearch, Lock } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, brl } from "../api";
import ListaConsultas, { categoria, ModalExemplo } from "../components/ListaConsultas";
import { ConfirmarSolicitacao, ResumoPagamento, usePagamento } from "../components/Solicitacao";
import { Botao, Esqueleto, PlacaInput, Vazio } from "../components/ui";

const PLACA_OK = /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/;

export default function Consultas() {
  const [consultas, setConsultas] = useState(null);
  const [servico, setServico] = useState("");
  const [placa, setPlaca] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const [exemplo, setExemplo] = useState(false);
  const painel = useRef(null);

  useEffect(() => {
    api("/servicos/").then((s) => setConsultas(s.filter((x) => x.grupo === "CONSULTAS")));
  }, []);

  const escolhido = consultas?.find((s) => s.codigo === servico);
  const pg = usePagamento(escolhido);
  const placaValida = PLACA_OK.test(placa);
  const pode = placaValida && escolhido && (!pg.semSaldo || pg.pagarOnline);

  const escolher = (codigo) => {
    setServico(codigo);
    // No celular o painel fica abaixo da lista: leva até ele.
    if (window.matchMedia("(max-width: 1100px)").matches) {
      setTimeout(() => painel.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    }
  };

  const Icone = escolhido ? categoria(escolhido).icone : FileSearch;

  return (
    <>
      <div className="pagina-topo">
        <div>
          <Link to="/" className="suave" style={{ display: "inline-flex", alignItems: "center", gap: 4, marginBottom: 6 }}><ArrowLeft size={15} />Início</Link>
          <h1>Consultas veiculares</h1>
          <p>Escolha a consulta, veja o que ela traz e consulte pela placa.</p>
        </div>
      </div>

      {!consultas ? <section className="cartao"><Esqueleto linhas={3} /></section> : consultas.length === 0 ? (
        <section className="cartao"><Vazio icone={FileSearch} titulo="Nenhuma consulta disponível" texto="Em breve novas consultas por aqui." /></section>
      ) : (
        <div className="consultas-layout">
          <section className="cartao" style={{ marginTop: 0 }}>
            <ListaConsultas consultas={consultas} selecionada={servico} onEscolher={escolher} />
          </section>

          <section className="cartao consultas-painel" ref={painel}>
            {!escolhido ? (
              <Vazio icone={FileSearch} titulo="Escolha uma consulta" texto="Toque num card ao lado para ver o preço e consultar." />
            ) : (
              <>
                <div className="consulta-escolhida">
                  <div className="servico-icone" style={{ background: "var(--primaria)", color: "var(--on-primaria)" }}><Icone size={20} /></div>
                  <div>
                    <strong>{escolhido.nome}</strong>
                    <span>{brl(escolhido.preco_centavos)} · {escolhido.assincrono ? "1 a 3 dias úteis" : "resultado na hora"}</span>
                  </div>
                </div>
                <button type="button" className="link-botao" style={{ display: "inline-flex", gap: 4, alignItems: "center", marginBottom: 16, color: "var(--primaria)", textDecoration: "none" }}
                  onClick={() => setExemplo(true)}><Eye size={14} />Ver exemplo do resultado</button>

                <div className="passo"><span className="passo-num">1</span>Placa do veículo</div>
                <PlacaInput valor={placa} onChange={setPlaca} onKeyDown={(e) => e.key === "Enter" && pode && setConfirmar(true)} />
                <p className="suave" style={{ textAlign: "center", margin: "10px 0 18px" }}>
                  {placa.length === 7 && !placaValida ? <span style={{ color: "var(--vermelho)" }}>Placa inválida</span> : "Padrão antigo (ABC1234) ou Mercosul (ABC1D23)"}
                </p>

                <ResumoPagamento pg={pg} />
                <Botao variante="primario" className="btn-grande" icone={pg.pagarOnline ? Lock : ArrowRight} disabled={!pode} onClick={() => setConfirmar(true)}>
                  {pg.pagarOnline ? `Pagar ${brl(pg.falta)} e consultar` : `Consultar por ${brl(escolhido.preco_centavos)}`}
                </Botao>
              </>
            )}
          </section>
        </div>
      )}

      {exemplo && <ModalExemplo servico={escolhido} onFechar={() => setExemplo(false)} />}
      <ConfirmarSolicitacao aberto={confirmar} onFechar={() => setConfirmar(false)} escolhido={escolhido} placa={placa} pg={pg} />
    </>
  );
}
