import { CheckCircle2, Clock, Copy, Loader2, QrCode, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, brl } from "../api";
import { Botao, useToast } from "../components/ui";
import { guardarPedido } from "./armazenamento";
import LayoutPublico from "./LayoutPublico";

const TENTATIVAS = 8;

export default function RetornoPublico() {
  const [p] = useSearchParams();
  const navegar = useNavigate();
  const toast = useToast();
  const [estado, setEstado] = useState("confirmando");
  const [c, setC] = useState(null);
  const id = p.get("cobranca"), t = p.get("t");

  const confirmar = async () => {
    const pix = c?.meio === "FONTE";
    const r = await api(`/publico/cobranca/${id}/?t=${encodeURIComponent(t)}`, pix ? {} : {
      metodo: "POST", corpo: { t, slug: p.get("slug") || "", transaction_nsu: p.get("transaction_nsu") || "" },
    });
    setC(r);
    if (r.pedido) {
      guardarPedido({ token: r.pedido });
      navegar(`/c/${r.pedido}`, { replace: true });
      return true;
    }
    return false;
  };

  const copiar = async () => {
    try { await navigator.clipboard.writeText(c.pix_copia_cola); toast("Código Pix copiado."); }
    catch { toast("Não foi possível copiar o código Pix.", "erro"); }
  };

  useEffect(() => {
    if (!id || !t) { setEstado("invalido"); return; }
    let vivo = true;
    (async () => {
      for (let i = 0; i < TENTATIVAS && vivo; i++) {
        try { if (await confirmar()) return; } catch { /* tenta de novo */ }
        await new Promise((ok) => setTimeout(ok, 2500));
      }
      if (vivo) setEstado("aguardando");
    })();
    return () => { vivo = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <LayoutPublico>
      <section className="cartao retorno-pagamento">
        {c?.meio === "FONTE" && c.status === "PENDENTE" && (<>
          <div className="icone-grande"><QrCode size={28} /></div>
          <h1>Pague com Pix</h1>
          <p className="suave">Valor: <strong>{brl(c.valor_centavos)}</strong>. O pagamento será enviado diretamente à carteira de consultas.</p>
          {c.pix_qr_base64 && <img className="pix-qr" src={`data:image/png;base64,${c.pix_qr_base64}`} alt="QR Code do Pix" width={220} height={220} />}
          <div className="pix-codigo"><input readOnly value={c.pix_copia_cola || ""} onFocus={(e) => e.target.select()} aria-label="Código Pix copia e cola" /><Botao variante="primario" icone={Copy} onClick={copiar}>Copiar</Botao></div>
          <p className="suave">Aguardando confirmação do banco…</p>
        </>)}
        {c?.status === "PAGA" && (<>
          <div className="icone-grande verde"><CheckCircle2 size={28} /></div>
          <h1>Pagamento confirmado</h1>
          <p className="suave">{c.pedido ? "Estamos preparando sua consulta e enviaremos o link para o seu e-mail." : `${c.mensagem || "A consulta não foi solicitada."} Fale com a equipe para receber ajuda.`}</p>
        </>)}
        {!c && estado === "confirmando" && (<>
          <div className="icone-grande"><Loader2 size={28} className="girar" /></div>
          <h1>Confirmando seu pagamento…</h1>
          <p className="suave">Isso leva só alguns segundos. Não feche esta página.</p>
        </>)}
        {estado === "aguardando" && c?.meio !== "FONTE" && (<>
          <div className="icone-grande"><Clock size={28} /></div>
          <h1>Ainda não recebemos a confirmação</h1>
          <p className="suave">Se você já pagou, fique tranquilo: assim que o pagamento for confirmado, a consulta é feita e enviamos o link de acesso para o seu e-mail.</p>
          <div className="acoes" style={{ justifyContent: "center", marginTop: 20 }}>
            <Botao icone={RefreshCw} onClick={() => confirmar().catch(() => {})}>Verificar de novo</Botao>
            {c?.url && <a href={c.url}><Botao variante="primario">Voltar ao pagamento</Botao></a>}
          </div>
          <p className="suave" style={{ marginTop: 16 }}>Dúvidas? Fale com a gente pelo chat.</p>
        </>)}
        {estado === "aguardando" && c?.meio === "FONTE" && <div className="acoes" style={{ justifyContent: "center", marginTop: 20 }}><Botao icone={RefreshCw} onClick={() => { setEstado("confirmando"); confirmar().catch(() => {}); }}>Verificar pagamento</Botao></div>}
        {estado === "invalido" && (<>
          <h1>Link inválido</h1>
          <p className="suave">Não encontramos este pagamento.</p>
          <Link to="/"><Botao variante="primario">Voltar ao início</Botao></Link>
        </>)}
      </section>
    </LayoutPublico>
  );
}
