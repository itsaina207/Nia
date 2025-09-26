import NiaLogo from "@assets/nia-logo_1758888783680.png";

export default function Footer() {
  return (
    <footer className="flex justify-center items-center py-6 border-t bg-primary text-primary-foreground">
      <img 
        src={NiaLogo}
        alt="Nia Logo"
        className="h-8"
      />
    </footer>
  );
}