import axios from 'axios';
const API = axios.create({ baseURL: '/api' });
API.interceptors.request.use(c => { const t = localStorage.getItem('hrms_token'); if (t) c.headers.Authorization = `Bearer ${t}`; return c; });
API.interceptors.response.use(r => r, e => { if (e.response?.status === 401) { localStorage.removeItem('hrms_token'); localStorage.removeItem('hrms_type'); window.location.href = '/'; } return Promise.reject(e); });

export const login          = d  => API.post('/auth/login', d);
export const register       = d  => API.post('/auth/register', d);
export const getMe          = () => API.get('/auth/me');
export const createAdmin    = d  => API.post('/auth/create-admin', d);
export const getAdmins      = () => API.get('/auth/admins');
export const toggleAdmin    = id => API.put(`/auth/admins/${id}/toggle`);

export const getEmployees   = () => API.get('/employees');
export const toggleEmployee = id => API.put(`/employees/${id}/toggle`);
export const editEmployee   = (id, d) => API.put(`/employees/${id}/edit`, d);
export const deleteEmployeeRecord = id => API.delete(`/employees/${id}`);
export const setEmployeePicture   = (id, image) => API.put(`/employees/${id}/picture`, { image });
export const removeEmployeePicture = id => API.delete(`/employees/${id}/picture`);
export const uploadMyPicture   = image => API.put('/auth/profile-picture', { image });
export const removeMyPicture   = () => API.delete('/auth/profile-picture');
export const changeMyPassword  = d => API.put('/auth/change-password', d);
export const getMyProfile      = () => API.get('/auth/me');
export const updateMyProfile   = d => API.put('/auth/me', d);
export const updateSalary   = (id, salary) => API.put(`/employees/${id}/salary`, { salary });

const TZ = () => new Date().getTimezoneOffset(); // minutes behind UTC (PKT = -300)
export const checkIn        = () => API.post('/attendance/checkin',  { tz: TZ() });
export const checkOut       = () => API.put('/attendance/checkout',  { tz: TZ() });
export const myAttendance   = p  => API.get('/attendance/my', { params: { ...p, tz: TZ() } });
export const allAttendance  = p  => API.get('/attendance/all', { params: p });

// ── Attendance Correction Requests ──────────────────────
export const requestAttendance       = d  => API.post('/attendance/request', d);
export const myAttendanceRequests    = () => API.get('/attendance/request/my');
export const cancelAttendanceRequest = id => API.delete(`/attendance/request/${id}/cancel`);
export const allAttendanceRequests   = p  => API.get('/attendance/request/all', { params: p });
export const reviewAttendanceRequest = (id, d) => API.put(`/attendance/request/${id}/review`, d);

export const applyLeave     = d  => API.post('/leave/request', d);
export const myLeaves       = () => API.get('/leave/my');
export const cancelLeave    = id => API.delete(`/leave/${id}/cancel`);
export const allLeaves      = p  => API.get('/leave/all', { params: p });
export const reviewLeave    = (id, d) => API.put(`/leave/${id}/review`, d);

export const myPayroll      = () => API.get('/payroll/my');
export const allPayroll     = p  => API.get('/payroll/all', { params: p });
export const payrollStats   = () => API.get('/payroll/stats');
export const generatePayroll= d  => API.post('/payroll/generate', d);
export const markPaid       = id => API.put(`/payroll/${id}/pay`);

// ── Advance Salary ──────────────────────────────────────
export const applyAdvanceSalary   = d  => API.post('/payroll/advance', d);
export const myAdvanceSalary      = () => API.get('/payroll/advance/my');
export const cancelAdvanceSalary  = id => API.delete(`/payroll/advance/${id}/cancel`);
export const allAdvanceSalary     = p  => API.get('/payroll/advance/all', { params: p });
export const reviewAdvanceSalary  = (id, d) => API.put(`/payroll/advance/${id}/review`, d);
export const payAdvanceSalary     = id => API.put(`/payroll/advance/${id}/pay`);

export const getAnnouncements  = () => API.get('/announcements');
export const postAnnouncement  = d  => API.post('/announcements', d);
export const deleteAnnouncement= id => API.delete(`/announcements/${id}`);

export default API;

export const allLeaveBalances     = ()        => API.get('/leave/balances');
export const assignLeave          = d         => API.post('/leave/assign', d);
export const editLeave            = (id, d)   => API.put(`/leave/${id}/edit`, d);
export const deleteLeave          = id        => API.delete(`/leave/${id}/delete`);
export const renewLeave           = d         => API.post('/leave/renew', d);
export const encashLeave          = d         => API.post('/leave/encash', d);
export const getEncashments       = p         => API.get('/leave/encashments', { params: p });
export const editEncashment       = (id, d)   => API.put(`/leave/encashments/${id}/edit`, d);
export const deleteEncashment     = id        => API.delete(`/leave/encashments/${id}`);
export const adjustLeaveBalance   = (id, d)   => API.put(`/leave/balance/${id}`, d);
export const getHolidays          = p         => API.get('/leave/holidays', { params: p });
export const addHoliday           = d         => API.post('/leave/holidays', d);
export const deleteHoliday        = id        => API.delete(`/leave/holidays/${id}`);

