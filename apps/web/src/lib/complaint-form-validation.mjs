export function getComplaintStepError(step, form) {
  if (step !== 1) return null;
  if (!form.category) return "Choose a complaint category to continue.";
  if (form.title.trim().length < 5) {
    return "The subject must be at least 5 characters.";
  }
  if (form.description.trim().length < 30) {
    return "Please provide at least 30 characters describing the complaint.";
  }
  return null;
}
