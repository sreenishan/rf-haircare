import { INTAKE_OPTIONS } from "@/lib/constants";
import type { IntakeAnswers, Sex } from "@/lib/types";
import { Field, FieldGrid, FormSection, Input, Select, Textarea } from "@/components/ui/field";
import { CheckChips, RadioChips } from "@/components/form-bits";

/** The hair intake questions, shared by the clinic form and the patient app questionnaire. */
export function IntakeFields({ initial, sex, patientVoice = false }: { initial?: IntakeAnswers; sex: Sex; patientVoice?: boolean }) {
  const o = INTAKE_OPTIONS;
  const you = (clinic: string, patient: string) => (patientVoice ? patient : clinic);
  return (
    <>
      <FormSection title={you("Presenting complaint", "Your hair concern")}>
        <FieldGrid>
          <Field label={you("Chief concern", "What worries you most about your hair?")} required span={12}>
            <Input name="chiefConcern" required maxLength={300} defaultValue={initial?.chiefConcern} />
          </Field>
          <Field label={you("Onset", "How did it start?")} required span={4}>
            <Select name="onset" required defaultValue={initial?.onset ?? ""}>
              <option value="" disabled>Choose</option>
              {o.onset.map((x) => <option key={x}>{x}</option>)}
            </Select>
          </Field>
          <Field label={you("Duration", "For how long?")} required span={4}>
            <Select name="duration" required defaultValue={initial?.duration ?? ""}>
              <option value="" disabled>Choose</option>
              {o.duration.map((x) => <option key={x}>{x}</option>)}
            </Select>
          </Field>
          <Field label={you("Pattern noticed", "Where do you notice it most?")} span={4}>
            <Select name="pattern" defaultValue={initial?.pattern ?? ""}>
              <option value="">Not sure</option>
              {o.pattern.map((x) => <option key={x}>{x}</option>)}
            </Select>
          </Field>
        </FieldGrid>
      </FormSection>

      <FormSection title={you("History", "Your health")}>
        <div className="space-y-[18px]">
          <Group label={you("Family history of hair loss", "Does anyone in your family have hair loss?")}>
            <CheckChips name="familyHistory" options={o.familyHistory} selected={initial?.familyHistory} />
          </Group>
          <Group label={you("Recent fever or illness (last 6 months)", "Any illness in the last 6 months?")}>
            <CheckChips name="recentIllness" options={o.recentIllness} selected={initial?.recentIllness} />
          </Group>
          {sex === "F" && (
            <Group label={you("Childbirth in the last 12 months", "Have you given birth in the last 12 months?")}>
              <RadioChips name="childbirth" selected={initial?.childbirthLast12m ?? "no"} options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]} />
            </Group>
          )}
          <Group label={you("Crash diet or rapid weight loss", "Have you dieted hard or lost weight quickly?")}>
            <RadioChips name="crashDiet" selected={initial?.crashDiet ?? "no"} options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]} />
          </Group>
          <Group label={you("Thyroid or PCOS symptoms", "Any of these?")}>
            <CheckChips name="thyroidPcos" options={sex === "F" ? o.thyroidPcos : o.thyroidPcos.filter((x) => !["Irregular periods", "Acne or facial hair"].includes(x))} selected={initial?.thyroidPcos} />
          </Group>
          <FieldGrid>
            <Field label={you("Current medicines", "Medicines or supplements you take")} span={12}>
              <Input name="medicines" maxLength={500} defaultValue={initial?.medicines} placeholder={patientVoice ? "For example: thyroid tablet, multivitamin" : undefined} />
            </Field>
          </FieldGrid>
        </div>
      </FormSection>

      <FormSection title={you("Scalp and hair care", "Scalp and hair care")}>
        <div className="space-y-[18px]">
          <Group label={you("Scalp symptoms", "Do you have any of these?")}>
            <CheckChips name="scalpSymptoms" options={o.scalpSymptoms} selected={initial?.scalpSymptoms} />
          </Group>
          <Group label={you("Hair-care habits", "Do you use any of these?")}>
            <CheckChips name="hairCare" options={o.hairCare} selected={initial?.hairCare} />
          </Group>
          <FieldGrid>
            <Field label={you("Notes", "Anything else you want your doctor to know?")} span={12}>
              <Textarea name="notes" maxLength={1000} defaultValue={initial?.notes} />
            </Field>
          </FieldGrid>
        </div>
      </FormSection>
    </>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-[8px] text-[12.5px] font-medium text-ink-2">{label}</legend>
      {children}
    </fieldset>
  );
}
