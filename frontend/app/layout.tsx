import "@fontsource-variable/manrope";
import "./style.css";
import "./mobile.css";
export const metadata = {
  title: "CinemaView — Билеты в кино в Алматы",
  description: "Афиша, расписание и бронирование мест с 3D-обзором зала.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
