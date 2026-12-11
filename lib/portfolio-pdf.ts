import "server-only";
import PDFDocument from "pdfkit";
import { museumExhibits } from "@/components/museum/content";
import type { Exhibit } from "@/components/museum/layout";
import type { PortfolioContent } from "./portfolio-content";

const burgundy = "#582739";
const gold = "#916B36";
const ink = "#34282A";
const ivory = "#FBF6EB";
const margin = 54;

export function renderPortfolioPdf(content: PortfolioContent) {
  return new Promise<Buffer>((resolve, reject) => {
    const name = content.profile.display_name;
    const exhibits = museumExhibits(content);
    const doc = new PDFDocument({ size: "A4", margin, bufferPages: true,
      info: { Title: name + " | Portfolio", Author: name } });
    const chunks: Buffer[] = [];
    doc.on("data", chunk => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    function ensure(height: number) {
      if (doc.y + height > doc.page.height - margin) doc.addPage();
    }
    function paragraph(value: string, color = ink) {
      if (value) doc.font("Helvetica").fontSize(10.5).fillColor(color).text(value, { lineGap: 3 }).moveDown(.38);
    }
    function heading(value: string) {
      ensure(110);
      const y = doc.y;
      doc.rect(margin, y + 1, doc.page.width - margin * 2, 27).fill(ivory);
      doc.rect(margin, y + 1, 2, 27).fill(gold);
      doc.font("Times-Bold").fontSize(17).fillColor(burgundy).text(value, margin + 10, y + 5);
      doc.x = margin;
      doc.y = y + 37;
    }
    function record(item: Exhibit, showGroup = false) {
      doc.font("Times-Bold").fontSize(13);
      const titleHeight = doc.heightOfString(item.title);
      ensure(titleHeight + 52);
      doc.font("Times-Bold").fontSize(13).fillColor(burgundy).text(item.title).moveDown(.16);
      paragraph([showGroup ? item.group : "", ...(item.facts ?? [])].filter(Boolean).join("  |  "), gold);
      for (const value of new Set([item.summary, item.copy])) if (value) paragraph(value);
      for (const section of item.sections ?? []) {
        if (section.items.length && !(item.room === "technology")) paragraph(section.title + "  " + section.items.join(", "));
      }
      for (const { label, href } of item.links ?? []) {
        if (label === "Résumé" || href.startsWith("/")) continue;
        ensure(21);
        doc.font("Helvetica").fontSize(9.5).fillColor(burgundy).text(
          href.startsWith("mailto:") ? href.slice(7) : label, { link: href, underline: true, lineGap: 2 });
      }
      doc.moveDown(.7);
    }
    function section(label: string, entries: Exhibit[], showGroup = false) {
      if (!entries.length) return;
      heading(label);
      for (const exhibit of entries) record(exhibit, showGroup);
    }
    doc.font("Helvetica-Bold").fontSize(10).fillColor(gold).text("PORTFOLIO", { characterSpacing: 2 });
    doc.moveDown(.45);
    doc.font("Times-Bold").fontSize(35).fillColor(burgundy).text(name).moveDown(.2);
    paragraph(content.profile.headline ?? "");
    paragraph(content.profile.tagline ?? "");
    doc.moveDown(.8);
    const about = exhibits.find(item => item.id === "biography");
    if (about?.copy && about.copy !== content.profile.headline) {
      heading("About Me");
      paragraph(about.copy);
      doc.moveDown(.5);
    } else if (content.profile.headline) {
      heading("About Me");
      paragraph(content.profile.headline);
      doc.moveDown(.5);
    }
    section("Education", exhibits.filter(item => item.id.startsWith("education-")));
    section("Skills and Tools", exhibits.filter(item => item.room === "technology"), true);
    section("Projects", exhibits.filter(item => item.room === "innovation" && !item.experience));
    section("Professional Journey", exhibits.filter(item => item.experience));
    section("Certifications", exhibits.filter(item => item.room === "achievement"), true);
    const writing = exhibits.filter(item => item.room === "literature");
    section("Research", writing.filter(item => item.group !== "Published articles"), true);
    section("Blogs and Articles", writing.filter(item => item.group === "Published articles"));
    const contact = exhibits.find(item => item.id === "contact");
    if (contact?.links?.some(link => link.label !== "Résumé")) {
      section("Contact and Social Links", [{ ...contact, title: "Public contact information", facts: [] }]);
    }

    const { count } = doc.bufferedPageRange();
    for (let i = 0; i < count; i++) {
      doc.switchToPage(i);
      const y = doc.page.height - 42;
      doc.moveTo(margin, y).lineTo(doc.page.width - margin, y).lineWidth(.55).stroke(gold);
      // The footer sits below the body margin without creating a page.
      doc.page.margins.bottom = 0;
      doc.font("Helvetica").fontSize(8).fillColor(gold).text(name + "  |  " + (i + 1) + " / " + count,
        margin, y + 9, { lineBreak: false });
    }
    doc.end();
  });
}
