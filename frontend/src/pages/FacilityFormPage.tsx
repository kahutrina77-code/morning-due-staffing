import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router";
import {
  createFacility,
  getFacility,
  updateFacility,
  type Facility,
  type FacilityInput,
  type FacilityType,
} from "../api/facilities";
import { Button, ErrorNote, Field, LinkButton, Select } from "../components/ui";
import { errorText } from "../lib/errors";
import { formatPhone } from "../lib/format";
import { FACILITY_TYPE_LABELS, FACILITY_TYPES } from "../lib/labels";

function FacilityForm({ existing }: { existing?: Facility }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [name, setName] = useState(existing?.name ?? "");
  const [facilityType, setFacilityType] = useState<FacilityType>(existing?.facility_type ?? "afh");
  const [manager, setManager] = useState(existing?.manager_name ?? "");
  const [phone, setPhone] = useState(existing ? formatPhone(existing.phone) : "");
  const [email, setEmail] = useState(existing?.email ?? "");
  const [address, setAddress] = useState(existing?.address ?? "");
  const [city, setCity] = useState(existing?.city ?? "");

  const mutation = useMutation({
    mutationFn: (input: FacilityInput) =>
      existing ? updateFacility(existing.id, input) : createFacility(input),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ["facilities"] });
      navigate(`/facilities/${saved.id}`, { replace: true });
    },
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate({
      name: name.trim(),
      facility_type: facilityType,
      manager_name: manager.trim(),
      phone: phone.trim(),
      email: email.trim() || null,
      address: address.trim(),
      city: city.trim(),
    });
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">
        {existing ? "Edit facility" : "Add facility"}
      </h1>

      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <Field
          id="name"
          label="Facility name"
          autoComplete="off"
          required
          minLength={2}
          maxLength={160}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Select
          id="facility_type"
          label="Type"
          value={facilityType}
          onChange={(event) => setFacilityType(event.target.value as FacilityType)}
        >
          {FACILITY_TYPES.map((value) => (
            <option key={value} value={value}>
              {FACILITY_TYPE_LABELS[value]}
            </option>
          ))}
        </Select>
        <Field
          id="manager"
          label="Manager"
          autoComplete="off"
          required
          minLength={2}
          maxLength={120}
          value={manager}
          onChange={(event) => setManager(event.target.value)}
        />
        <Field
          id="phone"
          label="Phone"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          required
          placeholder="(425) 555-0123"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
        />
        <Field
          id="email"
          label="Email (optional)"
          type="email"
          inputMode="email"
          autoCapitalize="none"
          autoComplete="off"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Field
          id="address"
          label="Street address"
          autoComplete="off"
          required
          maxLength={255}
          value={address}
          onChange={(event) => setAddress(event.target.value)}
        />
        <Field
          id="city"
          label="City"
          autoComplete="off"
          required
          maxLength={80}
          value={city}
          onChange={(event) => setCity(event.target.value)}
        />

        {mutation.isError && <ErrorNote>{errorText(mutation.error)}</ErrorNote>}

        <Button type="submit" loading={mutation.isPending}>
          {existing ? "Save changes" : "Add facility"}
        </Button>
        <LinkButton
          to={existing ? `/facilities/${existing.id}` : "/facilities"}
          variant="secondary"
          fullWidth
        >
          Cancel
        </LinkButton>
      </form>
    </div>
  );
}

export function FacilityFormPage() {
  const { id } = useParams();

  const facility = useQuery({
    queryKey: ["facilities", "detail", id],
    queryFn: () => getFacility(id ?? ""),
    enabled: Boolean(id),
  });

  if (id && facility.isPending) {
    return <p className="py-8 text-center text-slate-600">Loading...</p>;
  }
  if (id && facility.isError) {
    return <ErrorNote>{errorText(facility.error, "Couldn't load this facility.")}</ErrorNote>;
  }

  return <FacilityForm key={id ?? "new"} existing={facility.data} />;
}