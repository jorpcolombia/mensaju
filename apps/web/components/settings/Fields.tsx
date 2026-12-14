import type { ReactNode } from "react";

/** A table that explains names used in the API. */
export function Fields({ title, rows }: { title: string; rows: [name: string, text: ReactNode][] }) {
  return (
    <div className="tabla">
      <table>
        <thead>
          <tr>
            <th>{title}</th>
            <th>Qué es</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, text]) => (
            <tr key={name}>
              <td>
                <code>{name}</code>
              </td>
              <td>{text}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
