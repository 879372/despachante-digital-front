import { CreditCard, Lock, QrCode, Wallet } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, brl } from "../api";
import { useAuth } from "../auth";
import PixPagamento from "./PixPagamento";
import { Botao, Modal, PlacaMini, useToast } from "./ui";

/** Quanto o despachante paga e por onde, para o serviço escolhido. */
export function usePagamento(escolhido) {
  const { usuario } = useAuth();
  const comunicado = escolhido?.formulario === "COMUNICADO_VENDA";
  const preco = escolhido?.preco_centavos || 0;
  // Consulta veicular exige Pix direto da BuscarAPI pelo valor integral, sem usar saldo interno.
  // Comunicado de venda pode usar o saldo interno e cobra a diferença pelo checkout.
  const semSaldo = !!escolhido && usuario.saldo_centavos < preco;
  // O meio vem da regra do serviço: BuscarAPI exige Pix direto; comunicado usa InfinitePay.
  const pg = escolhido?.pagamento;
  const pixDireto = pg ? pg.meio === "FONTE" : false;
  const pagavel = pg ? pg.ativo : false;
  const minimo = pg?.minimo_centavos || 0;
  const falta = pixDireto ? Math.max(preco, minimo) : (semSaldo ? Math.max(preco - usuario.saldo_centavos, minimo) : 0);
  const pagarOnline = (semSaldo || pixDireto) && pagavel;
  return { comunicado, preco, semSaldo, pixDireto, falta, pagarOnline, pagavel,
    temSaldoParcial: usuario.saldo_centavos > 0 && !pixDireto };
}

/** Caixa "A pagar" ou aviso de saldo, logo acima do botão de continuar. */
export function ResumoPagamento({ pg }) {
  const { usuario } = useAuth();
  if (pg.pixDireto && !pg.pagavel) {
    return <div className="aviso alerta"><Wallet size={18} /><span>O Pix direto da BuscarAPI está indisponível agora. Tente mais tarde ou fale com a equipe.</span></div>;
  }
  if (pg.pagarOnline) {
    return (
      <div className="caixa-pagar">
        <div className="resumo-linhas">
          <div><span>Valor do serviço</span><strong>{brl(pg.preco)}</strong></div>
          {pg.temSaldoParcial && <div><span>Seu saldo</span><strong className="positivo">− {brl(usuario.saldo_centavos)}</strong></div>}
          <div className="total"><span>{pg.temSaldoParcial ? "Falta pagar" : "A pagar"}</span><strong>{brl(pg.falta)}</strong></div>
        </div>
        <div className="formas"><span><QrCode size={14} />Pix</span>{!pg.pixDireto && <span><CreditCard size={14} />Cartão em até 12x</span>}<span><Lock size={14} />Pagamento seguro</span></div>
      </div>
    );
  }
  if (!pg.semSaldo) return null;
  return pg.comunicado ? (
    <div className="aviso alerta"><CreditCard size={18} /><span>O pagamento online está indisponível agora. Tente mais tarde ou fale com a gente pelo chat.</span></div>
  ) : (
    <div className="aviso alerta"><Wallet size={18} /><span>Seu saldo não cobre este serviço. O pagamento online deste serviço está indisponível; tente mais tarde ou fale com a equipe.</span></div>
  );
}

