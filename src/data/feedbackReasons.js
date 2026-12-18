// Reason codes accepted by PUT /student/lessons/{id}/feedback, with the labels students and admins see.
export const FEEDBACK_REASONS = [
  ['TOO_FAST', 'Too fast'],
  ['VIDEO_UNCLEAR', 'Video unclear'],
  ['NOTES_CONFUSING', 'Notes confusing'],
  ['TOO_DIFFICULT', 'Too difficult'],
  ['OTHER', 'Something else'],
]

export const reasonLabel = (code) => FEEDBACK_REASONS.find(([value]) => value === code)?.[1] ?? code
