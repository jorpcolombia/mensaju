"use client";

import { useRouter } from "next/navigation";
import { Brand } from "../../components/Brand";
import { CustomerLogin } from "../../components/CustomerLogin";

export default function CustomerLoginPage() {
  const router = useRouter();
  return (
    <div className="umbral">
      <header className="barra">
        <Brand />
      </header>
      <main>
        <CustomerLogin onDone={() => router.push("/c/conversations")}>
          <h1>Entra a tus mensajes</h1>
          <p className="muted">Te enviamos un código a tu teléfono. No necesitas contraseña.</p>
        </CustomerLogin>
      </main>
    </div>
  );
}
