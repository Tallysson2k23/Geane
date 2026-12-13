export function loginDetails(
  headers: Headers,
  seconds: number,
  hosted: boolean,
) {
  function part(key: string) {
    if (!hosted) return "";
    try {
      return decodeURIComponent(headers.get("x-vercel-ip-" + key) || "")
        .trim()
        .slice(0, 80);
    } catch {
      return "";
    }
  }
  const ua = headers.get("user-agent") || "";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Firefox|FxiOS/.test(ua)
      ? "Firefox"
      : /Chrome|CriOS/.test(ua)
        ? "Chrome"
        : /Safari/.test(ua)
          ? "Safari"
          : "";
  const device = /Android/.test(ua)
    ? "Android"
    : /iPhone|iPad/.test(ua)
      ? "iOS"
      : /Windows/.test(ua)
        ? "Windows"
        : /Macintosh/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "";
  return {
    at: new Date(seconds * 1000).toISOString(),
    location:
      [part("city"), part("country-region"), part("country")]
        .filter(Boolean)
        .join(", ") || "Localização indisponível",
    device:
      [browser, device].filter(Boolean).join(" · ") ||
      "Dispositivo desconhecido",
  };
}
export const dateTime = (date: string) =>
  new Date(date).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "medium",
  });
const calendar = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Sao_Paulo",
});
export const localDay = (date: string) => calendar.format(new Date(date));
