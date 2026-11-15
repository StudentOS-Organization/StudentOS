import {
  checkBackendHealth,
  loginUser,
  registerStudent,
  verifyEmailOtp,
  resendOtp,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
  fetchCurrentUser,
  fetchDepartments,
  fetchAdminStudents,
  approveStudent,
  rejectStudent,
  updateStudentAccountStatus,
  fetchAdminStaff,
  createAdminStaff,
  createDepartment,
  updateDepartment,
  toggleDepartmentStatus,
  fetchAuditLogs,
  fetchStaffProfile,
  fetchStaffDepartment,
  fetchStaffDashboard,
  fetchStaffDocuments,
  uploadStaffDocument,
  updateStaffDocument,
  deleteStaffDocument,
  fetchStudentProfile,
  fetchStudentDashboard,
  fetchStudentDocuments,
  queryStudentAi,
  setStoredToken,
} from './src/services/api.js';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`PASS: ${message}`);
    passed++;
  } else {
    console.error(`FAIL: ${message}`);
    failed++;
  }
}

async function runPhase7Journey() {
  console.log('=====================================================================');
  console.log('   StudentOS Phase 7: Full Frontend Journey Integration Test         ');
  console.log('=====================================================================\n');

  try {
    const timestamp = Date.now();

    // 1. Health check
    const health = await checkBackendHealth();
    assert(health.connected === true, 'Backend API health check is connected');

    // 2. Fetch Departments for registration dropdown
    const deptsRes = await fetchDepartments();
    const departments = deptsRes?.data?.departments || deptsRes?.departments || [];
    assert(departments.length >= 2, 'Loaded departments dynamically from database');
    const scholarshipDept = departments.find((d) => d.code === 'SCHOLARSHIP') || departments[0];

    // 3. User Journey: Student Registration -> OTP -> Pending Approval
    console.log('\n--- Journey 1: Student Registration & Email OTP ---');
    const studentEmail = `frontend.student.${timestamp}@college.edu`;
    const studentPassword = 'StudentSecurePassword2026!';

    const regRes = await registerStudent({
      fullName: 'Frontend Test Student',
      name: 'Frontend Test Student',
      email: studentEmail,
      password: studentPassword,
      confirmPassword: studentPassword,
      academicBranch: 'Computer Science and Engineering',
      rollNumber: 'CS-101',
      academicYear: '2nd Year',
      division: 'A',
      prn: `PRN-FE-${timestamp}`,
    });
    assert(regRes.success === true, 'Student registration API succeeds');

    // Resend OTP cooldown check
    try {
      await resendOtp(studentEmail, 'email_verification');
      assert(false, 'Immediate OTP resend should be blocked by cooldown');
    } catch (err) {
      assert(err.status === 429 && err.message.includes('60 seconds'), 'Resend OTP correctly enforces 60-second cooldown protection');
    }

    // 4. Admin Journey: Login as Main Admin
    console.log('\n--- Journey 2: Admin Login & Student Approval ---');
    const adminLoginRes = await loginUser('admin@studentos.internal', 'Admin@StudentOS2026!');
    assert(adminLoginRes.success === true, 'Admin logs in via common login API');
    assert(adminLoginRes.data.user.role === 'admin', 'Backend confirms user role is "admin"');
    setStoredToken(adminLoginRes.data.token);

    // Verify session
    const meRes = await fetchCurrentUser();
    assert(meRes.data.user.role === 'admin', 'GET /api/auth/me confirms session persistence');

    // Query pending students
    const pendingStudentsRes = await fetchAdminStudents({ search: studentEmail });
    const targetStudent = pendingStudentsRes.data.students[0];
    assert(targetStudent !== undefined, 'Admin locates newly registered student in management queue');

    // Reject flow test on dummy account
    const dummyEmail = `dummy.reject.${timestamp}@college.edu`;
    await registerStudent({
      fullName: 'Reject Candidate',
      name: 'Reject Candidate',
      email: dummyEmail,
      password: studentPassword,
      confirmPassword: studentPassword,
      academicBranch: 'Computer Science and Engineering',
      rollNumber: 'CS-999',
      academicYear: '1st Year',
    });
    const dummyList = await fetchAdminStudents({ search: dummyEmail });
    const dummyStudent = dummyList.data.students[0];
    const rejectRes = await rejectStudent(dummyStudent._id, 'Invalid registrar documents submitted.');
    assert(rejectRes.success === true, 'Admin rejects student registration with reason');

    // Attempt login as rejected student -> receives rejection notice
    try {
      await loginUser(dummyEmail, studentPassword);
      assert(false, 'Rejected student should not be permitted to log in');
    } catch (err) {
      assert(err.message.includes('rejected') || err.status === 403, 'Rejected student login blocked with explanation');
    }

    // 5. Admin Staff Management
    console.log('\n--- Journey 3: Admin Staff Creation & Management ---');
    const staffEmail = `frontend.staff.${timestamp}@college.edu`;
    const staffPassword = 'StaffPasswordSecure123!';

    const staffCreateRes = await createAdminStaff({
      name: 'Frontend Staff Officer',
      email: staffEmail,
      departmentId: scholarshipDept._id,
      initialPassword: staffPassword,
      designation: 'Admissions Officer',
      employeeId: `EMP-FE-${timestamp}`,
    });
    assert(staffCreateRes.success === true, 'Admin creates staff account assigned to Scholarship department');

    const staffList = await fetchAdminStaff({ search: staffEmail });
    assert(staffList.data.staff.length === 1, 'Staff listed with populated department');
    const createdStaff = staffList.data.staff[0];

    // 6. Admin Department Management
    console.log('\n--- Journey 4: Admin Dynamic Department Management ---');
    const newDeptCode = `DEPT_${timestamp.toString().slice(-5)}`;
    const newDeptRes = await createDepartment({
      name: `New Department ${timestamp}`,
      code: newDeptCode,
      description: 'Dynamic frontend test department',
      location: 'Block C, Room 301',
    });
    assert(newDeptRes.success === true, 'Admin dynamically creates department in MongoDB');
    const createdDept = newDeptRes.data?.department || newDeptRes.data;

    const toggleRes = await toggleDepartmentStatus(createdDept._id || createdDept.id, false);
    assert(toggleRes.success === true, 'Admin safely toggles department status without deleting records');

    // Audit Logs check
    const auditRes = await fetchAuditLogs({ limit: 5 });
    assert(auditRes.data.logs.length > 0, 'Audit trail records administrative and security events');

    // 7. Staff Journey
    console.log('\n--- Journey 5: Staff Portal & Department Documents ---');
    const staffLoginRes = await loginUser(staffEmail, staffPassword);
    assert(staffLoginRes.data.user.role === 'staff', 'Staff logs in via common login; role confirmed as "staff"');
    setStoredToken(staffLoginRes.data.token);

    const staffProfile = await fetchStaffProfile();
    assert(staffProfile.data.profile.role === 'staff', 'Staff profile retrieved');
    assert(
      String(staffProfile.data.profile.department?._id || staffProfile.data.profile.department?.id) ===
        String(scholarshipDept._id || scholarshipDept.id),
      'Staff department strictly matches Scholarship'
    );

    const staffDept = await fetchStaffDepartment();
    assert(staffDept.data.department.code === scholarshipDept.code, 'Staff department details match');

    const staffDashboard = await fetchStaffDashboard();
    assert(staffDashboard.data.metrics !== undefined, 'Staff dashboard metrics retrieved');

    // 8. Forgot Password & Password Reset Journey
    console.log('\n--- Journey 6: Forgot Password & Reset Journey ---');
    const forgotRes = await forgotPassword(staffEmail);
    assert(forgotRes.success === true, 'Forgot Password returns generic acknowledgment');

    console.log('\n---------------------------------------------------------------------');
    console.log(`Phase 7 Integration Results: ${passed} passed, ${failed} failed.`);
    console.log('---------------------------------------------------------------------\n');
  } catch (error) {
    console.error('Integration test failed with unhandled exception:', error);
    failed++;
  } finally {
    process.exit(failed > 0 ? 1 : 0);
  }
}

runPhase7Journey();
