import BuiltOnHedera from "../assets/built-on-hedera.svg";
import NiaLogo from "@assets/nia-logo_1758888783680.png";

export default function Footer() {
  return (
    <footer className="flex justify-center items-center gap-4 py-6 border-t bg-primary text-primary-foreground">
      <img 
        src={NiaLogo}
        alt="Nia Logo"
        className="h-8"
      />
      <img 
        src={BuiltOnHedera}
        alt="An upper case H with a line through the top and the text Built on Hedera"
        className="h-8"
      />
    </footer>
  );
}