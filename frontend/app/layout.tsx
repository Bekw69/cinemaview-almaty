import "@fontsource-variable/manrope";
import "./style.css";
import "./mobile.css";
import { cookies } from "next/headers";
import { LanguageProvider } from "./language";
import { languageOf, siteMetadata } from "./translations";

async function currentLanguage() {
  return languageOf((await cookies()).get("cv-language")?.value);
}

export async function generateMetadata() {
  return siteMetadata(await currentLanguage());
}

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const language = await currentLanguage();
  return (
    <html lang={language}>
      <body>
        <LanguageProvider initial={language}>{children}</LanguageProvider>
      </body>
    </html>
  );
}
