import "./style.css";
export const metadata = {
  title: "Geane Pinheiro Imóveis | Gestão Imobiliária",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
