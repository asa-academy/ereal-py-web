// Subida de archivos desde la intranet al propio servidor (misma función que usaba Vercel).
export function upload(name, file, o = {}) {
  return new Promise((ok, no) => {
    const x = new XMLHttpRequest();
    x.open("POST", "/api/subir?nombre=" + encodeURIComponent(name));
    x.setRequestHeader("authorization", "Bearer " + (o.clientPayload || ""));
    x.setRequestHeader("content-type", "application/octet-stream");
    x.upload.onprogress = (e) => e.lengthComputable && o.onUploadProgress && o.onUploadProgress({ loaded: e.loaded, total: e.total, percentage: (e.loaded / e.total) * 100 });
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch {} x.status === 200 && j.url ? ok(j) : no(new Error(j.error || "No se pudo subir el archivo (" + x.status + ")")); };
    x.onerror = () => no(new Error("Se cortó la conexión al subir el archivo"));
    x.send(file);
  });
}
