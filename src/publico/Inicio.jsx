import {
  ArrowLeft, ArrowRight, Check, CreditCard, ExternalLink, History, Lock, QrCode, Search, ShieldCheck, X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, brl, dataHora } from "../api";
import { Botao, Campo, Esqueleto, Modal, PlacaInput, PlacaMini, Status, useToast } from "../components/ui";
import { emailValido, mascaraTelefone, telefoneValido } from "../mascaras";
import { iconeServico } from "../servicos";
import EscolhaServico, { primeiroServico } from "../components/EscolhaServico";
import { tokenPorRef } from "./armazenamento";
import LayoutPublico from "./LayoutPublico";
import {
  ChamadaFinal, SecaoCasos, SecaoComoFunciona, SecaoConfianca, SecaoDuvidas, SecaoServicos, tiposDeServico,
} from "./Apresentacao";

import ComunicadoVenda, { novoComunicado, validarComunicado } from "../components/ComunicadoVenda";

const PLACA_OK = /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/;

export default function InicioPublico() {
  const toast = useToast();
  const [dados, setDados] = useState(novoComunicado);
  const formularioRef = useRef(null);
  const [placa, setPlaca] = useState("");
  const [placaConfirmada, setPlacaConfirmada] = useState("");
  const [servicos, setServicos] = useState(null);
  const [historico, setHistorico] = useState(null);
  const [servico, setServico] = useState("");
  // Serviço escolhido nas seções da página antes de digitar a placa ("CONSULTAS" abre a lista).
  const [preferido, setPreferido] = useState("");
  const [form, setForm] = useState({ nome: "", email: "", telefone: "", aceite: false });
  const [tocado, setTocado] = useState({});
  const [enviando, setEnviando] = useState(false);
  const [modalLinks, setModalLinks] = useState(false);
  const secao = useRef(null);

  useEffect(() => { api("/publico/servicos/").then((s) => { setServicos(s); setServico(primeiroServico(s)); }).catch(() => setServicos([])); }, []);

  const irParaPlaca = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(() => document.getElementById("placa-site")?.focus({ preventScroll: true }), 350);
  };
  const escolherAntes = (codigo) => { setPreferido(codigo); irParaPlaca(); };
  const tipoPreferido = servicos && preferido
    ? tiposDeServico(servicos).find((t) => t.escolher === preferido) : null;

  const consultar = async (e) => {
    e?.preventDefault();
    if (!PLACA_OK.test(placa)) return;
    setPlacaConfirmada(placa);
    if (preferido) setServico(preferido === "CONSULTAS" ? "" : preferido);
    setHistorico(null);
    setTimeout(() => secao.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    try { setHistorico((await api(`/publico/placa/${placa}/`)).consultas); }
    catch (err) { toast(err.message, "erro"); setHistorico([]); }
  };

  const escolhido = servicos?.find((s) => s.codigo === servico);
  const comunicado = escolhido?.formulario === "COMUNICADO_VENDA";
  const valorPagamento = escolhido?.valor_pagamento_centavos || escolhido?.preco_centavos || 0;
  const erros = useMemo(() => {
    const e = {};
    if (form.nome.trim().split(/\s+/).length < 2) e.nome = "Informe nome e sobrenome.";
    if (!emailValido(form.email)) e.email = "E-mail inválido. É para lá que enviamos o resultado.";
    if (!telefoneValido(form.telefone)) e.telefone = "WhatsApp inválido. Ex.: (84) 99999-1234";
    if (!form.aceite) e.aceite = "Aceite os termos para continuar.";
    return e;
  }, [form]);
  const erroDe = (c) => (tocado[c] ? erros[c] : undefined);

  const pagar = async (e) => {
    e.preventDefault();
    setTocado({ nome: true, email: true, telefone: true, aceite: true });
    if (Object.keys(erros).length || !escolhido) return;
    if (comunicado && !validarComunicado(formularioRef)) return;
    setEnviando(true);
    try {
      const r = await api("/publico/pagar/", { metodo: "POST", corpo: { servico, placa: placaConfirmada, ...form, ...(comunicado ? { dados } : {}) } });
      if (r.url) window.location.href = r.url;
      else window.location.href = `/c/retorno?cobranca=${encodeURIComponent(r.cobranca)}&t=${encodeURIComponent(r.token)}`;
    } catch (err) {
      const campo = err.dados && Object.entries(err.dados).find(([k]) => k !== "detail");
      toast(err.dados?.detail || (campo ? err.message : err.message), "erro");
      setEnviando(false);
    }
  };

  return (
    <LayoutPublico menu={!placaConfirmada}>
      <section className="hero">
        <div className="hero-texto">
          <span className="hero-selo"><ShieldCheck size={14} />Sem cadastro · pagamento conforme o serviço</span>
          <h1>Documentos e consultas do seu veículo, <span>direto pela placa.</span></h1>
          <p>Emita o CRLV-e, recupere o código de segurança do CRV, comunique a venda ao DETRAN ou consulte débitos, leilão e roubo antes de comprar um usado.</p>
          <ul className="hero-lista">
            <li><Check size={16} />Preço na tela antes de pagar</li>
            <li><Check size={16} />Resultado na hora para consultas e código</li>
            <li><Check size={16} />Resultado também no seu e-mail</li>
          </ul>
        </div>
        <form className="hero-busca" onSubmit={consultar}>
          <div>
            <strong className="hero-busca-titulo">Qual é a placa do veículo?</strong>
            <p className="hero-busca-texto">Com a placa mostramos os serviços disponíveis e os preços. Nada é cobrado agora.</p>
          </div>
          {tipoPreferido && (
            <div className="hero-escolhido">
              <tipoPreferido.icone size={16} />
              <span>Serviço: <strong>{tipoPreferido.titulo}</strong></span>
              <button type="button" aria-label="Limpar serviço escolhido" onClick={() => setPreferido("")}><X size={15} /></button>
            </div>
          )}
          <PlacaInput id="placa-site" valor={placa} onChange={setPlaca} autoFocus />
          <Botao variante="primario" className="btn-grande" icone={Search} disabled={!PLACA_OK.test(placa)}>
            {tipoPreferido ? "Continuar" : "Ver serviços para esta placa"}
          </Botao>
          <small>{placa.length === 7 && !PLACA_OK.test(placa) ? <span style={{ color: "var(--vermelho)" }}>Placa inválida</span> : "Placa antiga (ABC1234) ou Mercosul (ABC1D23)"}</small>
        </form>
      </section>

      {!placaConfirmada && (
        <>
          <SecaoServicos servicos={servicos} onEscolher={escolherAntes} />
          <SecaoCasos servicos={servicos} onEscolher={escolherAntes} />
          <SecaoComoFunciona />
          <SecaoConfianca />
          <SecaoDuvidas />
          <ChamadaFinal onComecar={irParaPlaca} />
        </>
      )}

      {placaConfirmada && (
        <div className="site-fluxo" ref={secao}>
          <div className="site-fluxo-topo">
            <button className="voltar" onClick={() => { setPlacaConfirmada(""); setPreferido(""); window.scrollTo({ top: 0, behavior: "smooth" }); }}><ArrowLeft size={16} />Outra placa</button>
            <h2>Placa <PlacaMini placa={placaConfirmada} /></h2>
          </div>

          <div className="grade-2">
            <section className="cartao">
              <div className="passo"><span className="passo-num">1</span>Escolha o serviço</div>
              <p className="suave" style={{ margin: "-6px 0 14px" }}>O que você precisa para este veículo? O preço aparece no card e você só paga no final.</p>
              {!servicos ? <Esqueleto linhas={2} /> : servicos.length === 0 ? (
                <p className="suave">Nenhum serviço disponível no momento.</p>
              ) : (
                <EscolhaServico servicos={servicos} servico={servico} onEscolher={setServico} consultasAbertas={preferido === "CONSULTAS"} />
              )}

              <form onSubmit={pagar} noValidate>
                <div className="passo"><span className="passo-num">2</span>Seus dados</div>
                <div className="form-grade">
                  <div className="inteiro">
                    <Campo rotulo="Nome completo" erro={erroDe("nome")}>
                      <input autoComplete="name" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} onBlur={() => setTocado({ ...tocado, nome: true })} />
                    </Campo>
                  </div>
                  <Campo rotulo="E-mail" erro={erroDe("email")} dica="O resultado e o link de acesso vão para cá.">
                    <input type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} onBlur={() => setTocado({ ...tocado, email: true })} placeholder="voce@email.com" />
                  </Campo>
                  <Campo rotulo="WhatsApp" erro={erroDe("telefone")}>
                    <input inputMode="tel" autoComplete="tel" value={form.telefone} onChange={(e) => setForm({ ...form, telefone: mascaraTelefone(e.target.value) })} onBlur={() => setTocado({ ...tocado, telefone: true })} placeholder="(84) 99999-1234" />
                  </Campo>
                </div>
                {comunicado && <ComunicadoVenda placa={placaConfirmada} ref={formularioRef} dados={dados} onChange={setDados} />}
                <label className="aceite">
                  <input type="checkbox" checked={form.aceite} onChange={(e) => { setForm({ ...form, aceite: e.target.checked }); setTocado({ ...tocado, aceite: true }); }} />
                  <span>Li e aceito os termos de uso e a política de privacidade.</span>
                </label>
                {erroDe("aceite") && <p className="campo-erro" style={{ marginTop: -8 }}>{erroDe("aceite")}</p>}

                {escolhido && (
                  <div className="caixa-pagar">
                    <div className="resumo-linhas">
                      <div><span>{escolhido.nome}</span><strong><PlacaMini placa={placaConfirmada} /></strong></div>
                      <div className="total"><span>Total</span><strong>{brl(valorPagamento)}</strong></div>
                    </div>
                    <div className="formas"><span><QrCode size={14} />Pix{comunicado ? " ou cartão" : " direto à BuscarAPI"}</span>{comunicado && <span><CreditCard size={14} />Até 12x</span>}<span><Lock size={14} />Pagamento seguro</span></div>
                  </div>
                )}
                <Botao variante="primario" className="btn-grande" icone={Lock} carregando={enviando} disabled={!escolhido}>
                  {escolhido ? `Pagar ${brl(valorPagamento)} e solicitar` : "Escolha um serviço"}
                </Botao>
              </form>
            </section>

            <section className="cartao">
              <div className="cartao-topo"><h2><History size={18} style={{ verticalAlign: "-3px", marginRight: 6 }} />Consultas desta placa</h2></div>
              {!historico ? <Esqueleto /> : historico.length === 0 ? (
                <p className="suave">Nenhuma consulta feita para esta placa ainda.</p>
              ) : (
                <>
                  <div className="itens">
                    {historico.map((h) => {
                      const I = iconeServico(h.servico_codigo);
                      const token = tokenPorRef(h.ref);
                      const status = h.reembolso_pendente ? "FALHA" : h.status;
                      return (
                        <div className="item" key={h.ref}>
                          <div className="item-icone roxo"><I size={18} /></div>
                          <div className="item-corpo"><strong>{h.servico}</strong><span>{dataHora(h.criado_em)} · ref. {h.ref}</span></div>
                          <div className="item-fim">
                            <Status valor={status} texto={h.status_display} />
                            {token && <Link to={`/c/${token}`} className="link-pequeno">Abrir <ExternalLink size={12} /></Link>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="aviso info" style={{ marginTop: 16, marginBottom: 0 }}>
                    <Lock size={18} />
                    <span>Por segurança, o resultado só abre com o link enviado ao e-mail de quem comprou.{" "}
                      <button className="link-botao" onClick={() => setModalLinks(true)}>Reenviar meu link</button></span>
                  </div>
                </>
              )}
            </section>
          </div>
        </div>
      )}

      <ReenviarLinks aberto={modalLinks} placa={placaConfirmada} onFechar={() => setModalLinks(false)} />
    </LayoutPublico>
  );
}

function ReenviarLinks({ aberto, placa, onFechar }) {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [enviando, setEnviando] = useState(false);
  const enviar = async () => {
    if (!emailValido(email)) { toast("Digite um e-mail válido.", "erro"); return; }
    setEnviando(true);
    try {
      const r = await api(`/publico/placa/${placa}/links/`, { metodo: "POST", corpo: { email } });
      toast(r.detail, "info"); onFechar(); setEmail("");
    } catch (e) { toast(e.status === 429 ? "Muitas tentativas. Aguarde um minuto." : e.message, "erro"); }
    setEnviando(false);
  };
  return (
    <Modal aberto={aberto} titulo="Reenviar link de acesso" onFechar={onFechar}
      rodape={<><Botao onClick={onFechar}>Cancelar</Botao><Botao variante="primario" icone={ArrowRight} carregando={enviando} onClick={enviar}>Enviar</Botao></>}>
      <p className="suave" style={{ marginBottom: 16 }}>Informe o e-mail usado na compra. Se houver consultas da placa {placa} com ele, enviaremos os links.</p>
      <Campo rotulo="E-mail da compra"><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" onKeyDown={(e) => e.key === "Enter" && enviar()} /></Campo>
    </Modal>
  );
}
