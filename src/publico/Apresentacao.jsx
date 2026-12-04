import {
  ArrowRight, BadgeCheck, CarFront, ChevronDown, Clock, CreditCard, FileCheck2, FileText, HandCoins, KeyRound, Lock, Mail,
  MessageCircle, Search, ShieldCheck, UserX, Zap,
} from "lucide-react";
import { brl } from "../api";

/** O que cada tipo de serviço é, para quem nunca ouviu falar. A chave é o "tipo" de `tiposDeServico`. */
const TIPOS = {
  CRLV: {
    icone: FileText, titulo: "CRLV-e · documento do veículo",
    oque: "O Certificado de Registro e Licenciamento digital, em PDF. É o documento que você leva no carro (ou no celular) e vale em todo o país.",
    quando: ["Perdeu ou não tem o documento", "Vai viajar, vender ou transferir", "Precisa apresentar numa blitz"],
  },
  CODIGO: {
    icone: KeyRound, titulo: "Código de segurança do CRV",
    oque: "O código que fica no CRV (o documento de propriedade). Os sistemas do DETRAN pedem esse código para a transferência e a venda digitais.",
    quando: ["Perdeu o CRV de papel", "Vai preencher a ATPV-e (transferência)", "Vai comunicar a venda"],
  },
  COMUNICADO: {
    icone: HandCoins, titulo: "Comunicação de venda",
    oque: "Avisamos o DETRAN de que você vendeu o veículo. A partir da data da venda, multas, IPVA e responsabilidades deixam de ser seus.",
    quando: ["Acabou de vender o carro ou a moto", "O comprador ainda não transferiu", "Quer se proteger de multas futuras"],
  },
  CONSULTAS: {
    icone: Search, titulo: "Consultas veiculares",
    oque: "Relatórios pela placa: débitos e multas, restrições e gravame, leilão e sinistro, roubo e furto, tabela FIPE, proprietários e mais.",
    quando: ["Vai comprar um usado", "Quer saber se há multas ou IPVA em aberto", "Quer conferir o histórico do veículo"],
  },
};

export function tipoDe(s) {
  if (s.grupo === "CRLV") return "CRLV";
  if (s.grupo === "CONSULTAS") return "CONSULTAS";
  if (s.formulario === "COMUNICADO_VENDA") return "COMUNICADO";
  if (/c[óo]digo/i.test(s.nome)) return "CODIGO";
  return null;
}

/** Agrupa os serviços à venda nos 4 tipos, com preço inicial, prazo e o código a pré-selecionar. */
export function tiposDeServico(servicos) {
  const grupos = {};
  for (const s of servicos || []) {
    const t = tipoDe(s);
    if (!t) continue;
    (grupos[t] ||= []).push(s);
  }
  return Object.keys(TIPOS).filter((t) => grupos[t]).map((t) => {
    const lista = grupos[t];
    const menor = Math.min(...lista.map((s) => s.preco_centavos));
    const algumNaHora = lista.some((s) => !s.assincrono && s.formulario !== "COMUNICADO_VENDA");
    return {
      tipo: t, ...TIPOS[t], quantidade: lista.length, menor, varios: lista.length > 1,
      prazo: t === "COMUNICADO" ? "Processado pelo órgão" : t === "CONSULTAS" ? "Resultado na hora" : algumNaHora ? "Na hora" : "1 a 3 dias úteis",
      naHora: t === "CONSULTAS" || algumNaHora,
      escolher: t === "CONSULTAS" ? "CONSULTAS" : lista[0].codigo,
    };
  });
}

function Titulo({ selo, titulo, texto }) {
  return (
    <div className="secao-titulo">
      {selo && <span className="hero-selo">{selo}</span>}
      <h2>{titulo}</h2>
      {texto && <p>{texto}</p>}
    </div>
  );
}

