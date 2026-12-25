export const themeCookieName = "theme";
export type Theme = "light" | "dark";

export function isTheme(value: string | undefined): value is Theme {
  return value === "light" || value === "dark";
}

export function nextTheme(visible: Theme, system: Theme): Theme | null {
  const next = visible === "light" ? "dark" : "light";
  return next === system ? null : next;
}
