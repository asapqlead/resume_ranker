import pdfMake from "pdfmake/build/pdfmake";
import fonts from "pdfmake/build/vfs_fonts";
import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
import { categories, extremes, type RecordData } from "./api";

pdfMake.addVirtualFileSystem(fonts);
const purple = "#5145df";
const muted = "#535e75";
const heading = (text: string): Content => ({
  text,
  bold: true,
  fontSize: 13,
  margin: [0, 16, 0, 5],
});
export function pdf(rows: RecordData[]) {
  const content: Content[] = [];
  if (rows.length > 1) {
    content.push(
      { text: "Resume comparison", fontSize: 25, bold: true },
      {
        text: rows.length + " documents  /  Ranked by overall score",
        color: muted,
        margin: [0, 6, 0, 20],
      },
      {
        layout: "lightHorizontalLines",
        table: {
          headerRows: 1,
          widths: [38, "*", 65],
          body: [
            ["Rank", "Document", "Score"].map((text) => ({
              text,
              bold: true,
              color: purple,
            })),
            ...rows.map((r, i) => [
              String(i + 1),
              r.filename + (r.imported ? " (imported)" : ""),
              String(r.overall_score),
            ]),
          ],
        },
      },
    );
  }
  rows.forEach((r, i) => {
    content.push(
      {
        text: rows.length > 1 ? "REPORT  /  " + (i + 1) : "RESUME REPORT",
        pageBreak: rows.length > 1 ? "before" : undefined,
        color: purple,
        bold: true,
        characterSpacing: 1.5,
      },
      { text: r.filename, fontSize: 21, bold: true, margin: [0, 6, 0, 3] },
      {
        text:
          new Date(r.analysis_date).toLocaleString() +
          "  /  " +
          r.model +
          (r.imported ? "  /  Imported" : ""),
        color: muted,
        fontSize: 10,
      },
      {
        text: "Overall score   " + r.overall_score + " / 100",
        fontSize: 18,
        bold: true,
        color: purple,
        margin: [0, 20, 0, 14],
      },
    );
    for (const { label, value } of categories(r)) {
      content.push({
        columns: [
          { text: label, width: 130 },
          {
            width: 290,
            margin: [0, 4, 0, 0],
            canvas: [
              { type: "rect", x: 0, y: 0, w: 285, h: 7, color: "#ebeafa" },
              {
                type: "rect",
                x: 0,
                y: 0,
                w: (285 * value) / 100,
                h: 7,
                color: purple,
              },
            ],
          },
          { text: String(value), alignment: "right", bold: true },
        ],
        margin: [0, 0, 0, 6],
      });
    }
    content.push({
      text: extremes(r),
      color: muted,
      fontSize: 10,
      margin: [0, 6, 0, 0],
    });
    if (r.skills.length)
      content.push(heading("Extracted skills"), {
        text: r.skills.join("  ·  "),
      });
    content.push(heading("Feedback"), { text: r.feedback });
    if (r.suggestions.length)
      content.push(heading("Suggestions"), {
        ul: r.suggestions.map((text) => ({ text, margin: [0, 0, 0, 4] })),
      });
  });
  const doc: TDocumentDefinitions = {
    pageSize: "A4",
    pageMargins: [48, 75, 48, 62],
    defaultStyle: { fontSize: 11, lineHeight: 1.25, color: "#17233b" },
    header: {
      text: "SmartRecruit",
      margin: [48, 28, 0, 0],
      bold: true,
      color: purple,
      fontSize: 14,
    },
    footer: (page, count) => ({
      margin: [48, 14, 48, 0],
      fontSize: 9,
      color: muted,
      columns: [
        {
          text: "Scores describe resume quality only. Hiring decisions require human review.",
        },
        { text: page + " / " + count, width: 60, alignment: "right" },
      ],
    }),
    content,
  };
  return pdfMake.createPdf(doc).getBlob();
}
