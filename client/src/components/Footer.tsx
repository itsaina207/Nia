import BuiltOnHedera from "../assets/built-on-hedera.svg";

export default function Footer() {
  return (
    <footer className="flex justify-center items-center py-6 border-t bg-primary text-primary-foreground">
      <img 
        src={BuiltOnHedera}
        alt="An upper case H with a line through the top and the text Built on Hedera"
        className="h-8"
      />
    </footer>
  );
}