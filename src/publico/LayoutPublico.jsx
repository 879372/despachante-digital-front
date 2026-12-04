import { LogIn, Moon, Sun } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Logo } from "../App";
import { MARCA } from "../config";
import ChatVisitante from "./ChatVisitante";

const MENU = [["servicos", "Serviços"], ["como-funciona", "Como funciona"], ["duvidas", "Dúvidas"]];
const irPara = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

export default function LayoutPublico({ children, chat = true, menu = false }) {
  const [tema, setTema] = useState(() => document.documentElement.dataset.theme || "light");
  const alternar = () => {
    const novo = tema === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = novo;
    try { localStorage.setItem("desp_tema", novo); } catch { /* sem storage */ }
    setTema(novo);
  };
  return (
    <div className="site">
      <header className="site-topo">
        <Link to="/" className="logo-link" aria-label={`${MARCA.nome}, início`}><Logo /></Link>
        {menu && (
          <nav className="site-menu" aria-label="Seções">
            {MENU.map(([id, nome]) => <button key={id} type="button" onClick={() => irPara(id)}>{nome}</button>)}
          </nav>
        )}
        <div className="site-topo-acoes">
          <button className="btn-icone" onClick={alternar} aria-label="Alternar tema">{tema === "dark" ? <Sun size={18} /> : <Moon size={18} />}</button>
          <Link to="/entrar" className="btn btn-fantasma"><LogIn size={16} /><span className="esconde-movel">Área do despachante</span></Link>
        </div>
      </header>
      <main className="site-conteudo">{children}</main>
      <footer className="site-rodape">
        <div className="site-rodape-marca">
          <Logo />
          <p>Documentos e consultas veiculares pela placa, sem fila e sem cadastro.</p>
        </div>
        <div>
          <strong>Serviços</strong>
          <span>CRLV-e digital</span><span>Código de segurança do CRV</span><span>Comunicação de venda</span><span>Consultas veiculares</span>
        </div>
        <div>
          <strong>Ajuda</strong>
          <span>Atendimento pelo chat</span><span>Resultado enviado por e-mail</span><span>Pix ou cartão em até 12x</span>
          <Link to="/entrar">Área do despachante</Link>
        </div>
        <small className="site-rodape-final">© {new Date().getFullYear()} {MARCA.nome}. Serviço independente de intermediação; não somos órgão de trânsito.</small>
      </footer>
      {chat && <ChatVisitante />}
    </div>
  );
}
