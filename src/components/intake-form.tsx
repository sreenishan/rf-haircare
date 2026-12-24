import { INTAKE_OPTIONS, WOMEN_ONLY } from "@/lib/constants";
import type { IntakeAnswers, Sex } from "@/lib/types";
import { Field, FieldGrid, FormSection, Input, Select, Textarea } from "@/components/ui/field";
import { CheckChips, RadioChips } from "@/components/form-bits";

/** The hair intake questions on the clinic form. The patient app has its own: question-form.tsx. */
export function IntakeFields({ initial, sex }: { initial?: IntakeAnswers; sex: Sex }) {
  const o = INTAKE_OPTIONS;
  return (
    <>
      <FormSection title="Presenting complaint">
        <FieldGrid>
          <Field label="Chief concern" required span={12}>
            <Input name="chiefConcern" required maxLength={300} defaultValue={initial?.chiefConcern} />
          </Field>
          <Field label="Onset" required span={4}>
            <Select name="onset" required defaultValue={initial?.onset ?? ""}>
              <option value="" disabled>Choose</option>
              {o.onset.map((x) => <option key={x}>{x}</option>)}
            </Select>
          </Field>
          <Field label="Duration" required span={4}>
            <Select name="duration" required defaultValue={initial?.duration ?? ""}>
              <option value="" disabled>Choose</option>
              {o.duration.map((x) => <option key={x}>{x}</option>)}
            </Select>
          </Field>
          <Field label="Pattern noticed" span={4}>
            <Select name="pattern" defaultValue={initial?.pattern ?? ""}>
              <option value="">Not answered</option>
              {o.pattern.map((x) => <option key={x}>{x}</option>)}
            </Select>
          </Field>
        </FieldGrid>
      </FormSection>

      <FormSection title="History">
        <div className="space-y-[18px]">
          <Group label="Family history of hair loss">
            <CheckChips name="familyHistory" options={o.familyHistory} selected={initial?.familyHistory} />
          </Group>
          <Group label="Recent fever or illness (last 6 months)">
            <CheckChips name="recentIllness" options={o.recentIllness} selected={initial?.recentIllness} />
          </Group>
          {sex === "F" && (
            <Group label="Childbirth in the last 12 months">
              <RadioChips name="childbirth" selected={initial?.childbirthLast12m} options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]} />
            </Group>
          )}
          <Group label="Crash diet or rapid weight loss">
            <RadioChips name="crashDiet" selected={initial?.crashDiet} options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]} />
          </Group>
          <Group label="Thyroid or PCOS symptoms">
            <CheckChips name="thyroidPcos" options={sex === "F" ? o.thyroidPcos : o.thyroidPcos.filter((x) => !WOMEN_ONLY.includes(x))} selected={initial?.thyroidPcos} />
          </Group>
          <FieldGrid>
            <Field label="Current medicines" span={12}>
              <Input name="medicines" maxLength={500} defaultValue={initial?.medicines} />
            </Field>
          </FieldGrid>
        </div>
      </FormSection>

      <FormSection title="Scalp and hair care">
        <div className="space-y-[18px]">
          <Group label="Scalp symptoms">
            <CheckChips name="scalpSymptoms" options={o.scalpSymptoms} selected={initial?.scalpSymptoms} />
          </Group>
          <Group label="Hair-care habits">
            <CheckChips name="hairCare" options={o.hairCare} selected={initial?.hairCare} />
          </Group>
          <FieldGrid>
            <Field label="Notes" span={12}>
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
