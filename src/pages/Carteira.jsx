import { ArrowDownLeft, ArrowUpRight, CreditCard, Gift, QrCode, RotateCcw, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { api, brl, dataHora } from "../api";
import { useAuth } from "../auth";
import { Esqueleto, Status, Vazio } from "../components/ui";
import { Paginacao } from "./Pedidos";

const ICONE_MOV = {
  RECARGA: [ArrowDownLeft, "verde"], PAGAMENTO: [CreditCard, "verde"], ESTORNO: [RotateCcw, "verde"],
  DEBITO: [ArrowUpRight, ""], AJUSTE: [Wallet, "roxo"], BONUS: [Gift, "roxo"],
};
const STATUS_PG = { PENDENTE: "AGUARDANDO", PAGA: "APROVADA", CANCELADA: "RECUSADA", ESTORNADA: "RECUSADA" };
const FORMA = { pix: "Pix", credit_card: "Cartão" };

export default function Carteira() {
  const { usuario, recarregar } = useAuth();
  const [extrato, setExtrato] = useState(null);
  const [pagina, setPagina] = useState(1);
  const [pagamentos, setPagamentos] = useState(null);
  const carregarPagamentos = () => api("/pagamentos/").then(setPagamentos).catch(() => setPagamentos([]));
  useEffect(() => { carregarPagamentos(); recarregar(); }, [recarregar]);
  useEffect(() => { api(`/carteira/extrato/?page=${pagina}`).then(setExtrato); }, [pagina]);

  const recentes = (pagamentos || []).filter((p) => p.status !== "CANCELADA");

  return (
    <>
      <div className="pagina-topo"><div><h1>Carteira</h1><p>Seu saldo e histórico de movimentações. Para pagar, escolha um serviço na página inicial.</p></div></div>
      <div className="grade-2">
        <div>
          <div className="saldo-hero">
            <span>Saldo disponível</span>
            <strong>{brl(usuario.saldo_centavos)}</strong>
          </div>

          <section className="cartao">
            <div className="cartao-topo"><h2>Extrato</h2></div>
            {!extrato ? <Esqueleto /> : extrato.results.length === 0 ? (
              <Vazio icone={Wallet} titulo="Sem movimentações" texto="Pagamentos, consultas e estornos aparecem aqui." />
            ) : (
              <div className="itens">
                {extrato.results.map((m) => {
                  const [I, cor] = ICONE_MOV[m.tipo] || [Wallet, ""];
                  return (
                    <div className="item" key={m.id}>
                      <div className={`item-icone ${cor}`}><I size={18} /></div>
                      <div className="item-corpo"><strong>{m.descricao}</strong><span>{m.tipo_display} · {dataHora(m.criado_em)}</span></div>
                      <div className="item-fim">
                        <span className={m.valor_centavos >= 0 ? "positivo" : "negativo"}>{m.valor_centavos >= 0 ? "+" : ""}{brl(m.valor_centavos)}</span>
                        <small>Saldo {brl(m.saldo_apos_centavos)}</small>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {extrato && <Paginacao total={extrato.count} pagina={pagina} setPagina={setPagina} />}
          </section>
        </div>

        <section className="cartao">
          <div className="cartao-topo"><h2>Pagamentos</h2></div>
          {!pagamentos ? <Esqueleto /> : recentes.length === 0 ? (
            <Vazio icone={CreditCard} titulo="Nenhum pagamento ainda" texto="Os pagamentos dos serviços escolhidos aparecem aqui." />
          ) : (
            <div className="itens">
              {recentes.map((p) => (
                <div className="item" key={p.id}>
                  <div className="item-icone roxo">{p.forma === "pix" ? <QrCode size={18} /> : <CreditCard size={18} />}</div>
                  <div className="item-corpo">
                    <strong>{brl(p.valor_centavos)}</strong>
                    <span>{p.tipo === "PEDIDO" ? `${p.servico} · ${p.placa}` : "Saldo"} · {dataHora(p.pago_em || p.criado_em)}{p.forma && ` · ${FORMA[p.forma] || p.forma}`}</span>
                  </div>
                  <Status valor={STATUS_PG[p.status]} texto={p.status_display} />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

    </>
  );
}
