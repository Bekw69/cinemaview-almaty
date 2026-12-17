"use client";

import { createContext, useContext, useState } from "react";
import { ChevronDown, Globe2 } from "lucide-react";
import {
  film as originalFilm,
  label as originalLabel,
  type Seat,
  type Show,
} from "./model";
import {
  languageOf,
  languages,
  siteMetadata,
  translate,
  type Language,
} from "./translations";

const LanguageContext = createContext<{
  language: Language;
  change: (value: Language) => void;
} | null>(null);

export function LanguageProvider({
  initial,
  children,
}: {
  initial: Language;
  children: React.ReactNode;
}) {
  const [language, setLanguage] = useState(initial);
  function change(next: Language) {
    setLanguage(next);
    document.cookie =
      "cv-language=" + next + "; Path=/; Max-Age=31536000; SameSite=Lax";
    document.documentElement.lang = next;
    const metadata = siteMetadata(next);
    document.title = metadata.title;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", metadata.description);
  }
  return (
    <LanguageContext.Provider value={{ language, change }}>
      {children}
    </LanguageContext.Provider>
  );
}

function formatters(language: Language) {
  const locale = { en: "en-GB", ru: "ru-RU", kk: "kk-KZ" }[language];
  const t = (text: string) => translate(language, text);
  const date = (options: Intl.DateTimeFormatOptions) => {
    const format = new Intl.DateTimeFormat(locale, {
      timeZone: "Asia/Almaty",
      ...options,
    });
    return (show: Show) => format.format(new Date(show.startsAt));
  };
  const price = new Intl.NumberFormat(locale);
  function savedLabel(text: string) {
    const seat = /^Row (\d+) · Seat (\d+)$/.exec(text);
    if (!seat || language === "en") return text;
    return language === "ru"
      ? "Ряд " + seat[1] + " · Место " + seat[2]
      : seat[1] + "-қатар · " + seat[2] + "-орын";
  }
  return {
    t,
    savedLabel,
    label: (s: Seat) => savedLabel(originalLabel(s)),
    day: date({ day: "numeric", month: "long" }),
    weekday: date({ weekday: "short" }),
    time: date({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
    hallName: (s: Show) =>
      language === "en"
        ? s.hallName
        : s.hallName.replace(
            /^Hall (\d+)$/,
            language === "ru" ? "Зал $1" : "$1-зал",
          ),
    money: (n: number) => price.format(n) + " ₸",
    duration: (s: Show) => {
      const hours = Math.floor(s.durationMinutes / 60),
        minutes = s.durationMinutes % 60;
      if (language === "en") return hours + "h " + minutes + "m";
      return hours + (language === "ru" ? " ч " : " сағ ") + minutes + " мин";
    },
    film: (s: Show) => {
      const data = originalFilm(s);
      return {
        ...data,
        title: t(data.title),
        description: t(data.description),
        genre: t(data.genre),
        extra: t(data.extra),
      };
    },
  };
}
const formats = {
  en: formatters("en"),
  ru: formatters("ru"),
  kk: formatters("kk"),
};

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("LanguageProvider is missing");
  return { ...ctx, ...formats[ctx.language] };
}

export function LanguagePicker() {
  const { language, change, t } = useLanguage();
  return (
    <label className="languagePicker">
      <Globe2 size={16} aria-hidden />
      <span aria-hidden>
        {language === "kk" ? "ҚАЗ" : language.toUpperCase()}
      </span>
      <ChevronDown size={14} aria-hidden />
      <select
        aria-label={t("Language")}
        value={language}
        onChange={(e) => change(languageOf(e.target.value))}
      >
        {Object.entries(languages).map(([code, name]) => (
          <option key={code} value={code} lang={code}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
