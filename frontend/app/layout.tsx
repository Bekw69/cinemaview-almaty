import "@fontsource-variable/manrope";
import "./style.css";
import "./mobile.css";
export const metadata = {
  title: "CinemaView — Movie tickets in Almaty",
  description:
    "Browse movies, check showtimes and preview the view from your seat in 3D.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
