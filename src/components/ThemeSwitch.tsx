"use client";

import { useSyncExternalStore } from "react";
import { isTheme, nextTheme, themeCookieName, type Theme } from "@/lib/theme";
import { MoonIcon, SunIcon } from "./icons";

const darkQuery = "(prefers-color-scheme: dark)";
let choice: Theme | null | undefined;

function systemTheme() {
  return window.matchMedia(darkQuery).matches ? "dark" : "light";
}

function visibleTheme() {
  const theme = document.documentElement.dataset.theme;
  return isTheme(theme) ? theme : systemTheme();
}

function applyChoice() {
  const { dataset } = document.documentElement;
  if (choice === null) delete dataset.theme;
  else if (choice && dataset.theme !== choice) dataset.theme = choice;
}

function subscribe(notify: () => void) {
  const media = window.matchMedia(darkQuery);
  media.addEventListener("change", notify);
  const observer = new MutationObserver(() => {
    // A stale server render must not overwrite a choice made in this document.
    applyChoice();
    notify();
  });
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => {
    media.removeEventListener("change", notify);
    observer.disconnect();
  };
}

function toggleTheme() {
  choice = nextTheme(visibleTheme(), systemTheme());
  applyChoice();
  const secure = location.protocol === "https:" ? "; Secure" : "";
  try {
    document.cookie = `${themeCookieName}=${choice ?? ""}; Path=/; Max-Age=${choice ? 31536000 : 0}; SameSite=Lax${secure}`;
  } catch {
    // The visual choice still works when cookies are blocked.
  }
}

export function ThemeSwitch({ label }: { label: string }) {
  const theme = useSyncExternalStore(subscribe, visibleTheme, () => "light");

  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={theme === "dark"}
      onClick={toggleTheme}
      className="theme-switch focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <SunIcon />
      <MoonIcon />
    </button>
  );
}
