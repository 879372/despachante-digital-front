import {
  AlertTriangle, BarChart3, Check, CircleDollarSign, Clock, Copy, CreditCard, Database, FileText, KeyRound, Package, QrCode, RotateCcw, Search, ShieldOff,
  RefreshCw, TrendingUp, UserPlus, Users, Wallet,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api, brl, dataHora } from "../api";
import { useAuth } from "../auth";
import { Botao, Campo, Esqueleto, Modal, Status, useToast, Vazio } from "../components/ui";
import { iconeServico } from "../servicos";
import { Paginacao, TabelaPedidos } from "./Pedidos";

const paraCentavos = (txt) => Math.round(parseFloat(String(txt).replace(/\./g, "").replace(",", ".")) * 100);
const paraTexto = (c) => (c / 100).toFixed(2).replace(".", ",");

export default function Admin() {
  const [aba, setAba] = useState("resumo");

  const ABAS = [
    ["resumo", "Resumo", BarChart3],
    ["pagamentos", "Pagamentos", CreditCard],
    ["clientes", "Clientes", Users],
    ["pedidos", "Pedidos", FileText],
    ["servicos", "Serviços e preços", Package],
  ];
  return (
    <>
      <div className="pagina-topo"><div><h1>Gestão</h1><p>Acompanhe o negócio, os pagamentos e gerencie clientes.</p></div></div>
      <div className="abas">
        {ABAS.map(([id, nome, I, n]) => (
          <button key={id} className={`aba ${aba === id ? "ativa" : ""}`} onClick={() => setAba(id)}>
            <I size={16} />{nome}{n > 0 && <span className="contador">{n}</span>}
          </button>
        ))}
      </div>
      {aba === "resumo" && <Resumo irPara={setAba} />}
      {aba === "pagamentos" && <Pagamentos />}
      {aba === "clientes" && <Clientes />}
      {aba === "pedidos" && <PedidosAdmin />}
      {aba === "servicos" && <Servicos />}
    </>
  );
}

function Indicador({ titulo, valor, detalhe, icone: I, cor = "roxo", destaque, onClick }) {
  return (
    <div className={`indicador ${destaque ? "destaque" : ""}`} onClick={onClick} style={onClick ? { cursor: "pointer" } : undefined}>
      <div className="indicador-topo">{titulo}<div className={`item-icone ${cor}`}><I size={17} /></div></div>
      <strong>{valor}</strong>
      {detalhe && <small>{detalhe}</small>}
    </div>
  );
}

function Resumo({ irPara }) {
  const [r, setR] = useState(null);
  useEffect(() => { api("/admin/resumo/").then(setR); }, []);
  if (!r) return <div className="indicadores">{[1, 2, 3, 4].map((i) => <div key={i} className="indicador"><Esqueleto linhas={2} /></div>)}</div>;
  const fonte = r.saldo_fonte || {};
  const margem = (r.pedidos.receita || 0) - (r.pedidos.custo || 0);
  return (
    <>
    <MeioRecarga />
    <div className="indicadores">
      <Indicador destaque icone={Database} titulo="Créditos de consulta"
        valor={fonte.erro ? "Indisponível" : fonte.modo === "POS_PAGO" ? "Pós-pago" : brl(fonte.saldo_centavos)}
        detalhe={fonte.erro ? "Verifique a chave de integração" : fonte.modo === "POS_PAGO" ? "Cobrança em fatura mensal" : "Saldo pré-pago das consultas"} />
      <Indicador icone={CreditCard} cor="verde" titulo="Recebido hoje" valor={brl(r.pagamentos?.hoje)}
        detalhe={`${brl(r.pagamentos?.recebido)} no total · ${r.pagamentos?.total || 0} pagamentos`} onClick={() => irPara("pagamentos")} />
      <Indicador icone={RotateCcw} cor={r.reembolsos_pendentes ? "vermelho" : "verde"} titulo="Reembolsos pendentes" valor={r.reembolsos_pendentes}
        detalhe="Consultas do site pagas que falharam" onClick={() => irPara("pedidos")} />
      <Indicador icone={Clock} titulo="Pedidos em andamento" valor={r.pedidos.abertos} detalhe="Aguardando o órgão" onClick={() => irPara("pedidos")} />
      <Indicador icone={Check} cor="verde" titulo="Pedidos concluídos" valor={r.pedidos.concluidos} />
      <Indicador icone={CircleDollarSign} cor="verde" titulo="Receita" valor={brl(r.pedidos.receita)} detalhe="Pedidos concluídos" />
      <Indicador icone={TrendingUp} cor="verde" titulo="Margem estimada" valor={brl(margem)} detalhe="Receita menos custo das consultas" />
      <Indicador icone={Wallet} titulo="Saldo dos clientes" valor={brl(r.saldo_clientes_centavos)} detalhe="Recebido e ainda não usado" />
    </div>
    </>
  );
}

