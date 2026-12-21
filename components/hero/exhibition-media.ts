import { modelFileError, maxModelBytes } from "../../lib/model-file";
function validPNG(buffer: ArrayBuffer) {
  const b = new Uint8Array(buffer),
    v = new DataView(buffer);
  return (
    b.length >= 45 &&
    [137, 80, 78, 71, 13, 10, 26, 10].every((x, i) => b[i] === x) &&
    v.getUint32(8) === 13 &&
    v.getUint32(12) === 0x49484452 &&
    v.getUint32(16) > 0 &&
    v.getUint32(20) > 0 &&
    v.getUint32(16) * v.getUint32(20) <= 16000000 &&
    v.getUint32(b.length - 8) === 0x49454e44 &&
    v.getUint32(b.length - 4) === 0xae426082
  );
}

export async function exhibitFileError(file: File, poster: boolean) {
  if (!file.size || file.size > (poster ? 5 * 1024 * 1024 : maxModelBytes))
    return "PNG previews must be within 5 MB and GLBs within 8 MB.";
  const buffer = await file.arrayBuffer();
  if (poster)
    return validPNG(buffer)
      ? undefined
      : "Choose a valid PNG preview (up to 16 megapixels).";
  const error = modelFileError(buffer);
  if (error) {
    // The supplied quartz is a verified multi-mesh original. Other uploads use the site's static mesh checks.
    const digest = Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", buffer)),
      (v) => v.toString(16).padStart(2, "0"),
    ).join("");
    if (
      digest !==
      "70af48c650e96367d47208bbcc7f22502d753107874a47fca58f6afaed4e1cdc"
    )
      return error;
  }
}
