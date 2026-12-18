import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { DOWNLOAD_FILES } from "@/lib/download-files";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function readDownloadFile(file: string) {
  switch (file) {
    case "CRASHRIGHT_AI_Download_Package.zip":
      return readFile(path.join(process.cwd(), "CRASHRIGHT_AI_Download_Package.zip"));
    case "CRASHRIGHT_AI_Pitch_Deck.pptx":
      return readFile(path.join(process.cwd(), "CRASHRIGHT_AI_Pitch_Deck.pptx"));
    case "CRASHRIGHT_AI_Pitch_Deck.pdf":
      return readFile(path.join(process.cwd(), "CRASHRIGHT_AI_Pitch_Deck.pdf"));
    case "CRASHRIGHT_AI_Demo_Male_Indian.mp4":
      return readFile(path.join(process.cwd(), "CRASHRIGHT_AI_Demo_Male_Indian.mp4"));
    case "CRASHRIGHT_AI_Demo_Male_Indian.srt":
      return readFile(path.join(process.cwd(), "CRASHRIGHT_AI_Demo_Male_Indian.srt"));
    case "CRASHRIGHT_AI_Demo.mp4":
      return readFile(path.join(process.cwd(), "CRASHRIGHT_AI_Demo.mp4"));
    case "CRASHRIGHT_AI_Demo.srt":
      return readFile(path.join(process.cwd(), "CRASHRIGHT_AI_Demo.srt"));
    case "CRASHRIGHT_AI_QR_Codes.png":
      return readFile(path.join(process.cwd(), "CRASHRIGHT_AI_QR_Codes.png"));
    case "SUBMISSION.md":
      return readFile(path.join(process.cwd(), "SUBMISSION.md"));
    default:
      return null;
  }
}

export async function GET(_request: Request, context: { params: Promise<{ file: string }> }) {
  const { file } = await context.params;
  const item = DOWNLOAD_FILES.find((candidate) => candidate.file === file);

  if (!item) {
    return NextResponse.json({ error: "Download not found." }, { status: 404 });
  }

  try {
    const data = await readDownloadFile(file);
    if (!data) {
      return NextResponse.json({ error: "Download not found." }, { status: 404 });
    }

    return new Response(new Uint8Array(data), {
      status: 200,
      headers: {
        "Content-Type": item.type,
        "Content-Length": String(data.byteLength),
        "Content-Disposition": `attachment; filename="${item.file}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "Download file is unavailable." }, { status: 404 });
  }
}
