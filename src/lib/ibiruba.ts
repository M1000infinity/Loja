/**
 * Atalhos de endereço de Ibirubá/RS para acelerar o checkout.
 *
 * Fontes consultadas: Prefeitura de Ibirubá (bairros e logradouros),
 * Correios/qualcep (CEPs gerais e distritais) e divisão territorial IBGE.
 * São apenas sugestões: o cliente sempre pode digitar outro endereço.
 */
export type IbirubaRegion = {
  id: string;
  label: string;
  cep: string;
  neighborhoods: string[];
};

export const IBIRUBA_REGIONS: IbirubaRegion[] = [
  {
    id: "sede",
    label: "Ibirubá (bairros)",
    cep: "98200-000",
    neighborhoods: [
      "Centro",
      "Aparecida",
      "Bangu",
      "Chácara",
      "Cidade Nova",
      "Cohabi",
      "Distrito Industrial",
      "Esperança",
      "Floresta",
      "Hermany",
      "Jardim",
      "Odila",
      "Planalto",
      "Pôr-do-Sol",
      "Progresso",
      "Santa Helena",
      "São Jacó",
      "Unida",
    ],
  },
  {
    id: "alfredo-brenner",
    label: "Alfredo Brenner",
    cep: "98210-000",
    neighborhoods: ["Alfredo Brenner", "Centro"],
  },
  {
    id: "santo-antonio",
    label: "Santo Antônio do Bom Retiro",
    cep: "98220-000",
    neighborhoods: ["Santo Antônio do Bom Retiro", "Centro"],
  },
  {
    id: "interior",
    label: "Interior / outra localidade",
    cep: "98200-000",
    neighborhoods: [
      "Interior",
      "Linha 2",
      "Linha 4",
      "Linha 8",
      "Passo Bonito",
      "Pinheiro",
      "Pulador Sul",
      "Rincão Seco",
      "São Lucas",
      "Várzea",
    ],
  },
];

export const IBIRUBA_NEIGHBORHOODS = IBIRUBA_REGIONS.flatMap(
  (region) => region.neighborhoods,
).filter((name, index, all) => all.indexOf(name) === index);

/** Ruas conhecidas por bairro; usadas apenas no autocomplete do campo. */
export const IBIRUBA_STREETS: { name: string; neighborhood: string }[] = [
  { name: "Rua do Comércio", neighborhood: "Centro" },
  { name: "Rua General Osório", neighborhood: "Centro" },
  { name: "Rua Tiradentes", neighborhood: "Centro" },
  { name: "Rua Mauá", neighborhood: "Centro" },
  { name: "Rua Diniz Dias", neighborhood: "Centro" },
  { name: "Avenida Sete de Setembro", neighborhood: "Centro" },
  { name: "Rua Firmino de Paula", neighborhood: "Centro" },
  { name: "Rua Barão do Rio Branco", neighborhood: "Centro" },
  { name: "Rua Dumoncel Filho", neighborhood: "Centro" },
  { name: "Rua Júlio Rosa", neighborhood: "Centro" },
  { name: "Rua Serafim Fagundes", neighborhood: "Centro" },
  { name: "Rua Sergipe", neighborhood: "Centro" },
  { name: "Rua General Câmara", neighborhood: "Centro" },
  { name: "Avenida Getúlio Vargas", neighborhood: "Centro" },
  { name: "Avenida Brasil", neighborhood: "Planalto" },
  { name: "Rua Paulina Streit", neighborhood: "Planalto" },
  { name: "Rua Reinoldo Braatz", neighborhood: "Planalto" },
  { name: "Rua Mérito", neighborhood: "Planalto" },
  { name: "Rua Flores da Cunha", neighborhood: "Planalto" },
  { name: "Rua Henrique Roetger", neighborhood: "Progresso" },
  { name: "Rua Antônio Alfredo", neighborhood: "Progresso" },
  { name: "Rua Porto Alegre", neighborhood: "Jardim" },
  { name: "Rua Campo Mourão", neighborhood: "Jardim" },
  { name: "Rua Ida Berlet", neighborhood: "Jardim" },
  { name: "Rua Jacob Schweig Filho", neighborhood: "Jardim" },
  { name: "Rua Rui Barbosa", neighborhood: "Floresta" },
  { name: "Rua Três de Outubro", neighborhood: "Floresta" },
  { name: "Rua Jacob Luft", neighborhood: "Floresta" },
  { name: "Rua Torres", neighborhood: "Floresta" },
  { name: "Avenida Brasil", neighborhood: "Hermany" },
  { name: "Rua XV de Novembro", neighborhood: "Hermany" },
  { name: "Rua Primo Nicolodi", neighborhood: "Hermany" },
  { name: "Rua Pedro Rebellato", neighborhood: "Esperança" },
  { name: "Rua Nelsi Ribas Fritsch", neighborhood: "Esperança" },
  { name: "Rua Alfredo Jandrey", neighborhood: "Esperança" },
  { name: "Rua Claudino Thiesen", neighborhood: "Bangu" },
  { name: "Rua Castanhal", neighborhood: "Pôr-do-Sol" },
  { name: "Rua Duque de Caxias", neighborhood: "Pôr-do-Sol" },
  { name: "Rua Horizonte", neighborhood: "Pôr-do-Sol" },
  { name: "Rua Osvaldo Cruz", neighborhood: "Odila" },
  { name: "Rua José Bonifácio", neighborhood: "Odila" },
  { name: "Rua João Thiesen", neighborhood: "Santa Helena" },
  { name: "Rua Grejú", neighborhood: "Santa Helena" },
  { name: "Rua Gernot Schmidt", neighborhood: "Santa Helena" },
  { name: "Rua Ido Weisseimer", neighborhood: "Unida" },
  { name: "Rua Gustavo Welzel", neighborhood: "Unida" },
  { name: "Rua Porto Alegre", neighborhood: "São Jacó" },
  { name: "Rua Dr. Vasconcelos Pinto", neighborhood: "São Jacó" },
  { name: "Rua 25 de Julho", neighborhood: "São Jacó" },
  { name: "Rua Arnoldo Wolmeister", neighborhood: "Chácara" },
  { name: "Rua Fiorindo Cervieri", neighborhood: "Chácara" },
  { name: "Rua Salvador Camargo", neighborhood: "Chácara" },
  { name: "Rua General Osório", neighborhood: "Alfredo Brenner" },
  { name: "Avenida das Hortênsias", neighborhood: "Santo Antônio do Bom Retiro" },
];

export const IBIRUBA_REFERENCES = [
  "Próximo à Praça General Osório",
  "Próximo à Prefeitura",
  "Próximo ao IFRS",
  "Próximo ao Hospital de Pronto Socorro",
  "Próximo à Rodoviária",
  "Próximo aos Correios",
  "Próximo ao Clube Comercial",
  "Próximo à Igreja Matriz",
  "Próximo ao mercado",
  "Próximo à escola",
  "Próximo à igreja",
  "Casa de esquina",
  "Em frente à praça",
  "Portão de madeira",
  "Casa com muro",
];

export function regionById(id: string | null | undefined) {
  return IBIRUBA_REGIONS.find((region) => region.id === id) ?? IBIRUBA_REGIONS[0];
}

export function isIbirubaRegionId(id: string) {
  return IBIRUBA_REGIONS.some((region) => region.id === id);
}

export function regionByCep(cep: string) {
  const digits = cep.replace(/\D/g, "");
  return (
    IBIRUBA_REGIONS.find((region) => region.cep.replace(/\D/g, "") === digits) ??
    IBIRUBA_REGIONS[0]
  );
}
