/** The flag of a country, by its ISO code. Windows has none, so `globals.css` brings a font with them. */
export function Flag({ country }: { country: string }) {
  const emoji = String.fromCodePoint(...[...country].map((letter) => 0x1f1a5 + letter.charCodeAt(0)));
  return (
    <span className="bandera" aria-hidden="true">
      {emoji}
    </span>
  );
}
