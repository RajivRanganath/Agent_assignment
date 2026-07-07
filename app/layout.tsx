import "./globals.css";
import "./extras.css";
export const metadata = { title: "Agent Console", description: "Resilient realtime AI agent console" };
export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