const MEIOS = {
  FONTE: [QrCode, "Pix direto nos créditos", "O cliente paga um Pix que cai na sua carteira de consultas. Só Pix."],
  CHECKOUT: [CreditCard, "Checkout InfinitePay", "O dinheiro cai na sua conta. Pix ou cartão em até 12x."],
};

function MeioRecarga() {
  const toast = useToast();
  const [cfg, setCfg] = useState(null);
  const [salvando, setSalvando] = useState("");
  useEffect(() => { api("/admin/config/").then(setCfg).catch(() => setCfg(null)); }, []);
  if (!cfg) return null;
  const trocar = async (meio) => {
    if (meio === cfg.recarga_meio) return;
    setSalvando(meio);
    try {
      setCfg(await api("/admin/config/", { metodo: "PATCH", corpo: { recarga_meio: meio } }));
      toast("Meio de recarga alterado. Vale para os próximos pagamentos.");
    } catch (e) { toast(e.message, "erro"); }
    setSalvando("");
  };
  return (
    <section className="cartao" style={{ marginBottom: 16 }}>
      <div className="cartao-topo"><h2>Recarga de saldo dos clientes</h2></div>
      <p className="suave" style={{ margin: 0 }}>Vale para adicionar saldo e é o padrão dos serviços. Em Serviços você pode escolher o Pix de cada um (InfinitePay ou Buscars). No comunicado de venda, o que faltar de saldo é sempre pago pelo checkout.</p>
      <div className="meio-recarga">
        {cfg.meios.map((m) => {
          const [I, nome, texto] = MEIOS[m.valor] || [Wallet, m.nome, ""];
          return (
            <button key={m.valor} type="button" className={cfg.recarga_meio === m.valor ? "ativo" : ""}
              disabled={!!salvando || (!m.disponivel && cfg.recarga_meio !== m.valor)} onClick={() => trocar(m.valor)}>
              <strong><I size={16} />{nome}{cfg.recarga_meio === m.valor && <Check size={16} />}</strong>
              <span>{m.disponivel ? texto : "Não configurado no servidor."}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

const STATUS_PG = { PENDENTE: "AGUARDANDO", PAGA: "APROVADA", CANCELADA: "RECUSADA", ESTORNADA: "RECUSADA" };

function Pagamentos() {
  const [status, setStatus] = useState("PAGA");
  const [busca, setBusca] = useState("");
  const [lista, setLista] = useState(null);
  useEffect(() => {
    const t = setTimeout(() => api(`/admin/pagamentos/?status=${status}&busca=${encodeURIComponent(busca)}`).then(setLista), busca ? 250 : 0);
    return () => clearTimeout(t);
  }, [status, busca]);
  return (
    <section className="cartao">
      <div className="barra-filtros">
        <div className="busca"><Search size={17} /><input placeholder="Cliente ou placa" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
      </div>
      <div className="pilulas">
        {[["PAGA", "Pagos"], ["PENDENTE", "Aguardando pagamento"], ["", "Todos"]].map(([v, n]) => (
          <button key={v} className={`pilula ${status === v ? "ativa" : ""}`} onClick={() => setStatus(v)}>{n}</button>
        ))}
      </div>
      {!lista ? <Esqueleto linhas={5} /> : lista.length === 0 ? <Vazio icone={CreditCard} titulo="Nenhum pagamento" texto="Os pagamentos pelo checkout e pelo Pix direto aparecem aqui." /> : (
        <div className="tabela-rolagem">
          <table>
            <thead><tr><th>Data</th><th>Cliente</th><th>Referente a</th><th>Forma</th><th>Valor</th><th>Status</th></tr></thead>
            <tbody>
              {lista.map((p) => (
                <tr key={p.id}>
                  <td className="suave">{dataHora(p.pago_em || p.criado_em)}</td>
                  <td>{p.usuario}</td>
                  <td>{["PEDIDO", "PUBLICO"].includes(p.tipo) ? `${p.servico} · ${p.placa}` : "Saldo"}</td>
                  <td>{p.meio === "FONTE" ? <span className="selo azul"><QrCode size={13} />Pix créditos</span> : p.forma === "pix" ? <span className="selo cinza"><QrCode size={13} />Pix</span> : p.forma ? <span className="selo cinza"><CreditCard size={13} />Cartão</span> : "—"}</td>
                  <td><strong>{brl(p.valor_centavos)}</strong>{p.valor_pago_centavos && p.valor_pago_centavos !== p.valor_centavos && <div className="suave">pago {brl(p.valor_pago_centavos)}</div>}</td>
                  <td><Status valor={STATUS_PG[p.status]} texto={p.status_display} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

const NOVO = { email: "", nome: "", codigo_indicacao: "" };

/** Senha temporária gerada pelo sistema: aparece uma vez só, para o gestor repassar se o e-mail não chegar. */
function SenhaGerada({ acesso, onFechar }) {
  const toast = useToast();
  if (!acesso) return null;
  const texto = `Acesso: ${window.location.origin}/entrar\nE-mail: ${acesso.email}\nSenha temporária: ${acesso.senha}`;
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto); toast("Dados de acesso copiados."); } catch { toast("Não foi possível copiar.", "erro"); }
  };
  return (
    <Modal aberto titulo="Acesso pronto" onFechar={onFechar}
      rodape={<><Botao icone={Copy} onClick={copiar}>Copiar dados</Botao><Botao variante="primario" onClick={onFechar}>Concluir</Botao></>}>
      <div className="resumo-linhas">
        <div><span>E-mail</span><strong>{acesso.email}</strong></div>
        <div className="total"><span>Senha temporária</span><strong className="mono" style={{ letterSpacing: 1 }}>{acesso.senha}</strong></div>
      </div>
      <div className={`aviso ${acesso.enviado ? "ok" : "alerta"}`} style={{ marginTop: 16, marginBottom: 0 }}>
        <KeyRound size={18} />
        <span>{acesso.enviado
          ? "Enviamos esses dados por e-mail. No primeiro login a pessoa cria a própria senha e completa o cadastro."
          : "Não foi possível enviar o e-mail. Copie os dados e envie para a pessoa. No primeiro login ela cria a própria senha."}
        <br />Esta senha não aparece de novo.</span>
      </div>
    </Modal>
  );
}

function Clientes() {
  const toast = useToast();
  const [busca, setBusca] = useState("");
  const [dados, setDados] = useState(null);
  const [pagina, setPagina] = useState(1);
  const [novo, setNovo] = useState(null);
  const [ajuste, setAjuste] = useState(null);
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(() => api(`/admin/usuarios/?page=${pagina}&busca=${encodeURIComponent(busca)}`).then(setDados), [pagina, busca]);
  useEffect(() => { const t = setTimeout(carregar, busca ? 250 : 0); return () => clearTimeout(t); }, [carregar, busca]);

  const [acesso, setAcesso] = useState(null);
  const criar = async () => {
    setSalvando(true);
    try {
      const r = await api("/admin/usuarios/", { metodo: "POST", corpo: novo });
      setNovo(null); carregar();
      setAcesso({ email: r.email, senha: r.senha_temporaria, enviado: r.email_enviado });
    } catch (e) { toast(e.message, "erro"); }
    setSalvando(false);
  };
  const novaSenha = async (u) => {
    if (!window.confirm(`Gerar uma nova senha temporária para ${u.email || u.username}? A senha atual deixa de funcionar.`)) return;
    try {
      const r = await api(`/admin/usuarios/${u.id}/nova-senha/`, { metodo: "POST" });
      carregar();
      setAcesso({ email: u.email || u.username, senha: r.senha_temporaria, enviado: r.email_enviado });
    } catch (e) { toast(e.message, "erro"); }
  };

  const ajustar = async () => {
    setSalvando(true);
    const valor = paraCentavos(ajuste.valor) * (ajuste.tipo === "debito" ? -1 : 1);
    try {
      await api(`/admin/usuarios/${ajuste.usuario.id}/ajuste/`, { metodo: "POST", corpo: { valor_centavos: valor, descricao: ajuste.descricao || "Ajuste manual" } });
      toast("Saldo ajustado."); setAjuste(null); carregar();
    } catch (e) { toast(e.message, "erro"); }
    setSalvando(false);
  };

  const alternar = async (u) => {
    await api(`/admin/usuarios/${u.id}/`, { metodo: "PATCH", corpo: { is_active: !u.is_active } });
    toast(u.is_active ? "Cliente bloqueado." : "Cliente reativado.");
    carregar();
  };

  return (
    <section className="cartao">
      <div className="barra-filtros">
        <div className="busca"><Search size={17} /><input placeholder="Buscar por nome, usuário ou CPF/CNPJ" value={busca} onChange={(e) => { setPagina(1); setBusca(e.target.value); }} /></div>
        <Botao variante="primario" icone={UserPlus} onClick={() => setNovo({ ...NOVO })}>Novo cliente</Botao>
      </div>
      {!dados ? <Esqueleto linhas={5} /> : dados.results.length === 0 ? <Vazio icone={Users} titulo="Nenhum cliente encontrado" /> : (
        <div className="tabela-rolagem">
          <table>
            <thead><tr><th>Cliente</th><th className="esconde-movel">Documento</th><th>Saldo</th><th>Situação</th><th></th></tr></thead>
            <tbody>
              {dados.results.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <div className="avatar">{(u.first_name || u.username).slice(0, 2).toUpperCase()}</div>
                      <div><strong>{u.first_name || u.username}</strong><div className="suave">{u.username}{u.is_staff && " · gestão"}{u.primeiro_acesso && " · aguardando primeiro acesso"}</div></div>
                    </div>
                  </td>
                  <td className="esconde-movel">{u.documento || "—"}</td>
                  <td><strong>{brl(u.saldo_centavos)}</strong></td>
                  <td><Status valor={u.is_active ? "APROVADA" : "RECUSADA"} texto={u.is_active ? "Ativo" : "Bloqueado"} /></td>
                  <td>
                    <div className="acoes">
                      <Botao icone={Wallet} onClick={() => setAjuste({ usuario: u, tipo: "credito", valor: "", descricao: "" })}><span className="esconde-movel">Saldo</span></Botao>
                      <Botao variante="fantasma" icone={KeyRound} onClick={() => novaSenha(u)} title="Gerar nova senha" />
                      <Botao variante="fantasma" icone={u.is_active ? ShieldOff : Check} onClick={() => alternar(u)} title={u.is_active ? "Bloquear" : "Reativar"} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {dados && <Paginacao total={dados.count} pagina={pagina} setPagina={setPagina} />}

      <Modal aberto={!!novo} titulo="Novo cliente" largura={480} onFechar={() => setNovo(null)}
        rodape={<><Botao onClick={() => setNovo(null)}>Cancelar</Botao><Botao variante="primario" carregando={salvando} disabled={!/^\S+@\S+\.\S+$/.test(novo?.email || "")} onClick={criar}>Criar acesso</Botao></>}>
        {novo && (
          <>
            <p className="suave" style={{ marginTop: 0 }}>O sistema gera uma senha aleatória e envia por e-mail. No primeiro login a pessoa cria a própria senha e completa o cadastro (nome, CPF/CNPJ e telefone).</p>
            <Campo rotulo="E-mail"><input type="email" autoFocus value={novo.email} onChange={(e) => setNovo({ ...novo, email: e.target.value.trim() })} placeholder="cliente@email.com" /></Campo>
            <Campo rotulo="Nome (opcional)" dica="A pessoa pode corrigir no primeiro acesso"><input value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} /></Campo>
            <Campo rotulo="Indicado por (código, opcional)" dica="Código de indicação de quem trouxe este cliente: os dois ganham o bônus">
              <input className="mono" value={novo.codigo_indicacao} onChange={(e) => setNovo({ ...novo, codigo_indicacao: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })} placeholder="Ex.: MARIA1234" />
            </Campo>
          </>
        )}
      </Modal>
      <SenhaGerada acesso={acesso} onFechar={() => setAcesso(null)} />

      <Modal aberto={!!ajuste} titulo={`Ajustar saldo · ${ajuste?.usuario.first_name || ajuste?.usuario.username || ""}`} onFechar={() => setAjuste(null)}
        rodape={<><Botao onClick={() => setAjuste(null)}>Cancelar</Botao><Botao variante="primario" carregando={salvando} disabled={!(paraCentavos(ajuste?.valor || 0) > 0)} onClick={ajustar}>Confirmar ajuste</Botao></>}>
        {ajuste && (
          <>
            <p className="suave" style={{ marginBottom: 16 }}>Saldo atual: <strong>{brl(ajuste.usuario.saldo_centavos)}</strong></p>
            <div className="pilulas">
              <button className={`pilula ${ajuste.tipo === "credito" ? "ativa" : ""}`} onClick={() => setAjuste({ ...ajuste, tipo: "credito" })}>Adicionar</button>
              <button className={`pilula ${ajuste.tipo === "debito" ? "ativa" : ""}`} onClick={() => setAjuste({ ...ajuste, tipo: "debito" })}>Remover</button>
            </div>
            <Campo rotulo="Valor (R$)"><input inputMode="decimal" placeholder="0,00" value={ajuste.valor} onChange={(e) => setAjuste({ ...ajuste, valor: e.target.value })} /></Campo>
            <Campo rotulo="Motivo"><input placeholder="Ex.: bônus, correção, cortesia" value={ajuste.descricao} onChange={(e) => setAjuste({ ...ajuste, descricao: e.target.value })} /></Campo>
          </>
        )}
      </Modal>
    </section>
  );
}

function PedidosAdmin() {
  const toast = useToast();
  const [dados, setDados] = useState(null);
  const [pagina, setPagina] = useState(1);
  const [filtro, setFiltro] = useState("");
  const [origem, setOrigem] = useState("");
  const [placa, setPlaca] = useState("");
  const [confirmar, setConfirmar] = useState(null);
  const carregar = useCallback(() => {
    const q = new URLSearchParams({ page: pagina, placa, origem });
    if (filtro === "REEMBOLSO") q.set("reembolso", "1"); else if (filtro) q.set("status", filtro);
    return api(`/admin/pedidos/?${q}`).then(setDados);
  }, [pagina, filtro, origem, placa]);
  useEffect(() => { const t = setTimeout(carregar, placa ? 250 : 0); return () => clearTimeout(t); }, [carregar, placa]);

  const reembolsado = async () => {
    try { await api(`/admin/pedidos/${confirmar.id}/reembolsado/`, { metodo: "POST" }); toast("Reembolso registrado."); setConfirmar(null); carregar(); }
    catch (e) { toast(e.message, "erro"); }
  };

  return (
    <section className="cartao">
      <div className="barra-filtros">
        <div className="busca"><Search size={17} /><input placeholder="Buscar por placa" value={placa} onChange={(e) => { setPagina(1); setPlaca(e.target.value.toUpperCase()); }} /></div>
        <select value={origem} onChange={(e) => { setPagina(1); setOrigem(e.target.value); }}>
          <option value="">Painel e site</option><option value="PAINEL">Só painel</option><option value="PUBLICO">Só site público</option>
        </select>
      </div>
      <div className="pilulas">
        {[["", "Todos"], ["PROCESSANDO", "Em andamento"], ["SUCESSO", "Concluídos"], ["FALHA", "Com falha"], ["ERRO", "Requer atenção"], ["CANCELANDO", "Cancelamento em verificação"], ["CANCELADO", "Cancelados"], ["REEMBOLSO", "Reembolso pendente"]].map(([v, n]) => (
          <button key={v} className={`pilula ${filtro === v ? "ativa" : ""}`} onClick={() => { setPagina(1); setFiltro(v); }}>{n}</button>
        ))}
      </div>
      {filtro === "REEMBOLSO" && <div className="aviso alerta"><RotateCcw size={18} /><span>Consultas do site que foram pagas e falharam. Faça o estorno no app da InfinitePay e depois marque aqui como reembolsado.</span></div>}
      {!dados ? <Esqueleto linhas={5} /> : filtro === "REEMBOLSO" ? (
        dados.results.length === 0 ? <Vazio icone={RotateCcw} titulo="Nenhum reembolso pendente" /> : (
          <div className="itens">
            {dados.results.map((p) => (
              <div className="item" key={p.id}>
                <div className="item-icone vermelho"><RotateCcw size={18} /></div>
                <div className="item-corpo"><strong>{p.servico} · {p.placa} · {brl(p.valor_centavos)}</strong><span>{p.usuario} · {p.comprador_email} · {dataHora(p.criado_em)}</span></div>
                <Botao variante="sucesso" icone={Check} onClick={() => setConfirmar(p)}>Marcar reembolsado</Botao>
              </div>
            ))}
          </div>
        )
      ) : <TabelaPedidos pedidos={dados.results} mostrarUsuario />}
      {dados && <Paginacao total={dados.count} pagina={pagina} setPagina={setPagina} />}
      <Modal aberto={!!confirmar} titulo="Confirmar reembolso" onFechar={() => setConfirmar(null)}
        rodape={<><Botao onClick={() => setConfirmar(null)}>Cancelar</Botao><Botao variante="sucesso" onClick={reembolsado}>Já estornei</Botao></>}>
        {confirmar && <p>Você já estornou <strong>{brl(confirmar.valor_centavos)}</strong> de <strong>{confirmar.usuario}</strong> no app da InfinitePay? O cliente verá no link do pedido que o valor foi estornado.</p>}
      </Modal>
    </section>
  );
}

const prepararServicos = (l) => l.map((s) => ({
  ...s, preco_txt: paraTexto(s.preco_centavos), preco_publico_txt: paraTexto(s.preco_publico_centavos),
}));

function MargemCanal({ s, texto, onUsarMinimo }) {
  if (!s.controla_custo || s.custo_centavos == null) return null;
  const preco = paraCentavos(texto);
  if (!Number.isFinite(preco)) return null;
  const margem = preco - s.custo_centavos;
  const abaixo = preco < s.preco_minimo_centavos;
  const cor = abaixo ? "vermelho" : margem < s.custo_centavos * 0.3 ? "amarelo" : "verde";
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <span className={`selo ${cor}`} title={`Mínimo aceito: ${brl(s.preco_minimo_centavos)}`}>
        Lucro {brl(margem)}{preco > 0 ? ` · ${Math.round((margem / preco) * 100)}%` : ""}
      </span>
      {abaixo && onUsarMinimo && (
        <button type="button" className="link-botao" style={{ fontSize: ".8rem" }} onClick={() => onUsarMinimo(paraTexto(s.preco_minimo_centavos))}>
          Usar {brl(s.preco_minimo_centavos)}
        </button>
      )}
    </div>
  );
}

function ConfigMargem({ onSalvo }) {
  const toast = useToast();
  const [cfg, setCfg] = useState(null);
  const [salvando, setSalvando] = useState(false);
  useEffect(() => {
    api("/admin/config/").then((c) => setCfg({
      fixa_txt: paraTexto(c.margem_fixa_centavos), pct_txt: String(c.margem_percentual).replace(".", ","),
    }));
  }, []);
  if (!cfg) return null;
  const fixa = paraCentavos(cfg.fixa_txt);
  const pct = parseFloat(String(cfg.pct_txt).replace(",", ".")) || 0;
  const exemplo = (custo) => custo + Math.max(Number.isFinite(fixa) ? fixa : 0, Math.ceil((custo * pct) / 100));
  const salvar = async () => {
    if (!Number.isFinite(fixa) || fixa < 0 || pct < 0) { toast("Margem inválida.", "erro"); return; }
    setSalvando(true);
    try {
      await api("/admin/config/", { metodo: "PATCH", corpo: { margem_fixa_centavos: fixa, margem_percentual: pct } });
      const r = await api("/admin/servicos/aplicar-margem/", { metodo: "POST" });
      toast(r.alterados.length
        ? `Margem atualizada. ${r.alterados.length} preço(s) subiram para o novo mínimo.`
        : "Margem atualizada. Todos os preços já estavam acima do mínimo.");
      await onSalvo();
    } catch (e) { toast(e.message, "erro"); }
    setSalvando(false);
  };
  return (
    <div className="margem-config">
      <div className="margem-campos">
        <Campo rotulo="Lucro mínimo por consulta (R$)" dica="Valor fixo somado ao custo">
          <input inputMode="decimal" value={cfg.fixa_txt} onChange={(e) => setCfg({ ...cfg, fixa_txt: e.target.value })} />
        </Campo>
        <Campo rotulo="ou % sobre o custo" dica="Vale o maior dos dois">
          <input inputMode="decimal" value={cfg.pct_txt} onChange={(e) => setCfg({ ...cfg, pct_txt: e.target.value })} />
        </Campo>
        <Botao variante="primario" onClick={salvar} carregando={salvando}>Salvar margem</Botao>
      </div>
      <p className="suave" style={{ margin: 0 }}>
        Exemplo: consulta que custa {brl(100)} → mínimo {brl(exemplo(100))} · custa {brl(1000)} → mínimo {brl(exemplo(1000))}.
        Ao salvar, preços abaixo do mínimo sobem para ele (os acima ficam como estão). Serviços novos já entram com esse preço.
      </p>
    </div>
  );
}

function Servicos() {
  const toast = useToast();
  const [lista, setLista] = useState(null);
  const [sincronizando, setSincronizando] = useState(false);
  const carregar = () => api("/admin/servicos/").then((l) => setLista(prepararServicos(l)));
  useEffect(() => { carregar(); }, []);
  const sincronizar = async () => {
    setSincronizando(true);
    try {
      const r = await api("/admin/servicos/sincronizar/", { metodo: "POST" });
      setLista(prepararServicos(r.servicos));
      const partes = [`${r.atualizados} custo(s) atualizado(s)`];
      if (r.criados.length) partes.push(`${r.criados.length} serviço(s) novo(s), inativos para revisão`);
      if (r.abaixo_do_custo.length) partes.push(`abaixo do custo: ${r.abaixo_do_custo.join(", ")}`);
      toast(`Catálogo sincronizado: ${partes.join(" · ")}.`, r.abaixo_do_custo.length ? "erro" : undefined);
    } catch (e) { toast(e.message, "erro"); }
    setSincronizando(false);
  };
  const [aplicando, setAplicando] = useState(false);
  const aplicarMargem = async () => {
    setAplicando(true);
    try {
      const r = await api("/admin/servicos/aplicar-margem/", { metodo: "POST" });
      setLista(prepararServicos(r.servicos));
      toast(`${r.alterados.length} preço(s) ajustado(s) para custo + margem.`);
    } catch (e) { toast(e.message, "erro"); }
    setAplicando(false);
  };
  const mudar = (id, campo, valor) => setLista(lista.map((s) => (s.id === id ? { ...s, [campo]: valor } : s)));
  const salvar = async (s) => {
    const preco = paraCentavos(s.preco_txt), publico = paraCentavos(s.preco_publico_txt);
    if (!Number.isFinite(preco) || preco < 0 || !Number.isFinite(publico) || publico < 0) { toast("Preço inválido.", "erro"); return; }
    const minimo = s.controla_custo ? s.preco_minimo_centavos : null;
    if (minimo != null && ((s.ativo && preco < minimo) || (s.publico_ativo && publico < minimo))) {
      toast(`Preço abaixo do mínimo de ${brl(minimo)} (custo ${brl(s.custo_centavos)} + margem).`, "erro"); return;
    }
    try {
      await api(`/admin/servicos/${s.id}/`, { metodo: "PATCH", corpo: {
        nome: s.nome, descricao: s.descricao, preco_centavos: preco, ativo: s.ativo,
        preco_publico_centavos: publico, publico_ativo: s.publico_ativo,
        ...(s.aceita_pix_buscars ? { meio_pagamento: s.meio_pagamento } : {}),
      } });
      toast(`${s.nome} atualizado.`);
    } catch (e) { toast(e.message, "erro"); }
  };
  if (!lista) return <section className="cartao"><Esqueleto /></section>;
  const semCusto = lista.some((s) => s.controla_custo && s.custo_centavos == null);
  const abaixoDoMinimo = lista.filter((s) => s.controla_custo && s.preco_minimo_centavos != null && (
    (s.ativo && s.preco_centavos < s.preco_minimo_centavos) || (s.publico_ativo && s.preco_publico_centavos < s.preco_minimo_centavos)));
  return (
    <>
    <section className="cartao" style={{ marginTop: 0, marginBottom: 16 }}>
      <div className="cartao-topo" style={{ marginBottom: 0 }}>
        <div>
          <h3>Custos das consultas</h3>
          <span className="suave">
            O custo vem do catálogo da fonte. Preço abaixo de custo + margem mínima não é aceito, e o serviço sai do ar se o custo subir acima do preço.
          </span>
        </div>
        <Botao onClick={sincronizar} carregando={sincronizando} icone={RefreshCw}>Sincronizar catálogo</Botao>
      </div>
      <ConfigMargem onSalvo={carregar} />
      {abaixoDoMinimo.length > 0 && (
        <div className="aviso alerta" style={{ margin: "12px 0 0", alignItems: "center", flexWrap: "wrap" }}>
          <AlertTriangle size={16} />
          <span style={{ flex: 1 }}>{abaixoDoMinimo.length} serviço(s) ativo(s) abaixo da margem atual: {abaixoDoMinimo.map((s) => s.nome).join(", ")}.</span>
          <Botao onClick={aplicarMargem} carregando={aplicando}>Subir para o mínimo</Botao>
        </div>
      )}
      {semCusto && (
        <div className="aviso erro" style={{ margin: "12px 0 0" }}>
          <AlertTriangle size={16} />Há serviços sem custo carregado. Sincronize o catálogo para ativar a trava de preço mínimo.
        </div>
      )}
    </section>
    <div className="indicadores" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))" }}>
      {lista.map((s) => {
        const I = iconeServico(s.codigo);
        return (
          <section className="cartao" key={s.id} style={{ marginTop: 0 }}>
            <div className="cartao-topo">
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <div className="item-icone roxo"><I size={18} /></div>
                <div><h3>{s.nome}</h3><span className="suave">{s.assincrono ? "Emissão em 1 a 3 dias úteis" : "Resposta imediata"}</span></div>
              </div>
            </div>
            {s.controla_custo && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
                {s.custo_centavos != null
                  ? <span className="selo cinza" title={`Atualizado em ${dataHora(s.custo_atualizado_em)}`}>Custo {brl(s.custo_centavos)} · mínimo {brl(s.preco_minimo_centavos)}</span>
                  : <span className="selo amarelo">Custo não sincronizado</span>}
                {!s.no_catalogo && <span className="selo vermelho">Saiu do catálogo · bloqueado</span>}
                {!s.aceita_placa && <span className="selo amarelo">Pede outro dado além da placa</span>}
              </div>
            )}
            <Campo rotulo="Nome exibido"><input value={s.nome} onChange={(e) => mudar(s.id, "nome", e.target.value)} /></Campo>
            <Campo rotulo="Descrição"><input value={s.descricao} onChange={(e) => mudar(s.id, "descricao", e.target.value)} /></Campo>
            <div className="precos-canal">
              <div className={`canal ${s.ativo ? "" : "desligado"}`}>
                <div className="canal-topo"><strong>Painel dos despachantes</strong>
                  <label className="alternar"><input type="checkbox" checked={s.ativo} onChange={(e) => mudar(s.id, "ativo", e.target.checked)} />{s.ativo ? "Ativo" : "Inativo"}</label>
                </div>
                <Campo rotulo="Preço (R$)" dica="Debitado da carteira"><input inputMode="decimal" value={s.preco_txt} onChange={(e) => mudar(s.id, "preco_txt", e.target.value)} /></Campo>
                <MargemCanal s={s} texto={s.preco_txt} onUsarMinimo={(v) => mudar(s.id, "preco_txt", v)} />
              </div>
              <div className={`canal ${s.publico_ativo ? "" : "desligado"}`}>
                <div className="canal-topo"><strong>Site público</strong>
                  <label className="alternar"><input type="checkbox" checked={s.publico_ativo} onChange={(e) => mudar(s.id, "publico_ativo", e.target.checked)} />{s.publico_ativo ? "Ativo" : "Inativo"}</label>
                </div>
                <Campo rotulo="Preço (R$)" dica="Pago no checkout · mín. R$ 1,00"><input inputMode="decimal" value={s.preco_publico_txt} onChange={(e) => mudar(s.id, "preco_publico_txt", e.target.value)} /></Campo>
                <MargemCanal s={s} texto={s.preco_publico_txt} onUsarMinimo={(v) => mudar(s.id, "preco_publico_txt", v)} />
              </div>
            </div>
            {s.aceita_pix_buscars ? (
              <Campo rotulo="Forma de pagamento (Pix)" dica="Quando falta saldo para o despachante pagar este serviço">
                <select value={s.meio_pagamento} onChange={(e) => mudar(s.id, "meio_pagamento", e.target.value)}>
                  <option value="">Padrão da Gestão (Resumo)</option>
                  <option value="CHECKOUT">Pix InfinitePay — cai na sua conta</option>
                  <option value="FONTE">Pix Buscars — vira crédito de consulta</option>
                </select>
              </Campo>
            ) : (
              <p className="suave" style={{ margin: "0 0 12px" }}>Forma de pagamento: sempre Pix InfinitePay (checkout).</p>
            )}
            <Botao variante="primario" className="btn-grande" onClick={() => salvar(s)}>Salvar alterações</Botao>
          </section>
        );
      })}
    </div>
    </>
  );
}
