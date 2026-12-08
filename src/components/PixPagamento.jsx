import { CheckCircle2, Clock, Copy, Loader2, QrCode } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api, brl } from "../api";
import { Botao, Modal, useToast } from "./ui";

const INTERVALO = 5000; // a fonte pede no mínimo 5 s entre consultas

/**
 * Pix gerado direto nos créditos de consulta: QR Code + copia e cola na nossa tela.
 * Consulta a situação a cada 5 s e chama onPago(cobranca) quando o valor entra.
 */
export default function PixPagamento({ cobranca, onFechar, onPago, titulo = "Pague com Pix" }) {
  const toast = useToast();
  const [estado, setC] = useState(cobranca);
  const avisou = useRef(false);
  // Na troca de cobrança, o estado ainda é o da anterior até o efeito rodar.
  const c = estado && cobranca && estado.id === cobranca.id ? estado : cobranca;

  useEffect(() => { setC(cobranca); avisou.current = false; }, [cobranca]);

  useEffect(() => {
    if (!cobranca || c?.status !== "PENDENTE") return undefined;
    let vivo = true;
    const t = setInterval(async () => {
      try {
        const r = await api(`/pagamentos/${cobranca.id}/`);
        if (!vivo) return;
        setC((anterior) => ({ ...(anterior?.id === r.id ? anterior : cobranca), ...r }));
      } catch { /* tenta de novo no próximo ciclo */ }
    }, INTERVALO);
    return () => { vivo = false; clearInterval(t); };
  }, [cobranca, c?.status]);

  useEffect(() => {
    if (c?.status === "PAGA" && !avisou.current) { avisou.current = true; onPago?.(c); }
  }, [c, onPago]);

  if (!cobranca) return null;

  const copiar = async () => {
    try { await navigator.clipboard.writeText(c.pix_copia_cola); toast("Código Pix copiado."); }
    catch { toast("Não deu para copiar. Selecione o código e copie manualmente.", "erro"); }
  };

  const pendente = c.status === "PENDENTE";
  const pago = c.status === "PAGA";
  const expira = c.expira_em ? new Date(c.expira_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : null;

  return (
    <Modal aberto titulo={pago ? "Pagamento confirmado" : titulo} onFechar={onFechar} largura={420}
      rodape={<Botao onClick={onFechar}>{pago ? "Fechar" : "Pago depois"}</Botao>}>
      {pendente && (
        <div className="pix">
          <div className="pix-valor"><span>Valor</span><strong>{brl(c.valor_centavos)}</strong></div>
          {c.pix_qr_base64
            ? <img className="pix-qr" src={`data:image/png;base64,${c.pix_qr_base64}`} alt="QR Code do Pix" width={220} height={220} />
            : <div className="pix-qr vazio-qr"><QrCode size={40} /></div>}
          <p className="suave">Abra o app do seu banco, escolha <strong>Pix → Pagar com QR Code</strong> ou use o código abaixo.</p>
          <div className="pix-codigo">
            <input readOnly value={c.pix_copia_cola || ""} onFocus={(e) => e.target.select()} aria-label="Código Pix copia e cola" />
            <Botao variante="primario" icone={Copy} onClick={copiar}>Copiar</Botao>
          </div>
          <div className="aviso info pix-espera">
            <Loader2 size={18} className="girar" />
            <span>Aguardando o pagamento. Assim que o banco confirmar, o serviço será solicitado automaticamente{expira ? `. Válido até ${expira}` : ""}.</span>
          </div>
        </div>
      )}
      {pago && (
        <div className="pix pix-fim">
          <div className="icone-grande verde"><CheckCircle2 size={28} /></div>
          <strong>{brl(c.valor_centavos)} recebidos</strong>
          <p className="suave">{c.mensagem}</p>
        </div>
      )}
      {!pendente && !pago && (
        <div className="pix pix-fim">
          <div className="icone-grande"><Clock size={28} /></div>
          <strong>Este Pix não vale mais</strong>
          <p className="suave">{c.mensagem || "Gere um novo Pix para continuar."}</p>
        </div>
      )}
    </Modal>
  );
}
