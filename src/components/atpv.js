// O ATPV-e digital posiciona rótulos e valores em colunas independentes.
export function extrairAtpv(items) {
  const partes = items.filter(i => i.str?.trim()).map(i => ({
    texto: i.str.trim(), x: i.transform[4], y: i.transform[5],
  }));
  const rotulo = (nome, secao) => partes.find(p => p.texto === nome &&
    (!secao || (Math.abs(p.x - secao.x) < 5 && p.y < secao.y && secao.y - p.y < 170)));
  const vendedor = rotulo("IDENTIFICAÇÃO DO VENDEDOR");
  const comprador = rotulo("IDENTIFICAÇÃO DO COMPRADOR");
  if (!vendedor || !comprador) return null;
  const abaixo = (nome, secao) => {
    const r = rotulo(nome, secao);
    if (!r) return [];
    return partes.filter(p => Math.abs(r.x - p.x) < 5 && r.y - p.y > 4 && r.y - p.y < 26)
      .sort((a, b) => b.y - a.y).map(p => p.texto);
  };
  const valor = (nome, secao) => abaixo(nome, secao)[0] || "";
  const numero = (nome, padrao) => {
    const v = valor(nome);
    return padrao.test(v) ? v : "";
  };
  const pessoa = secao => {
    const documento = valor("CPF/CNPJ", secao).replace(/\D/g, "");
    if (![11, 14].includes(documento.length)) return {};
    return { nome: valor("NOME", secao), documento, tipo_pessoa: documento.length === 14 ? "J" : "F" };
  };
  const [rua = "", bairroCep = ""] = abaixo("ENDEREÇO DE DOMICÍLIO OU RESIDÊNCIA", comprador);
  const endereco = rua.match(/^(.+?)[,\s]+(\d+[A-Z]?|S\/?N)$/i);
  const bairro = bairroCep.match(/^(.*?)\s*CEP:\s*(\d{5}-?\d{3})$/i);
  const data = valor("DATA EMISSÃO DO CRV").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const preco = partes.find(p => p.texto.startsWith("Valor declarado na venda:"));
  const reais = preco && partes.find(p => Math.abs(p.y - preco.y) < 3 && p.x > preco.x && /^([\d.]+),\d{2}$/.test(p.texto));
  return {
    placa: numero("PLACA", /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/),
    vendedor: pessoa(vendedor), comprador: pessoa(comprador),
    endereco_comprador: { logradouro: endereco?.[1] || rua, numero: endereco?.[2] || "",
      bairro: bairro?.[1] || "", cep: bairro?.[2].replace(/\D/g, "") || "",
      cidade_nome: valor("MUNICÍPIO DE DOMICÍLIO OU RESIDÊNCIA", comprador) },
    renavam: numero("CÓDIGO RENAVAM", /^\d{9,11}$/), ano_fabricacao: numero("ANO FABRICAÇÃO", /^\d{4}$/),
    ano_modelo: numero("ANO MODELO", /^\d{4}$/), crv_numero: numero("NÚMERO CRV", /^\d{12}$/),
    crv_codigo_seguranca: numero("CÓDIGO DE SEGURANÇA CRV", /^\d{8,20}$/),
    crv_data_emissao: data ? [data[3], data[2], data[1]].join("-") : "",
    venda_valor: reais?.texto.replace(/\./g, "").replace(",", ".") || "",
  };
}

export async function lerAtpv(arquivo) {
  const [pdfjs, worker] = await Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const tarefa = pdfjs.getDocument({ data: await arquivo.arrayBuffer(), isEvalSupported: false });
  try {
    const pdf = await tarefa.promise;
    const pagina = await pdf.getPage(1);
    return extrairAtpv((await pagina.getTextContent()).items);
  } finally {
    await tarefa.destroy();
  }
}

export function completarCampos(atuais, extraidos) {
  const novos = { ...atuais };
  for (const [campo, valor] of Object.entries(extraidos)) {
    if (valor && typeof valor === "object") {
      novos[campo] = completarCampos(atuais[campo], valor);
      if (valor.documento && !atuais[campo].documento) novos[campo].tipo_pessoa = valor.tipo_pessoa;
    } else if (valor && !atuais[campo]) novos[campo] = valor;
  }
  return novos;
}
