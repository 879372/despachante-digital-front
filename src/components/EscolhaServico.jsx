import { ArrowRight, CheckCircle2, Clock, FileText, Search, Zap } from "lucide-react";
import { useState } from "react";
import { brl } from "../api";
import { iconeServico } from "../servicos";
import ListaConsultas from "./ListaConsultas";

export const UFS = [
  ["AC", "Acre"], ["AL", "Alagoas"], ["AP", "Amapá"], ["AM", "Amazonas"], ["BA", "Bahia"], ["CE", "Ceará"],
  ["DF", "Distrito Federal"], ["ES", "Espírito Santo"], ["GO", "Goiás"], ["MA", "Maranhão"], ["MT", "Mato Grosso"],
  ["MS", "Mato Grosso do Sul"], ["MG", "Minas Gerais"], ["PA", "Pará"], ["PB", "Paraíba"], ["PR", "Paraná"],
  ["PE", "Pernambuco"], ["PI", "Piauí"], ["RJ", "Rio de Janeiro"], ["RN", "Rio Grande do Norte"],
  ["RS", "Rio Grande do Sul"], ["RO", "Rondônia"], ["RR", "Roraima"], ["SC", "Santa Catarina"], ["SP", "São Paulo"],
  ["SE", "Sergipe"], ["TO", "Tocantins"],
];

const GRUPOS = {
  CRLV: { nome: "CRLV-e", descricao: "Emissão do CRLV digital. Escolha o estado do veículo.", icone: FileText },
  CONSULTAS: { nome: "Consultas", descricao: "Débitos, restrições, leilão, roubo e furto, FIPE e outras consultas pela placa.", icone: Search },
};

/** Monta os cards: serviços de card próprio e um card por grupo (CRLV-e, Consultas), na ordem do primeiro item. */
function montarCards(servicos) {
  const cards = [];
  const vistos = {};
  for (const s of servicos) {
    if (!s.grupo) { cards.push({ chave: s.codigo, servicos: [s] }); continue; }
    if (!vistos[s.grupo]) { vistos[s.grupo] = { chave: s.grupo, grupo: s.grupo, servicos: [] }; cards.push(vistos[s.grupo]); }
    vistos[s.grupo].servicos.push(s);
  }
  if (!vistos.CONSULTAS) cards.push({ chave: "CONSULTAS", grupo: "CONSULTAS", servicos: [] });
  return cards;
}

function Prazo({ s }) {
  if (!s) return null;
  if (s.formulario === "COMUNICADO_VENDA") return <><Clock size={13} />Processamento pelo órgão</>;
  return s.assincrono ? <><Clock size={13} />1 a 3 dias úteis</> : <><Zap size={13} />Na hora</>;
}

export function primeiroServico(servicos) {
  const cards = montarCards(servicos || []);
  return cards.find((c) => c.servicos.length && c.grupo !== "CONSULTAS")?.servicos[0]?.codigo || "";
}

/** `onAbrirConsultas`: no painel, o card Consultas abre a tela própria; sem ele (site público), a lista abre aqui. */
export default function EscolhaServico({ servicos, servico, onEscolher, onAbrirConsultas, consultasAbertas: abrirConsultas = false }) {
  const cards = montarCards(servicos);
  const escolhido = servicos.find((s) => s.codigo === servico);
  const [listaAberta, setListaAberta] = useState(abrirConsultas);
  const cardAtivo = escolhido ? (escolhido.grupo || escolhido.codigo) : (listaAberta ? "CONSULTAS" : "");
  const grupoAtivo = cards.find((c) => c.chave === cardAtivo && c.grupo);
  const consultasAbertas = !onAbrirConsultas && cardAtivo === "CONSULTAS";

  return (
    <>
      <div className="servicos">
        {cards.map((c) => {
          const g = c.grupo && GRUPOS[c.grupo];
          const unico = !g && c.servicos[0];
          const Icone = g ? g.icone : iconeServico(unico.codigo);
          const ativo = cardAtivo === c.chave;
          const vazio = c.servicos.length === 0;
          const atual = ativo && escolhido ? escolhido : c.servicos[0];
          const menor = Math.min(...c.servicos.map((s) => s.preco_centavos));
          return (
            <button type="button" key={c.chave} disabled={vazio}
              className={`servico ${ativo ? "ativo" : ""} ${vazio ? "em-breve" : ""}`}
              onClick={() => {
                if (c.grupo === "CONSULTAS" && onAbrirConsultas) return onAbrirConsultas();
                if (ativo) return;
                setListaAberta(c.grupo === "CONSULTAS");
                // Consultas: abre a lista para o cliente escolher; não pré-seleciona nenhuma.
                onEscolher(c.grupo === "CONSULTAS" ? "" : c.servicos[0].codigo);
              }}>
              {ativo && <CheckCircle2 className="servico-check" size={20} />}
              <div className="servico-icone"><Icone size={22} /></div>
              <div>
                <strong>{g ? g.nome : unico.nome}</strong>
                <p>{g ? g.descricao : unico.descricao}</p>
              </div>
              <div className="servico-rodape">
                {vazio ? <span className="selo cinza">Em breve</span> : c.grupo === "CONSULTAS" && !(ativo && escolhido) ? (
                  <span className="servico-preco"><small className="bloco">a partir de</small>{brl(menor)}</span>
                ) : (
                  <span className="servico-preco">
                    {g && !ativo && c.servicos.length > 1 && <small>a partir de </small>}
                    {brl(g && !ativo ? menor : atual.preco_centavos)}
                  </span>
                )}
                <span className="servico-prazo">
                  {c.grupo === "CONSULTAS" && !vazio ? <strong className="ver-todas">{c.servicos.length} consultas<ArrowRight size={14} /></strong> : <Prazo s={vazio ? null : atual} />}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {grupoAtivo?.grupo === "CRLV" && (
        <label className="campo servico-detalhe">
          <span className="campo-rotulo">Estado do veículo</span>
          <select value={escolhido.codigo} onChange={(e) => onEscolher(e.target.value)}>
            {UFS.map(([uf, nome]) => {
              const s = grupoAtivo.servicos.find((x) => x.uf === uf);
              return s
                ? <option key={uf} value={s.codigo}>{nome} ({uf}) · {brl(s.preco_centavos)}</option>
                : <option key={uf} value={`indisponivel-${uf}`} disabled>{nome} ({uf}) · em breve</option>;
            })}
            {grupoAtivo.servicos.filter((s) => !s.uf).map((s) => (
              <option key={s.codigo} value={s.codigo}>{s.nome} · {brl(s.preco_centavos)}</option>
            ))}
          </select>
        </label>
      )}

      {consultasAbertas && (
        <ListaConsultas compacto consultas={cards.find((c) => c.grupo === "CONSULTAS").servicos}
          selecionada={servico} onEscolher={onEscolher} />
      )}
    </>
  );
}
