/**
 * =============================================================================
 * STUDENTOS FRONTEND ACADEMIC BRANCHES CONFIGURATION
 * =============================================================================
 *
 * Configurable list of academic disciplines / branches for the Student Registration form.
 *
 * The institution offers ONLY the following 4 academic programs:
 * 1. Civil Engineering
 * 2. Computer Science & Engineering
 * 3. Computer Science & Engineering (Data Science)
 * 4. Electrical Engineering
 *
 * These options correspond to student degree programs and are completely distinct
 * from administrative service departments (Scholarship, Sports, Placement, Transport, etc.).
 *
 * This configuration acts as a reliable client-side default and synchronizes with
 * the backend via `GET /api/academic-branches`.
 */

export const DEFAULT_ACADEMIC_BRANCHES = [
  {
    code: 'CIVIL',
    name: 'Civil Engineering',
    category: 'Engineering & Technology',
  },
  {
    code: 'CSE',
    name: 'Computer Science & Engineering',
    category: 'Engineering & Technology',
  },
  {
    code: 'CSE_DS',
    name: 'Computer Science & Engineering (Data Science)',
    category: 'Engineering & Technology',
  },
  {
    code: 'ELECTRICAL',
    name: 'Electrical Engineering',
    category: 'Engineering & Technology',
  },
];

export default DEFAULT_ACADEMIC_BRANCHES;
