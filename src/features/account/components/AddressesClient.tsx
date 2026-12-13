"use client";

import { useState } from "react";
import { PageTitle } from "@/components/PageTitle";
import { Cta } from "@/components/ui/cta";
import type { AddressInput } from "../schema";
import { AddressCard } from "./AddressCard";
import { AddressForm } from "./AddressForm";

type Address = {
  id: string;
  firstName: string;
  lastName: string;
  company: string | null;
  street: string;
  apartment: string | null;
  city: string;
  postalCode: string;
  phone: string | null;
  isDefault: boolean;
};

type Props = { addresses: Address[] };

export function AddressesClient({ addresses }: Props) {
  const [editing, setEditing] = useState<(Partial<AddressInput> & { id?: string }) | null>(null);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageTitle size="compact">Adresy dostawy</PageTitle>
        {!editing && <Cta onClick={() => setEditing({})}>+ Dodaj adres</Cta>}
      </div>

      {editing && <AddressForm initial={editing} onDone={() => setEditing(null)} />}

      {addresses.length === 0 && !editing && (
        <p className="text-sm text-muted-foreground">Brak zapisanych adresów.</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {addresses.map((address) => (
          <AddressCard
            key={address.id}
            address={address}
            onEdit={(a) =>
              setEditing({
                id: a.id,
                firstName: a.firstName,
                lastName: a.lastName,
                company: a.company ?? "",
                street: a.street,
                apartment: a.apartment ?? "",
                city: a.city,
                postalCode: a.postalCode,
                phone: a.phone ?? "",
                isDefault: a.isDefault,
              })
            }
          />
        ))}
      </div>
    </div>
  );
}
