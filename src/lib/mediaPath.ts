/**
 * Imagens e vídeos do admin só podem vir do upload do próprio site.
 * Links externos não são aceitos: o arquivo precisa existir na tabela `media`.
 */
export function isUploadedMediaPath(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^\/api\/media\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value.trim(),
    )
  );
}

/** Mantém somente caminhos de mídia enviada pelo admin. */
export function onlyUploadedMedia(values: unknown): string[] {
  const list = Array.isArray(values)
    ? values
    : String(values ?? "").split("\n");
  return [
    ...new Set(
      list
        .map((v) => String(v).trim())
        .filter((v) => isUploadedMediaPath(v)),
    ),
  ];
}
