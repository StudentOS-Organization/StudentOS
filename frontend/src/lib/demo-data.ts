/**
 * SAMPLE DATA ONLY. Invented for the Phase 1B interface preview.
 * Nothing here is real college information, and nothing is saved.
 * A later phase replaces this file with API calls.
 */

export type SavedItem = {
  id: string;
  title: string;
  type: "Text" | "Image" | "PDF" | "Word" | "PowerPoint";
  added: string;
};

export type OfficialUpdate = {
  id: string;
  title: string;
  summary: string;
  department: Department;
  published: string;
};

export type Deadline = {
  id: string;
  title: string;
  due: string;
  from: string;
};

export const DEPARTMENTS = [
  "Office",
  "Scholarship",
  "Placement",
  "Library",
  "Bus/Transport",
  "Sports",
] as const;

export type Department = (typeof DEPARTMENTS)[number];

export const SAVED_ITEMS: SavedItem[] = [
  { id: "s1", title: "Sample: lab submission instructions", type: "Text", added: "Today" },
  { id: "s2", title: "Sample: timetable screenshot", type: "Image", added: "Yesterday" },
  { id: "s3", title: "Sample: unit 2 notes", type: "PDF", added: "3 days ago" },
  { id: "s4", title: "Sample: seminar slides", type: "PowerPoint", added: "Last week" },
];

export const OFFICIAL_UPDATES: OfficialUpdate[] = [
  {
    id: "o1",
    title: "Sample: scholarship form window",
    summary: "An example of how a department notice will appear.",
    department: "Scholarship",
    published: "Today",
  },
  {
    id: "o2",
    title: "Sample: library book return reminder",
    summary: "Placeholder text for a published library update.",
    department: "Library",
    published: "2 days ago",
  },
  {
    id: "o3",
    title: "Sample: revised bus timings",
    summary: "Placeholder text. Real timings will come from the Bus/Transport department.",
    department: "Bus/Transport",
    published: "Last week",
  },
];

export const PRIVATE_DEADLINES: Deadline[] = [
  { id: "p1", title: "Sample: finish lab record", due: "Due in 2 days", from: "Added by you" },
  { id: "p2", title: "Sample: prepare seminar talk", due: "Due in 6 days", from: "From a saved item" },
];

export const OFFICIAL_DEADLINES: Deadline[] = [
  { id: "d1", title: "Sample: scholarship form submission", due: "Due in 4 days", from: "Scholarship" },
  { id: "d2", title: "Sample: placement registration", due: "Due in 9 days", from: "Placement" },
];
