/**
 * Geração do código Pix "copia e cola" (BR Code / EMV).
 *
 * O BR Code é o padrão do Banco Central para QR Codes Pix. Quando o cliente
 * escaneia o QR (ou cola o código no app do banco), o valor e a chave já
 * vêm preenchidos, evitando erro de digitação.
 *
 * Referência: Manual do BR Code (BACEN).
 */

export type PixCodeInput = {
  /** Chave Pix (e-mail, CPF, CNPJ, telefone ou chave aleatória). */
  key: string;
  /** Nome do recebedor (máx. 25 caracteres). */
  merchantName: string;
  /** Cidade do recebedor (máx. 15 caracteres). */
  merchantCity: string;
  /** Valor em centavos. Se omitido/0, o pagador informa o valor. */
  amountCents?: number;
  /** Identificador da transação (máx. 25 caracteres, alfanumérico). */
  txid?: string;
  /** Descrição opcional (máx. 72 caracteres). */
  description?: string;
};

function tlv(id: string, value: string): string {
  const len = value.length.toString().padStart(2, "0");
  return `${id}${len}${value}`;
}

function normalize(s: string, max: number): string {
  // Remove acentos e caracteres fora do permitido pelo padrão EMV.
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 ]/g, "")
    .trim()
    .slice(0, max)
    .toUpperCase();
}

function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if (crc & 0x8000) crc = ((crc << 1) ^ 0x1021) & 0xffff;
      else crc = (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function buildPixCode(input: PixCodeInput): string {
  const key = input.key.trim();
  const name = normalize(input.merchantName || "LOJA", 25) || "LOJA";
  const city = normalize(input.merchantCity || "BRASIL", 15) || "BRASIL";

  // Merchant Account Information (ID 26)
  let mai = tlv("00", "br.gov.bcb.pix");
  mai += tlv("01", key);
  if (input.description) {
    mai += tlv("02", input.description.slice(0, 72));
  }

  let payload = "";
  payload += tlv("00", "01"); // Payload Format Indicator
  // 11 = código estático reutilizável (o mesmo QR pode ser pago por mais de
  // um cliente). 12 seria para cobrança dinâmica de uso único emitida por um
  // PSP — não é o que este gerador faz.
  payload += tlv("01", "11");
  payload += tlv("26", mai);
  payload += tlv("52", "0000"); // Merchant Category Code
  payload += tlv("53", "986"); // Transaction Currency (BRL)
  if (input.amountCents && input.amountCents > 0) {
    payload += tlv("54", (input.amountCents / 100).toFixed(2));
  }
  payload += tlv("58", "BR"); // Country Code
  payload += tlv("59", name); // Merchant Name
  payload += tlv("60", city); // Merchant City

  // Additional Data Field (ID 62) com txid
  const txid = (input.txid || "***").replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
  const adf = tlv("05", txid);
  payload += tlv("62", adf);

  // CRC placeholder
  payload += "6304";
  const crc = crc16(payload);
  payload = payload.slice(0, -4) + tlv("63", crc);

  return payload;
}

export function isPixConfigured(key: string | null | undefined): boolean {
  return !!key && key.trim().length > 0;
}
