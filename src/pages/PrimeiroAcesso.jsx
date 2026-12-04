import { KeyRound, LogOut } from "lucide-react";
import { useMemo, useState } from "react";
import { api } from "../api";
import { useAuth } from "../auth";
import { Botao, Campo, useToast } from "../components/ui";
import { documentoValido, forcaSenha, mascaraDocumento, mascaraTelefone, telefoneValido } from "../mascaras";
import { LayoutPublico, SenhaInput } from "./Login";

const FORCA = ["Muito fraca", "Fraca", "Razoável", "Boa", "Forte"];

/** Conta criada pela Gestão: troca a senha temporária e completa o cadastro antes de usar o sistema. */
export default function PrimeiroAcesso() {
  const { usuario, entrarComTokens, sair } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({
    nome: usuario.first_name || "", documento: mascaraDocumento(usuario.documento || ""),
    telefone: mascaraTelefone(usuario.telefone || ""), password: "", confirmar: "", aceite: false,
  });
  const [tocado, setTocado] = useState({});
  const [erroServidor, setErroServidor] = useState({});
  const [enviando, setEnviando] = useState(false);

  const mudar = (campo, valor) => { setForm((f) => ({ ...f, [campo]: valor })); setErroServidor((e) => ({ ...e, [campo]: undefined })); };
  const tocar = (campo) => setTocado((t) => ({ ...t, [campo]: true }));

  const erros = useMemo(() => {
    const e = {};
    if (form.nome.trim().split(/\s+/).length < 2) e.nome = "Informe nome e sobrenome (ou razão social).";
    if (!documentoValido(form.documento)) e.documento = "CPF ou CNPJ inválido.";
    if (!telefoneValido(form.telefone)) e.telefone = "Telefone inválido. Ex.: (84) 99999-1234";
    if (form.password.length < 8) e.password = "Mínimo de 8 caracteres.";
    else if (/^\d+$/.test(form.password)) e.password = "A senha não pode ter só números.";
    if (form.confirmar !== form.password) e.confirmar = "As senhas não conferem.";
    if (!form.aceite) e.aceite = "Aceite os termos para continuar.";
    return e;
  }, [form]);

  const erroDe = (campo) => erroServidor[campo] || (tocado[campo] ? erros[campo] : undefined);
  const forca = forcaSenha(form.password);

  const enviar = async (e) => {
    e.preventDefault();
    setTocado(Object.fromEntries(Object.keys(form).map((k) => [k, true])));
    if (Object.keys(erros).length) return;
    setEnviando(true);
    try {
      const { confirmar, ...corpo } = form; // eslint-disable-line no-unused-vars
      const tokens = await api("/auth/primeiro-acesso/", { metodo: "POST", corpo });
      await entrarComTokens(tokens);
      toast("Tudo pronto! Sua senha foi criada.");
    } catch (err) {
      const d = err.dados || {};
      const porCampo = Object.fromEntries(Object.entries(d).filter(([k]) => k !== "detail").map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
      setErroServidor(porCampo);
      toast(d.detail || "Confira os campos destacados.", "erro");
      setEnviando(false);
    }
  };

  return (
    <LayoutPublico>
      <form onSubmit={enviar} noValidate style={{ maxWidth: 460 }}>
        <button type="button" className="voltar" onClick={sair} style={{ border: 0, background: "none", cursor: "pointer", padding: 0, font: "inherit" }}>
          <LogOut size={16} />Sair
        </button>
        <h1>Primeiro acesso</h1>
        <p>Crie a sua senha e complete o cadastro de <strong>{usuario.email}</strong> para começar.</p>

        <div className="aviso info"><KeyRound size={18} /><span>A senha que você recebeu era temporária. Escolha uma nova, só sua.</span></div>

        <div className="form-grade">
          <Campo rotulo="Nova senha" erro={erroDe("password")}>
            <SenhaInput autoFocus autoComplete="new-password" value={form.password} onChange={(e) => mudar("password", e.target.value)} onBlur={() => tocar("password")} />
            {form.password && (
              <div className="forca"><div className={`forca-barra f${forca}`}><span /><span /><span /><span /></div><small>{FORCA[forca]}</small></div>
            )}
          </Campo>
          <Campo rotulo="Confirmar senha" erro={erroDe("confirmar")}>
            <SenhaInput autoComplete="new-password" value={form.confirmar} onChange={(e) => mudar("confirmar", e.target.value)} onBlur={() => tocar("confirmar")} />
          </Campo>
          <div className="inteiro">
            <Campo rotulo="Nome completo ou razão social" erro={erroDe("nome")}>
              <input autoComplete="name" value={form.nome} onChange={(e) => mudar("nome", e.target.value)} onBlur={() => tocar("nome")} />
            </Campo>
          </div>
          <Campo rotulo="CPF ou CNPJ" erro={erroDe("documento")}>
            <input inputMode="numeric" value={form.documento} onChange={(e) => mudar("documento", mascaraDocumento(e.target.value))} onBlur={() => tocar("documento")} placeholder="000.000.000-00" />
          </Campo>
          <Campo rotulo="Celular / WhatsApp" erro={erroDe("telefone")}>
            <input inputMode="tel" autoComplete="tel" value={form.telefone} onChange={(e) => mudar("telefone", mascaraTelefone(e.target.value))} onBlur={() => tocar("telefone")} placeholder="(84) 99999-1234" />
          </Campo>
        </div>

        <label className="aceite">
          <input type="checkbox" checked={form.aceite} onChange={(e) => { mudar("aceite", e.target.checked); tocar("aceite"); }} />
          <span>Li e aceito os termos de uso e a política de privacidade.</span>
        </label>
        {erroDe("aceite") && <p className="campo-erro" style={{ marginTop: -8 }}>{erroDe("aceite")}</p>}

        <Botao variante="primario" className="btn-grande" carregando={enviando}>Salvar e entrar</Botao>
      </form>
    </LayoutPublico>
  );
}
