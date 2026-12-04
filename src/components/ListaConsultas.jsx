import {
  AlertTriangle, BadgeDollarSign, CheckCircle2, Clock, Gavel, Car, Eye, FileSearch, Receipt, Search, ShieldAlert, Users, Zap,
} from "lucide-react";
import { useMemo, useState } from "react";
import { brl } from "../api";
import { Botao, Modal, Vazio } from "./ui";

// Categorias para filtrar e dar ícone. A primeira que casar com o nome vence.
const CATEGORIAS = [
  { id: "debitos", nome: "Débitos e multas", icone: Receipt, padrao: /d[ée]bito|multa|renainf|infra|ipva|dpvat/i },
  { id: "restricoes", nome: "Restrições", icone: Gavel, padrao: /renajud|gravame|restri|judicial|comunicado/i },
  { id: "leilao", nome: "Leilão e sinistro", icone: AlertTriangle, padrao: /leil[ãa]o|sinistro|perda total|acidente|remarketing/i },
  { id: "roubo", nome: "Roubo e furto", icone: ShieldAlert, padrao: /roubo|furto|risco|farol|proced[êe]ncia/i },
  { id: "proprietario", nome: "Proprietários", icone: Users, padrao: /propriet/i },
  { id: "valor", nome: "FIPE e valor", icone: BadgeDollarSign, padrao: /fipe|precific|km/i },
  { id: "ficha", nome: "Ficha do veículo", icone: Car, padrao: /.*/ },
];

export const categoria = (s) => CATEGORIAS.find((c) => c.padrao.test(s.nome)) || CATEGORIAS[CATEGORIAS.length - 1];

const normalizar = (t) => (t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function Prazo({ s }) {
  return s.assincrono ? <><Clock size={13} />1 a 3 dias úteis</> : <><Zap size={13} />Na hora</>;
}

export function ModalExemplo({ servico, onFechar, onEscolher }) {
  if (!servico) return null;
  const linhas = servico.exemplo || [];
  return (
    <Modal aberto titulo={servico.nome} onFechar={onFechar} largura={560}
      rodape={<>
        <Botao onClick={onFechar}>Fechar</Botao>
        {onEscolher && <Botao variante="primario" onClick={() => { onEscolher(servico.codigo); onFechar(); }}>Escolher · {brl(servico.preco_centavos)}</Botao>}
      </>}>
      {servico.descricao && <p style={{ marginTop: 0 }}>{servico.descricao}</p>}
      {linhas.length ? (
        <>
          <p className="suave" style={{ margin: "0 0 10px" }}>Exemplo do que vem no resultado (dados fictícios e mascarados):</p>
          <div className="exemplo-tabela">
            {linhas.map((l, i) => <div key={i}><span>{l.campo}</span><strong>{l.valor}</strong></div>)}
          </div>
        </>
      ) : (
        <p className="suave">O exemplo desta consulta ainda não está disponível. O resultado aparece na tela e fica salvo em Meus pedidos.</p>
      )}
    </Modal>
  );
}

/** Busca + categorias + cards das consultas. `compacto` é a versão dentro do site público. */
export default function ListaConsultas({ consultas, selecionada, onEscolher, compacto = false }) {
  const [termo, setTermo] = useState("");
  const [filtro, setFiltro] = useState("");
  const [exemplo, setExemplo] = useState(null);

  const presentes = useMemo(
    () => CATEGORIAS.filter((c) => consultas.some((s) => categoria(s).id === c.id)),
    [consultas],
  );
  const visiveis = consultas.filter((s) => {
    if (filtro && categoria(s).id !== filtro) return false;
    const t = normalizar(termo.trim());
    return !t || normalizar(`${s.nome} ${s.descricao} ${(s.exemplo || []).map((l) => l.campo).join(" ")}`).includes(t);
  });

  return (
    <div className="lista-consultas">
      <div className="busca" style={{ marginBottom: 12 }}>
        <Search size={17} />
        <input value={termo} onChange={(e) => setTermo(e.target.value)} placeholder="Buscar consulta: débitos, leilão, FIPE, proprietário…" />
      </div>
      {presentes.length > 1 && (
        <div className="pilulas">
          <button className={`pilula ${!filtro ? "ativa" : ""}`} onClick={() => setFiltro("")}>Todas</button>
          {presentes.map((c) => (
            <button key={c.id} className={`pilula ${filtro === c.id ? "ativa" : ""}`} onClick={() => setFiltro(c.id)}>{c.nome}</button>
          ))}
        </div>
      )}

      {visiveis.length === 0 ? (
        <Vazio icone={FileSearch} titulo="Nenhuma consulta encontrada" texto="Tente outra palavra ou limpe o filtro." />
      ) : (
        <div className={`consultas-grade ${compacto ? "compacta" : ""}`}>
          {visiveis.map((s) => {
            const c = categoria(s);
            const ativo = selecionada === s.codigo;
            const campos = (s.exemplo || []).slice(0, 4).map((l) => l.campo.split(" · ")[0]);
            return (
              <div key={s.codigo} className={`consulta-card ${ativo ? "ativo" : ""}`}>
                <button type="button" className="consulta-escolher" onClick={() => onEscolher(s.codigo)} aria-pressed={ativo}>
                  {ativo && <CheckCircle2 className="servico-check" size={20} />}
                  <div className="consulta-topo">
                    <div className="servico-icone"><c.icone size={20} /></div>
                    <span className="selo cinza">{c.nome}</span>
                  </div>
                  <strong>{s.nome}</strong>
                  {s.descricao && <p>{s.descricao}</p>}
                  {campos.length > 0 && (
                    <div className="consulta-campos">
                      {[...new Set(campos)].map((n) => <span key={n}>{n}</span>)}
                      {s.exemplo.length > 4 && <span>+{s.exemplo.length - 4}</span>}
                    </div>
                  )}
                </button>
                <div className="servico-rodape consulta-rodape">
                  <div>
                    <span className="servico-preco">{brl(s.preco_centavos)}</span>
                    <span className="servico-prazo"><Prazo s={s} /></span>
                  </div>
                  <button type="button" className="link-botao" onClick={() => setExemplo(s)}><Eye size={14} />Ver exemplo</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ModalExemplo servico={exemplo} onFechar={() => setExemplo(null)} onEscolher={onEscolher} />
    </div>
  );
}
