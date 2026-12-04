import { forwardRef, useRef, useState } from "react";
import { completarCampos, lerAtpv } from "./atpv";
import { api } from "../api";
import { Campo } from "./ui";

const UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
const digitos = (valor, limite) => String(valor).replace(/\D/g, "").slice(0, limite);
const mascara = (valor, formato) => {
  const numeros = digitos(valor, (formato.match(/#/g) || []).length);
  let indice = 0;
  let resultado = "";
  for (const caractere of formato) {
    if (indice >= numeros.length) break;
    resultado += caractere === "#" ? numeros[indice++] : caractere;
  }
  return resultado;
};
const exemplosEndereco = { cep: "00000-000", logradouro: "Ex.: Rua das Flores", numero: "Ex.: 123 ou S/N", bairro: "Ex.: Centro", complemento: "Ex.: Apto 201 (opcional)", cidade_nome: "Ex.: Fortaleza", cidade_ibge: "Ex.: 2304400" };
export const novoComunicado = () => ({
  vendedor: { tipo_pessoa: "F", documento: "", nome: "" },
  comprador: { tipo_pessoa: "F", documento: "", nome: "" },
  endereco_comprador: { cep: "", logradouro: "", numero: "", bairro: "", complemento: "", cidade_ibge: "", cidade_nome: "" },
  venda_data: "", venda_valor: "", venda_cidade_ibge: "", comprador_solicitante: false,
  renavam: "", ano_fabricacao: "", ano_modelo: "", crv_numero: "", crv_codigo_seguranca: "", crv_via: 1,
  crv_data_emissao: "", crv_uf: "", arquivos: [],
});
export function validarComunicado(ref) {
  for (const campo of ref.current?.querySelectorAll("input, select") || []) {
    if (!campo.reportValidity()) return false;
  }
  return true;
}

const ComunicadoVenda = forwardRef(function ComunicadoVenda({ dados, onChange, placa, onPlaca }, ref) {
  const [aviso, setAviso] = useState("");
  const [avisoAtpv, setAvisoAtpv] = useState("");
  const placaAtual = useRef(placa);
  placaAtual.current = placa;
  const leituraAtual = useRef(0);
  const consultaCepAtual = useRef(0);
  const dadosAtuais = useRef(dados);
  dadosAtuais.current = dados;
  const alterar = (campo, valor) => onChange((anterior) => ({ ...anterior, [campo]: valor }));
  const grupo = (nome, campo, valor) => onChange((anterior) => ({ ...anterior, [nome]: { ...anterior[nome], [campo]: valor } }));
  const campo = (nome, rotulo, tipo = "text", extra = {}) => (
    <Campo rotulo={rotulo} key={nome}><input name={nome} type={tipo} required value={dados[nome]} onChange={(e) => alterar(nome, extra.inputMode === "numeric" ? digitos(e.target.value, extra.maxLength) : e.target.value)} {...extra} /></Campo>
  );
  const consultarCep = async (valor, { apenasCompletar = false, leitura } = {}) => {
    const cep = valor.replace(/\D/g, "");
    if (cep.length !== 8) return;
    const consulta = ++consultaCepAtual.current;
    const atual = () => consulta === consultaCepAtual.current &&
      (leitura === undefined || leitura === leituraAtual.current);
    setAviso("");
    try {
      const endereco = await api(`/cep/${cep}/`);
      if (!atual()) return;
      onChange((anterior) => anterior.endereco_comprador.cep.replace(/\D/g, "") !== cep ? anterior : ({
        ...anterior, endereco_comprador: apenasCompletar
          ? completarCampos(anterior.endereco_comprador, endereco)
          : { ...anterior.endereco_comprador, ...endereco },
      }));
    } catch {
      if (atual() && dadosAtuais.current.endereco_comprador.cep.replace(/\D/g, "") === cep) {
        setAviso("Não foi possível localizar o CEP. Preencha o endereço e o código IBGE manualmente.");
      }
    }
  };
  const anexar = async (e) => {
    const leitura = ++leituraAtual.current;
    const input = e.target;
    const arquivos = Array.from(input.files || []);
    alterar("arquivos", []);
    setAvisoAtpv("");
    if (arquivos.length > 2 || arquivos.some((a) => !["application/pdf", "image/jpeg", "image/png"].includes(a.type) || a.size > 5 * 1024 * 1024 || !a.size)) {
      input.setCustomValidity("Envie até 2 arquivos PDF, JPG ou PNG, com até 5 MB cada e conteúdo não vazio.");
      input.reportValidity(); return;
    }
    input.setCustomValidity("Aguarde a leitura dos arquivos.");
    try {
      const lidos = await Promise.all(arquivos.map((arquivo) => new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onload = () => resolve({ nome: arquivo.name, mime_type: arquivo.type, base64: leitor.result.split(",")[1] });
        leitor.onerror = reject;
        leitor.readAsDataURL(arquivo);
      })));
      if (leitura !== leituraAtual.current) return;
      alterar("arquivos", lidos);
      const documentos = [];
      for (const arquivo of arquivos.filter(a => a.type === "application/pdf")) {
        const atpv = await lerAtpv(arquivo).catch(() => null);
        if (leitura !== leituraAtual.current) return;
        if (atpv) documentos.push(atpv);
      }
      input.setCustomValidity("");
      if (!arquivos.length) return;
      if (documentos.length !== 1) {
        setAvisoAtpv(documentos.length ? "Há dois ATPV-e nos anexos. Confira os dados manualmente." : "Arquivo anexado. Preencha os dados manualmente.");
        return;
      }
      const { placa: placaPdf, ...extraidos } = documentos[0];
      if (placaAtual.current && placaPdf && placaAtual.current.replace(/[^A-Za-z0-9]/g, "").toUpperCase() !== placaPdf) {
        setAvisoAtpv("A placa do ATPV-e difere da placa informada. Confira o anexo antes de continuar.");
        return;
      }
      if (!placaAtual.current && placaPdf) onPlaca?.(placaPdf);
      onChange(anterior => completarCampos(anterior, extraidos));
      setAvisoAtpv("Dados do ATPV-e importados. Confira os campos e informe a data da compra.");
      const cep = dadosAtuais.current.endereco_comprador.cep || extraidos.endereco_comprador?.cep;
      if (cep && !dadosAtuais.current.endereco_comprador.cidade_ibge) {
        await consultarCep(cep, { apenasCompletar: true, leitura });
      }
    } catch {
      if (leitura !== leituraAtual.current) return;
      input.setCustomValidity("Não foi possível ler o arquivo. Selecione novamente."); input.reportValidity();
    }
  };
  return (
    <fieldset ref={ref} className="comunicado-form">
      <legend>Dados do comunicado de venda</legend>
      <p className="suave">Confira os dados conforme o CRV/ATPV-e antes de confirmar. A conclusão depende do processamento pelo órgão de trânsito.</p>
      <Campo rotulo="CRV/ATPV-e assinado (DUT)" dica="O PDF digital preenche os campos disponíveis. Até 2 arquivos PDF, JPG ou PNG de até 5 MB. O órgão pode exigir estes anexos."><input type="file" multiple accept="application/pdf,image/jpeg,image/png" onChange={anexar} /></Campo>
      {avisoAtpv && <p role="status">{avisoAtpv}</p>}
      {[['vendedor', 'Vendedor'], ['comprador', 'Comprador']].map(([nome, titulo]) => (
        <section key={nome}>
          <h3>{titulo}</h3>
          <div className="form-grade">
            <Campo rotulo="Tipo de pessoa"><select value={dados[nome].tipo_pessoa} onChange={(e) => onChange((anterior) => ({ ...anterior, [nome]: { ...anterior[nome], tipo_pessoa: e.target.value, documento: "" } }))}><option value="F">Pessoa física</option><option value="J">Pessoa jurídica</option></select></Campo>
            <Campo rotulo={dados[nome].tipo_pessoa === "F" ? "CPF" : "CNPJ"}><input required inputMode="numeric" maxLength={dados[nome].tipo_pessoa === "F" ? 14 : 18} placeholder={dados[nome].tipo_pessoa === "F" ? "000.000.000-00" : "00.000.000/0000-00"} pattern={dados[nome].tipo_pessoa === "F" ? "[0-9]{3}\\.[0-9]{3}\\.[0-9]{3}-[0-9]{2}" : "[0-9]{2}\\.[0-9]{3}\\.[0-9]{3}\\/[0-9]{4}-[0-9]{2}"} value={mascara(dados[nome].documento, dados[nome].tipo_pessoa === "F" ? "###.###.###-##" : "##.###.###/####-##")} onChange={(e) => grupo(nome, "documento", digitos(e.target.value, dados[nome].tipo_pessoa === "F" ? 11 : 14))} /></Campo>
            <Campo rotulo="Nome / razão social"><input placeholder={dados[nome].tipo_pessoa === "F" ? "Nome completo conforme o documento" : "Razão social conforme o documento"} required minLength={3} maxLength={120} value={dados[nome].nome} onChange={(e) => grupo(nome, "nome", e.target.value)} /></Campo>
          </div>
        </section>
      ))}
      <h3>Endereço do comprador</h3>
      <div className="form-grade">
      {[["cep", "CEP"], ["logradouro", "Logradouro"], ["numero", "Número"], ["bairro", "Bairro"], ["complemento", "Complemento"], ["cidade_nome", "Cidade"], ["cidade_ibge", "Código IBGE da cidade (7 dígitos)"]].map(([nome, rotulo]) => (
          <Campo rotulo={rotulo} key={nome}><input required={!["complemento", "cidade_nome"].includes(nome)} placeholder={exemplosEndereco[nome]} inputMode={["cep", "cidade_ibge"].includes(nome) ? "numeric" : undefined} value={nome === "cep" ? mascara(dados.endereco_comprador[nome], "#####-###") : dados.endereco_comprador[nome]} pattern={nome === "cidade_ibge" ? "[0-9]{7}" : nome === "cep" ? "[0-9]{5}-[0-9]{3}" : undefined} maxLength={nome === "cep" ? 9 : nome === "numero" ? 10 : nome === "cidade_ibge" ? 7 : 60} onChange={(e) => grupo("endereco_comprador", nome, nome === "cep" ? digitos(e.target.value, 8) : nome === "cidade_ibge" ? digitos(e.target.value, 7) : e.target.value)} onBlur={nome === "cep" ? (e) => consultarCep(e.target.value) : undefined} /></Campo>
        ))}
      </div>
      {aviso && <p role="status">{aviso}</p>}
      <h3>Veículo e CRV</h3>
      <div className="form-grade">
        {campo("renavam", "Renavam", "text", { placeholder: "Ex.: 00123456789", inputMode: "numeric", pattern: "[0-9]{9,11}", maxLength: 11 })}
        {campo("ano_fabricacao", "Ano de fabricação", "number", { placeholder: "Ex.: 2020", min: 1900, max: new Date().getFullYear() })}
        {campo("ano_modelo", "Ano do modelo", "number", { placeholder: "Ex.: 2020", min: 1900, max: new Date().getFullYear() + 1 })}
        {campo("crv_numero", "Número do CRV", "text", { placeholder: "12 dígitos", inputMode: "numeric", pattern: "[0-9]{12}", maxLength: 12 })}
        {campo("crv_codigo_seguranca", "Código de segurança do CRV", "password", { placeholder: "Código impresso no CRV", inputMode: "numeric", autoComplete: "off", minLength: 8, maxLength: 20 })}
        {campo("crv_via", "Via do CRV", "number", { placeholder: "Ex.: 1", min: 1, max: 99 })}
        {campo("crv_data_emissao", "Data de emissão do CRV", "date", { max: new Date().toLocaleDateString("en-CA") })}
        <Campo rotulo="UF de emissão"><select required value={dados.crv_uf} onChange={(e) => alterar("crv_uf", e.target.value)}><option value="">Selecione</option>{UFS.map((uf) => <option key={uf}>{uf}</option>)}</select></Campo>
      </div>
      <h3>Venda</h3>
      <div className="form-grade">
        {campo("venda_data", "Data da compra", "date", { max: new Date().toLocaleDateString("en-CA") })}
        {campo("venda_valor", "Valor da venda (R$)", "number", { placeholder: "Ex.: 45000,00", min: 1, step: "0.01" })}
        <Campo rotulo="Código IBGE da cidade da venda" dica="Deixe vazio para usar a cidade do comprador."><input placeholder="Ex.: 2304400" inputMode="numeric" pattern="[0-9]{7}" maxLength={7} value={dados.venda_cidade_ibge} onChange={(e) => alterar("venda_cidade_ibge", digitos(e.target.value, 7))} /></Campo>
      </div>
      <label className="aceite"><input type="checkbox" checked={dados.comprador_solicitante} onChange={(e) => alterar("comprador_solicitante", e.target.checked)} /><span>O comprador é o solicitante da comunicação.</span></label>

    </fieldset>
  );
});
export default ComunicadoVenda;
