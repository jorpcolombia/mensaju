/** Round profile photo, falling back to the first letter of the name. */
export function Avatar({
  name,
  url,
  large,
}: {
  name: string;
  url?: string;
  large?: boolean;
}) {
  const className = large ? "avatar large" : "avatar";
  if (url) return <img className={className} src={url} alt="" />;
  return (
    <span className={className} aria-hidden="true">
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}
