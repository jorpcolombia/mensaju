"use client";

import { useRouter } from "next/navigation";
import { CustomerLogin } from "../../../components/CustomerLogin";
import { useInbox } from "../../../components/StaffInbox";

/** A signed-in user confirms their phone here, beside their inbox, to see what organizations write to it. */
export default function ConfirmPhonePage() {
  const router = useRouter();
  const { reloadCustomer } = useInbox();
  return (
    <div className="umbral en-lienzo">
      <div className="tarjeta-acceso">
        <CustomerLogin
          confirmPhone
          onDone={() => {
            reloadCustomer();
            router.replace("/conversations");
          }}
        >
          {null}
        </CustomerLogin>
      </div>
    </div>
  );
}