export const getTimings           = ()        => API.get('/timings');
export const createTiming         = d         => API.post('/timings', d);
export const updateTiming         = (id, d)   => API.put(`/timings/${id}`, d);
export const deleteTiming         = id        => API.delete(`/timings/${id}`);
export const getEmpOverrides      = ()        => API.get('/timings/employee-overrides');
export const setEmpTiming         = (id, d)   => API.put(`/timings/employee/${id}`, d);

export const myReports          = ()        => API.get('/reports/my');
export const generateReport       = d         => API.post('/reports/generate', d);
export const getAllReports         = p         => API.get('/reports/all', { params: p });
export const getReport            = id        => API.get(`/reports/${id}`);
export const sendReport           = id        => API.put(`/reports/${id}/send`);
export const deleteReport         = id        => API.delete(`/reports/${id}`);
export const editReport           = (id, d)   => API.put(`/reports/${id}/edit`, d);
export const getAllExpenses        = p         => API.get('/reports/expenses/all', { params: p });
export const addExpense           = d         => API.post('/reports/expenses', d);
export const deleteExpense        = id        => API.delete(`/reports/expenses/${id}`);
export const editExpense          = (id, d)   => API.put(`/reports/expenses/${id}`, d);
export const getExpenseSummary    = p         => API.get('/reports/expenses/summary', { params: p });

// ── Organization ──────────────────────────────────────
export const getOrganization = ()    => API.get('/organization');
export const updateOrganization = d  => API.put('/organization', d);

// ── Recruitment: Job Openings ─────────────────────────
export const getJobOpenings   = p    => API.get('/recruitment/jobs', { params: p });
export const createJobOpening = d    => API.post('/recruitment/jobs', d);
export const updateJobOpening = (id, d) => API.put(`/recruitment/jobs/${id}`, d);
export const deleteJobOpening = id   => API.delete(`/recruitment/jobs/${id}`);

// ── Recruitment: Applicants ───────────────────────────
export const getApplicants    = p    => API.get('/recruitment/applicants', { params: p });
export const addApplicant     = d    => API.post('/recruitment/applicants', d);
export const moveApplicantStage = (id, stage) => API.put(`/recruitment/applicants/${id}/stage`, { stage });
export const updateInterview  = (id, d) => API.put(`/recruitment/applicants/${id}/interview`, d);
export const issueOffer       = (id, d) => API.put(`/recruitment/applicants/${id}/offer`, d);
export const hireApplicant    = (id, d) => API.post(`/recruitment/applicants/${id}/hire`, d);
export const deleteApplicant  = id   => API.delete(`/recruitment/applicants/${id}`);

// ── Teams ──────────────────────────────────────────────
export const getTeams         = p    => API.get('/projects/teams', { params: p });
export const myProjects       = ()   => API.get('/projects/projects/my');
export const createTeam       = d    => API.post('/projects/teams', d);
export const updateTeam       = (id, d) => API.put(`/projects/teams/${id}`, d);
export const exitTeam         = id   => API.put(`/projects/teams/${id}/exit`);
export const reactivateTeam   = id   => API.put(`/projects/teams/${id}/reactivate`);
export const deleteTeam       = id   => API.delete(`/projects/teams/${id}`);

// ── Projects ─────────────────────────────────────────────
export const getProjects      = p    => API.get('/projects/projects', { params: p });
export const createProject    = d    => API.post('/projects/projects', d);
export const updateProject    = (id, d) => API.put(`/projects/projects/${id}`, d);
export const deleteProject    = id   => API.delete(`/projects/projects/${id}`);

// ── Tasks ──────────────────────────────────────────────
export const getTasks         = p    => API.get('/projects/tasks', { params: p });
export const createTask       = d    => API.post('/projects/tasks', d);
export const updateTask       = (id, d) => API.put(`/projects/tasks/${id}`, d);
export const deleteTask       = id   => API.delete(`/projects/tasks/${id}`);

// ── Separations ─────────────────────────────────────────
export const getSeparations   = p    => API.get('/separations', { params: p });
export const startSeparation  = d    => API.post('/separations', d);
export const approveSeparation = (id, d) => API.put(`/separations/${id}/approve`, d);
export const updateClearance  = (id, d) => API.put(`/separations/${id}/clearance`, d);
export const updateSettlement = (id, d) => API.put(`/separations/${id}/settlement`, d);
export const exitSeparation   = id   => API.put(`/separations/${id}/exit`);
export const cancelSeparation = id   => API.put(`/separations/${id}/cancel`);
export const deleteSeparation = id   => API.delete(`/separations/${id}`);

// ── Others: Exit Employees & Exit Teams ─────────────────
export const getExitedEmployees = () => API.get('/separations/exits/employees');
export const getExitedTeams     = () => API.get('/separations/exits/teams');

// ── Employee Documents ──────────────────────────────────
export const getEmployeeDocuments = empId => API.get(`/documents/${empId}`);
export const uploadEmployeeDocument = (empId, d) => API.post(`/documents/${empId}`, d);
export const getDocumentFile  = docId => API.get(`/documents/file/${docId}`);
export const deleteDocument   = docId => API.delete(`/documents/file/${docId}`);

