export interface ComplaintStepFields {
  category: string;
  title: string;
  description: string;
}

export function getComplaintStepError(
  step: number,
  form: ComplaintStepFields,
): string | null;
