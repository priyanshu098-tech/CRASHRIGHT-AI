export const DOWNLOAD_FILES = [
  {
    file: "CRASHRIGHT_AI_Download_Package.zip",
    label: "Complete package",
    detail: "PowerPoint, PDF, both videos, captions, QR sheet, and submission notes",
    type: "application/zip",
  },
  {
    file: "CRASHRIGHT_AI_Pitch_Deck.pptx",
    label: "PowerPoint deck",
    detail: "Editable ten-slide CRASHRIGHT AI pitch deck",
    type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  },
  {
    file: "CRASHRIGHT_AI_Pitch_Deck.pdf",
    label: "PDF deck",
    detail: "Ten-page deck for viewing without PowerPoint",
    type: "application/pdf",
  },
  {
    file: "CRASHRIGHT_AI_Demo_Male_Indian.mp4",
    label: "Male Indian-English video",
    detail: "118.83-second narrated demonstration with synchronized captions",
    type: "video/mp4",
  },
  {
    file: "CRASHRIGHT_AI_Demo_Male_Indian.srt",
    label: "Male-voice captions",
    detail: "SRT captions for the male Indian-English video",
    type: "text/plain",
  },
  {
    file: "CRASHRIGHT_AI_Demo.mp4",
    label: "Original video",
    detail: "Original 119.87-second demonstration, preserved unchanged",
    type: "video/mp4",
  },
  {
    file: "CRASHRIGHT_AI_Demo.srt",
    label: "Original captions",
    detail: "SRT captions for the original video",
    type: "text/plain",
  },
  {
    file: "CRASHRIGHT_AI_QR_Codes.png",
    label: "QR access sheet",
    detail: "Demo, evidence, and repository QR links",
    type: "image/png",
  },
  {
    file: "SUBMISSION.md",
    label: "Submission notes",
    detail: "Scope, disclosures, verification boundaries, and file hashes",
    type: "text/markdown",
  },
] as const;