// ── Leave Encashment Request (employee-initiated) ───────
export const applyEncashmentRequest  = d  => API.post('/leave/encash-request', d);
export const myEncashmentRequests    = () => API.get('/leave/encash-request/my');
export const cancelEncashmentRequest = id => API.delete(`/leave/encash-request/${id}/cancel`);
export const allEncashmentRequests   = p  => API.get('/leave/encash-request/all', { params: p });
export const reviewEncashmentRequest = (id, d) => API.put(`/leave/encash-request/${id}/review`, d);

// ── Overtime Request ─────────────────────────────────────
export const applyOvertime  = d  => API.post('/payroll/overtime', d);
export const myOvertime     = () => API.get('/payroll/overtime/my');
export const cancelOvertime = id => API.delete(`/payroll/overtime/${id}/cancel`);
export const allOvertime    = p  => API.get('/payroll/overtime/all', { params: p });
export const reviewOvertime = (id, d) => API.put(`/payroll/overtime/${id}/review`, d);
export const payOvertime    = id => API.put(`/payroll/overtime/${id}/pay`);

// ── Reimbursement Request ────────────────────────────────
export const applyReimbursement  = d  => API.post('/payroll/reimbursement', d);
export const myReimbursements    = () => API.get('/payroll/reimbursement/my');
export const cancelReimbursement = id => API.delete(`/payroll/reimbursement/${id}/cancel`);
export const allReimbursements   = p  => API.get('/payroll/reimbursement/all', { params: p });
export const reviewReimbursement = (id, d) => API.put(`/payroll/reimbursement/${id}/review`, d);
export const payReimbursement    = id => API.put(`/payroll/reimbursement/${id}/pay`);

// ── Loan Request ──────────────────────────────────────────
export const applyLoan        = d  => API.post('/payroll/loan', d);
export const myLoans          = () => API.get('/payroll/loan/my');
export const cancelLoan       = id => API.delete(`/payroll/loan/${id}/cancel`);
export const allLoans         = p  => API.get('/payroll/loan/all', { params: p });
export const reviewLoan       = (id, d) => API.put(`/payroll/loan/${id}/review`, d);
export const disburseLoan     = id => API.put(`/payroll/loan/${id}/disburse`);
export const recordLoanPayment = (id, d) => API.put(`/payroll/loan/${id}/record-payment`, d);

// ── Loan Adjustment Request ──────────────────────────────
export const applyLoanAdjustment  = (loanId, d) => API.post(`/payroll/loan/${loanId}/adjustment`, d);
export const myLoanAdjustments    = () => API.get('/payroll/loan/adjustment/my');
export const cancelLoanAdjustment = id  => API.delete(`/payroll/loan/adjustment/${id}/cancel`);
export const allLoanAdjustments   = p   => API.get('/payroll/loan/adjustment/all', { params: p });
export const reviewLoanAdjustment = (id, d) => API.put(`/payroll/loan/adjustment/${id}/review`, d);

// ── PF (Provident Fund) Withdrawal Request ───────────────
export const applyPFWithdrawal  = d  => API.post('/payroll/pf-withdrawal', d);
export const myPFWithdrawals    = () => API.get('/payroll/pf-withdrawal/my');
export const cancelPFWithdrawal = id => API.delete(`/payroll/pf-withdrawal/${id}/cancel`);
export const allPFWithdrawals   = p  => API.get('/payroll/pf-withdrawal/all', { params: p });
export const reviewPFWithdrawal = (id, d) => API.put(`/payroll/pf-withdrawal/${id}/review`, d);
export const payPFWithdrawal    = id => API.put(`/payroll/pf-withdrawal/${id}/pay`);

// ── Finance: all paid money transactions ─────────────────
export const getFinancePaid = () => API.get('/reports/finance/paid');

// ── Chat / Communication ──────────────────────────────────────────────────────

export const chatContacts      = ()          => API.get('/chat/contacts');
export const chatConversations = ()          => API.get('/chat/conversations');
export const chatStartConv     = d           => API.post('/chat/conversations', d);
export const chatDeleteConv    = id          => API.delete(`/chat/conversations/${id}`);
export const chatGetMembers    = id          => API.get(`/chat/conversations/${id}/members`);
export const chatAddMember     = (id, d)     => API.post(`/chat/conversations/${id}/members`, d);

// ── Messages ──────────────────────────────────────────────────────────────────
export const chatMessages      = (id, p)     => API.get(`/chat/conversations/${id}/messages`, { params: p });
export const chatSendMessage   = (id, d)     => API.post(`/chat/conversations/${id}/messages`, d);
export const chatEditMessage   = (id, d)     => API.put(`/chat/messages/${id}`, d);
export const chatDeleteMessage = (id, scope) => API.delete(`/chat/messages/${id}`, { params: { scope } });
export const chatMarkRead      = id          => API.put(`/chat/conversations/${id}/read`);
export const chatUnreadCount   = ()          => API.get('/chat/unread-count');







