export function pdfFiles(files) {
  return files
    .map((file, index) => ({ ...file, index }))
    .filter((f) => f.fileId && /\.pdf$/i.test(f.name.trim()))
    .sort((a, b) => Number(b.kind === "goc") - Number(a.kind === "goc"));
}
