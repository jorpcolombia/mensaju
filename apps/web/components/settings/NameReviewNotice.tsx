"use client";

import type { NameReview } from "@messages/shared-types";
import { useT } from "../I18n";

/**
 * A name or link that matched a well-known brand or an insult, waiting for the Mensaju team or
 * refused by it. Shown above the forms that ask for one.
 */
export function NameReviewNotice({ review }: { review?: NameReview }) {
  const t = useT();
  if (!review) return null;
  const rejected = review.status === "rejected";
  return (
    <div className="nota" role="status">
      <p>
        <strong>{rejected ? t("No aprobamos el nombre que pediste") : t("Nombre en revisión")}</strong>
      </p>
      {review.name && <p>{t("Nombre: {0}", review.name)}</p>}
      {review.linkName && <p>{t("Enlace: /m/{0}", review.linkName)}</p>}
      <p className="muted">{t("Coincide con: {0}", review.terms.join(", "))}</p>
      <p>
        {rejected
          ? t("Sigues con el nombre y el enlace actuales. Puedes pedir otro.")
          : t(
              "Como coincide con una marca conocida o una palabra ofensiva, lo aprueba el equipo de Mensaju. Mientras tanto sigues con el nombre y el enlace actuales.",
            )}
      </p>
      {review.decisionNote && <p className="muted">{t("Nota de quien lo revisó: {0}", review.decisionNote)}</p>}
    </div>
  );
}
