export default function Footer() {
  return (
    <div className="flex flex-col items-center justify-between gap-2 text-center md:flex-row">
      <p className="text-sm text-muted-foreground">
        PakHealth AI · Your Health. Your History. Your Future.
      </p>
      <p className="text-xs text-muted-foreground">
        Clinical decision support only. Not a substitute for professional medical care.
      </p>
    </div>
  );
}
