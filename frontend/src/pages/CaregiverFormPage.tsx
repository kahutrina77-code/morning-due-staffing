import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router";
import { createCaregiver, getCaregiver, updateCaregiver } from "../api/caregivers";
import type { Caregiver, CaregiverInput, Credential } from "../api/types";
import { Button, ErrorNote, Field, LinkButton, Select } from "../components/ui";
import { errorText } from "../lib/errors";
import { formatPhone } from "../lib/format";
import { CREDENTIALS } from "../lib/labels";

function CaregiverForm({ existing }: { existing?: Caregiver }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(existing?.full_name ?? "");
  const [phone, setPhone] = useState(existing ? formatPhone(existing.phone) : "");
  const [email, setEmail] = useState(existing?.email ?? "");
  const [city, setCity] = useState(existing?.city ?? "");
  const [credential, setCredential] = useState<Credential>(existing?.credential ?? "CNA");
  const [years, setYears] = useState(String(existing?.experience_years ?? 0));
  const [availability, setAvailability] = useState(existing?.availability ?? "");

  const mutation = useMutation({
    mutationFn: (input: CaregiverInput) =>
      existing ? updateCaregiver(existing.id, input) : createCaregiver(input),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ["caregivers"] });
      navigate(`/caregivers/${saved.id}`, { replace: true });
    },
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate({
      full_name: fullName.trim(),
      phone: phone.trim(),
      email: email.trim() || null,
      city: city.trim(),
      credential,
      experience_years: Number(years) || 0,
      availability: availability.trim() || null,
    });
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">
        {existing ? "Edit caregiver" : "Add caregiver"}
      </h1>

      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <Field
          id="full_name"
          label="Full name"
          autoComplete="off"
          required
          minLength={2}
          maxLength={120}
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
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
          id="city"
          label="City"
          autoComplete="off"
          required
          maxLength={80}
          value={city}
          onChange={(event) => setCity(event.target.value)}
        />
        <Select
          id="credential"
          label="Credential"
          value={credential}
          onChange={(event) => setCredential(event.target.value as Credential)}
        >
          {CREDENTIALS.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </Select>
        <Field
          id="years"
          label="Years of experience"
          type="number"
          inputMode="numeric"
          min={0}
          max={60}
          required
          value={years}
          onChange={(event) => setYears(event.target.value)}
        />
        <Field
          id="availability"
          label="Availability (optional)"
          autoComplete="off"
          maxLength={200}
          placeholder="Nights and weekends"
          value={availability}
          onChange={(event) => setAvailability(event.target.value)}
        />

        {mutation.isError && <ErrorNote>{errorText(mutation.error)}</ErrorNote>}

        <Button type="submit" loading={mutation.isPending}>
          {existing ? "Save changes" : "Add caregiver"}
        </Button>
        <LinkButton
          to={existing ? `/caregivers/${existing.id}` : "/caregivers"}
          variant="secondary"
          fullWidth
        >
          Cancel
        </LinkButton>
      </form>
    </div>
  );
}

export function CaregiverFormPage() {
  const { id } = useParams();

  const caregiver = useQuery({
    queryKey: ["caregivers", "detail", id],
    queryFn: () => getCaregiver(id ?? ""),
    enabled: Boolean(id),
  });

  if (id && caregiver.isPending) {
    return <p className="py-8 text-center text-slate-600">Loading...</p>;
  }
  if (id && caregiver.isError) {
    return <ErrorNote>{errorText(caregiver.error, "Couldn't load this caregiver.")}</ErrorNote>;
  }

  return <CaregiverForm key={id ?? "new"} existing={caregiver.data} />;
}