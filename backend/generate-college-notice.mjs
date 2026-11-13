import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function generateCollegeNoticePdf() {
  const assetsDir = path.join(__dirname, 'test-assets');
  if (!fs.existsSync(assetsDir)) {
    fs.mkdirSync(assetsDir, { recursive: true });
  }

  const pdfDoc = await PDFDocument.create();
  const timesBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const timesRoman = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const timesItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);

  const page = pdfDoc.addPage([595, 842]); // Standard A4 (595 x 842 pt)
  const { width, height } = page.getSize();

  let y = height - 60;

  // Header Banner
  page.drawText('METROPOLITAN INSTITUTE OF TECHNOLOGY & SCIENCE', {
    x: 75,
    y,
    size: 15,
    font: timesBold,
    color: rgb(0.08, 0.18, 0.38),
  });
  y -= 18;

  page.drawText('AFFILIATED TO STATE TECHNOLOGICAL UNIVERSITY • ACCREDITED GRADE A+', {
    x: 105,
    y,
    size: 8.5,
    font: timesRoman,
    color: rgb(0.35, 0.35, 0.35),
  });
  y -= 12;

  page.drawText('Campus Road, Sector 4, Academic Block A • Website: www.mits.ac.in', {
    x: 130,
    y,
    size: 8,
    font: timesItalic,
    color: rgb(0.45, 0.45, 0.45),
  });
  y -= 20;

  // Divider line
  page.drawLine({
    start: { x: 50, y },
    end: { x: width - 50, y },
    thickness: 1.5,
    color: rgb(0.08, 0.18, 0.38),
  });
  y -= 25;

  // Notice Heading
  page.drawText('OFFICIAL CIRCULAR / ACADEMIC NOTICE', {
    x: 165,
    y,
    size: 13,
    font: timesBold,
    color: rgb(0.8, 0.1, 0.1),
  });
  y -= 25;

  // Ref & Date
  page.drawText('Notice Ref: MITS/COE/2026/F-104', {
    x: 50,
    y,
    size: 9.5,
    font: timesBold,
    color: rgb(0.2, 0.2, 0.2),
  });

  page.drawText('Date of Issue: November 4, 2026', {
    x: width - 200,
    y,
    size: 9.5,
    font: timesBold,
    color: rgb(0.2, 0.2, 0.2),
  });
  y -= 25;

  // Subject
  page.drawText('Subject: Fall 2026 End-Semester Theory & Practical Examination Schedule', {
    x: 50,
    y,
    size: 10.5,
    font: timesBold,
    color: rgb(0.1, 0.1, 0.1),
  });
  y -= 20;

  // Paragraph 1
  const bodyText1 =
    'This is an official notice to all undergraduate (B.Tech) and postgraduate (M.Tech, M.S.) students enrolled in the Fall Semester 2026. The Controller of Examinations has scheduled the final comprehensive examination session to commence in accordance with the university academic calendar.';

  page.drawText(bodyText1, {
    x: 50,
    y,
    size: 9.5,
    font: timesRoman,
    lineHeight: 14,
    maxWidth: width - 100,
    color: rgb(0.1, 0.1, 0.1),
  });
  y -= 45;

  // Section 1: Important Milestones
  page.drawText('1. SCHEDULE OF CRITICAL MILESTONES', {
    x: 50,
    y,
    size: 10.5,
    font: timesBold,
    color: rgb(0.08, 0.18, 0.38),
  });
  y -= 16;

  const milestones = [
    '• Online Examination Form Submission Deadline: November 18, 2026 (5:00 PM)',
    '• Hall Ticket / Admit Card Release on ERP Portal: November 22, 2026',
    '• End-Semester Written Theory Examinations: December 1, 2026 - December 15, 2026',
    '• Departmental Practical Labs & Project Vivas: December 17, 2026 - December 22, 2026',
    '• Declaration of Provisional Results: January 10, 2027',
  ];

  for (const item of milestones) {
    page.drawText(item, {
      x: 60,
      y,
      size: 9.2,
      font: timesRoman,
      color: rgb(0.15, 0.15, 0.15),
    });
    y -= 16;
  }
  y -= 10;

  // Section 2: Mandatory Examination Hall Regulations
  page.drawText('2. EXAMINATION HALL MANDATES & PROTOCOLS', {
    x: 50,
    y,
    size: 10.5,
    font: timesBold,
    color: rgb(0.08, 0.18, 0.38),
  });
  y -= 16;

  const rules = [
    'a) Identification: Every candidate must carry their valid University ID and printed Admit Card.',
    'b) Reporting Time: Candidates must report to their assigned hall 20 minutes prior to exam commencement.',
    'c) Prohibited Devices: Mobile phones, smartwatches, programmable calculators, and unauthorized papers are strictly banned. Violation incurs immediate disciplinary action under Malpractice Regulation 4.2.',
    'd) Attendance Requirement: Students with less than 75% overall lecture attendance are barred from sitting for examinations unless condonation has been sanctioned by the Academic Dean.',
  ];

  for (const rule of rules) {
    page.drawText(rule, {
      x: 60,
      y,
      size: 9,
      font: timesRoman,
      lineHeight: 13,
      maxWidth: width - 120,
      color: rgb(0.15, 0.15, 0.15),
    });
    y -= 32;
  }
  y -= 15;

  // Signatures
  page.drawText('Prof. Dr. Raymond Vance', {
    x: 50,
    y,
    size: 10,
    font: timesBold,
    color: rgb(0.1, 0.1, 0.1),
  });
  page.drawText('Prof. Elena Rostova', {
    x: width - 180,
    y,
    size: 10,
    font: timesBold,
    color: rgb(0.1, 0.1, 0.1),
  });
  y -= 14;

  page.drawText('Dean of Academic Affairs', {
    x: 50,
    y,
    size: 9,
    font: timesRoman,
    color: rgb(0.4, 0.4, 0.4),
  });
  page.drawText('Controller of Examinations', {
    x: width - 180,
    y,
    size: 9,
    font: timesRoman,
    color: rgb(0.4, 0.4, 0.4),
  });
  y -= 25;

  // Copy to:
  page.drawText('Copy to: 1. Hon. Vice Chancellor Office; 2. All Department Heads (CSE, ECE, ME, MATH); 3. University Notice Boards & Website', {
    x: 50,
    y,
    size: 7.5,
    font: timesItalic,
    color: rgb(0.4, 0.4, 0.4),
  });

  const pdfBytes = await pdfDoc.save();
  const targetPath = path.join(assetsDir, 'College_Notice_Exam_Schedule.pdf');
  fs.writeFileSync(targetPath, Buffer.from(pdfBytes));
  console.log(`Generated official college notice PDF at: ${targetPath} (${pdfBytes.length} bytes)`);

  // Also create a corrupted PDF file for error testing
  const corruptedPath = path.join(assetsDir, 'Corrupted_Test_File.pdf');
  fs.writeFileSync(corruptedPath, Buffer.from('%PDF-1.4\n%Malformed binary trash bytes without catalog or cross-reference stream\x00\xff\xfe\xca\xfe\xba\xbe'));
  console.log(`Generated corrupted test PDF at: ${corruptedPath}`);

  // Also create an empty PDF file (0 bytes) for error testing
  const emptyPath = path.join(assetsDir, 'Empty_Test_File.pdf');
  fs.writeFileSync(emptyPath, Buffer.alloc(0));
  console.log(`Generated empty test file at: ${emptyPath}`);
}

generateCollegeNoticePdf().catch(console.error);