export function SecaoServicos({ servicos, onEscolher }) {
  const tipos = tiposDeServico(servicos);
  if (!tipos.length) return null;
  return (
    <section className="secao" id="servicos">
      <Titulo selo={<><BadgeCheck size={14} />O que fazemos</>} titulo="Tudo o que o seu veículo precisa, num só lugar"
        texto="Escolha o serviço, informe a placa e pague só ele. O preço aparece antes de você pagar, sem taxa escondida." />
      <div className="site-servicos">
        {tipos.map((t) => (
          <article key={t.tipo} className="site-servico">
            <div className="site-servico-topo">
              <div className="item-icone roxo"><t.icone size={20} /></div>
              <span className={`selo ${t.naHora ? "verde" : "cinza"}`}>{t.naHora ? <Zap size={12} /> : <Clock size={12} />}{t.prazo}</span>
            </div>
            <h3>{t.titulo}</h3>
            <p>{t.oque}</p>
            <ul>{t.quando.map((q) => <li key={q}>{q}</li>)}</ul>
            <div className="site-servico-rodape">
              <span className="servico-preco">{t.varios && <small className="bloco">{t.tipo === "CONSULTAS" ? `${t.quantidade} consultas, a partir de` : "a partir de"}</small>}{brl(t.menor)}</span>
              <button type="button" className="btn btn-primario" onClick={() => onEscolher(t.escolher)}>
                {t.tipo === "CONSULTAS" ? "Ver consultas" : "Quero este"}<ArrowRight size={16} />
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

const CASOS = [
  { icone: CarFront, titulo: "Vou comprar um usado", texto: "Antes de fechar negócio, veja se o veículo tem multas, débitos, restrição, passagem por leilão ou registro de roubo.", tipo: "CONSULTAS", acao: "Consultar a placa" },
  { icone: HandCoins, titulo: "Vendi meu veículo", texto: "Comunique a venda ao DETRAN para que multas e IPVA do novo dono não caiam no seu nome.", tipo: "COMUNICADO", acao: "Comunicar a venda" },
  { icone: FileCheck2, titulo: "Preciso do documento", texto: "Emita o CRLV-e em PDF ou recupere o código de segurança do CRV para a transferência.", tipo: "CRLV", acao: "Emitir documento" },
];

export function SecaoCasos({ servicos, onEscolher }) {
  const tipos = Object.fromEntries(tiposDeServico(servicos).map((t) => [t.tipo, t]));
  const casos = CASOS.filter((c) => tipos[c.tipo]);
  if (!casos.length) return null;
  return (
    <section className="secao">
      <Titulo titulo="Qual é o seu caso?" texto="Não sabe por onde começar? Escolha a situação e a gente indica o serviço certo." />
      <div className="site-casos">
        {casos.map((c) => (
          <button type="button" key={c.titulo} className="site-caso" onClick={() => onEscolher(tipos[c.tipo].escolher)}>
            <c.icone size={26} />
            <strong>{c.titulo}</strong>
            <p>{c.texto}</p>
            <span className="site-caso-acao">{c.acao}<ArrowRight size={15} /></span>
          </button>
        ))}
      </div>
    </section>
  );
}

const PASSOS = [
  [Search, "Digite a placa", "Funciona com placa antiga (ABC1234) e Mercosul (ABC1D23). Você vê os serviços e preços antes de pagar."],
  [FileCheck2, "Escolha o serviço", "Pode ser o documento, o código, a comunicação de venda ou uma das consultas."],
  [CreditCard, "Pague com Pix ou cartão", "Pagamento seguro, em até 12x no cartão. Não precisa criar conta."],
  [Mail, "Receba o resultado", "Na tela e no seu e-mail, com um link só seu para abrir quando quiser."],
];

export function SecaoComoFunciona() {
  return (
    <section className="secao" id="como-funciona">
      <Titulo titulo="Como funciona" texto="Do início ao resultado em poucos minutos, sem sair de casa." />
      <ol className="site-passos">
        {PASSOS.map(([I, t, d], i) => (
          <li key={t}>
            <div className="site-passo-num">{i + 1}</div>
            <div className="item-icone roxo"><I size={18} /></div>
            <strong>{t}</strong>
            <p>{d}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function SecaoConfianca() {
  const itens = [
    [UserX, "Sem cadastro", "Você não precisa criar conta nem senha. Só nome, e-mail e WhatsApp para enviarmos o resultado."],
    [Lock, "Pagamento seguro", "Pix ou cartão em página de pagamento protegida. Não guardamos dados do seu cartão."],
    [ShieldCheck, "Seus dados protegidos", "O resultado só abre pelo link enviado ao seu e-mail. Ninguém mais tem acesso."],
    [MessageCircle, "Gente de verdade", "Ficou com dúvida? Fale com o nosso atendimento pelo chat, no canto da tela."],
  ];
  return (
    <section className="secao site-confianca">
      {itens.map(([I, t, d]) => (
        <div key={t}><I size={22} /><div><strong>{t}</strong><p>{d}</p></div></div>
      ))}
    </section>
  );
}

const PERGUNTAS = [
  ["Preciso criar uma conta?", "Não. Você informa a placa, escolhe o serviço e paga. Pedimos só nome, e-mail e WhatsApp para enviar o resultado e falar com você se precisar."],
  ["Quanto tempo demora?", "Consultas e o código de segurança saem na hora, logo após a confirmação do pagamento. O CRLV-e leva de 1 a 3 dias úteis. A comunicação de venda depende do processamento do órgão, e avisamos por e-mail quando concluir."],
  ["Como eu recebo o resultado?", "Ele aparece na tela assim que fica pronto e também vai para o seu e-mail, com um link exclusivo. Guarde esse link: ele dá acesso ao resultado sempre que você precisar."],
  ["Quais formas de pagamento vocês aceitam?", "Pix (confirmação em segundos) e cartão de crédito em até 12x."],
  ["E se não for possível concluir o serviço?", "Se não conseguirmos entregar o que você comprou, devolvemos o valor. Nosso atendimento acompanha cada caso pelo chat e pelo e-mail."],
  ["O que é o código de segurança do CRV?", "É um código impresso no CRV, o documento de propriedade. Ele é pedido para fazer a ATPV-e (a autorização de transferência) e a comunicação de venda digitais."],
  ["Para que serve a comunicação de venda?", "Ela informa ao DETRAN que o veículo foi vendido. Assim, multas, IPVA e outras responsabilidades a partir da data da venda passam a ser do comprador, mesmo que ele demore para transferir."],
  ["Perdi o link do resultado. E agora?", "Digite a placa de novo, vá em \"Consultas desta placa\" e use \"Reenviar meu link\" com o e-mail da compra."],
  ["Sou despachante. Posso usar?", "Sim. Despachantes têm uma área própria, com saldo pré-pago e preços diferenciados. Fale com a gente pelo chat para criarmos o seu acesso."],
];

export function SecaoDuvidas() {
  return (
    <section className="secao" id="duvidas">
      <Titulo titulo="Dúvidas frequentes" />
      <div className="site-faq">
        {PERGUNTAS.map(([p, r]) => (
          <details key={p}>
            <summary>{p}<ChevronDown size={18} /></summary>
            <p>{r}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function ChamadaFinal({ onComecar }) {
  return (
    <section className="secao site-chamada">
      <div>
        <h2>Pronto para começar?</h2>
        <p>Digite a placa, veja os serviços disponíveis e os preços. Você só paga se quiser continuar.</p>
      </div>
      <button type="button" className="btn btn-grande" onClick={onComecar}><Search size={18} />Informar a placa</button>
    </section>
  );
}