/** Modais de confirmação (saldo ou pagamento online) e o Pix. */
export function ConfirmarSolicitacao({ aberto, onFechar, escolhido, placa, dados, pg }) {
  const { usuario, recarregar } = useAuth();
  const navegar = useNavigate();
  const toast = useToast();
  const [enviando, setEnviando] = useState(false);
  const [pix, setPix] = useState(null);
  const corpo = () => ({ servico: escolhido.codigo, placa, ...(pg.comunicado ? { dados } : {}) });
  const fechar = () => !enviando && onFechar();

  const irParaPagamento = async () => {
    setEnviando(true);
    try {
      const c = await api("/pagamentos/pedido/", { metodo: "POST", corpo: corpo() });
      if (c.pix_copia_cola) { onFechar(); setEnviando(false); setPix(c); return; }
      window.location.href = c.url;
    } catch (err) {
      toast(err.message, "erro");
      setEnviando(false);
    }
  };

  const pixPago = async (c) => {
    await recarregar();
    if (c.pedido_id) {
      toast("Pagamento confirmado! Consulta solicitada.");
      navegar(`/pedidos/${c.pedido_id}`);
    } else {
      toast(c.mensagem || "Pagamento confirmado. O valor entrou no seu saldo.");
      setPix(null);
    }
  };

  const enviar = async () => {
    setEnviando(true);
    try {
      const pedido = await api("/pedidos/", { metodo: "POST", corpo: corpo() });
      await recarregar();
      toast(pedido.status === "SUCESSO" ? "Pronto! Resultado disponível." : "Solicitação enviada com sucesso.");
      navegar(`/pedidos/${pedido.id}`);
    } catch (err) {
      toast(err.message, "erro");
      onFechar();
      await recarregar();
    }
    setEnviando(false);
  };

  const linhasComunicado = pg.comunicado && dados && <>
    <div><span>Vendedor</span><strong>{dados.vendedor.nome}</strong></div>
    <div><span>Comprador</span><strong>{dados.comprador.nome}</strong></div>
    <div><span>Data da venda</span><strong>{dados.venda_data.split("-").reverse().join("/")}</strong></div>
  </>;

  return (
    <>
      <Modal
        aberto={aberto && pg.pagarOnline}
        titulo={pg.pixDireto ? "Pagar com Pix" : "Ir para o pagamento"}
        onFechar={fechar}
        rodape={<>
          <Botao onClick={onFechar} disabled={enviando}>Voltar</Botao>
          <Botao variante="primario" icone={pg.pixDireto ? QrCode : Lock} carregando={enviando} onClick={irParaPagamento}>{pg.pixDireto ? "Gerar Pix de" : "Pagar"} {brl(pg.falta)}</Botao>
        </>}
      >
        {escolhido && (
          <div className="resumo-linhas">
            <div><span>Serviço</span><strong>{escolhido.nome}</strong></div>
            <div><span>Placa</span><strong><PlacaMini placa={placa} /></strong></div>
            {linhasComunicado}
            {pg.temSaldoParcial && <div><span>Usando seu saldo</span><strong>{brl(usuario.saldo_centavos)}</strong></div>}
            <div className="total"><span>A pagar agora</span><strong>{brl(pg.falta)}</strong></div>
          </div>
        )}
        <div className="aviso info" style={{ marginTop: 16, marginBottom: 0 }}>
          <Lock size={18} /><span>{pg.pixDireto ? "O QR Code do Pix aparece aqui mesmo." : "Você vai para a página de pagamento seguro (Pix ou cartão)."} Assim que o pagamento for confirmado, <strong>o serviço é solicitado automaticamente</strong>.</span>
        </div>
      </Modal>

      <Modal
        aberto={aberto && !pg.pagarOnline}
        titulo="Confirmar solicitação"
        onFechar={fechar}
        rodape={<>
          <Botao onClick={onFechar} disabled={enviando}>Voltar</Botao>
          <Botao variante="primario" carregando={enviando} onClick={enviar}>Confirmar e pagar</Botao>
        </>}
      >
        {escolhido && (
          <div className="resumo-linhas">
            <div><span>Serviço</span><strong>{escolhido.nome}</strong></div>
            <div><span>Placa</span><strong><PlacaMini placa={placa} /></strong></div>
            {linhasComunicado}
            <div><span>Prazo</span><strong>{pg.comunicado ? "Conforme processamento pelo órgão" : escolhido.assincrono ? "1 a 3 dias úteis" : "Imediato"}</strong></div>
            <div><span>Saldo após o pedido</span><strong>{brl(usuario.saldo_centavos - escolhido.preco_centavos)}</strong></div>
            <div className="total"><span>Total</span><strong>{brl(escolhido.preco_centavos)}</strong></div>
          </div>
        )}
        <p className="suave" style={{ marginTop: 16 }}>Se não for possível concluir, o valor volta automaticamente para o seu saldo.</p>
      </Modal>

      <PixPagamento cobranca={pix} titulo={escolhido ? `Pix · ${escolhido.nome}` : "Pague com Pix"} onPago={pixPago}
        onFechar={() => setPix(null)} />
    </>
  );
}
