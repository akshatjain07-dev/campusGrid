import { DEFAULT_EXAM_WEIGHTS } from './academics';

// Realistic initial college dataset for Demo Mode (localStorage-backed)

function hoursFromNow(hours) {
  return new Date(Date.now() + hours * 3_600_000).toISOString();
}

function daysAgoIsoDate(daysAgo) {
  const d = new Date(Date.now() - daysAgo * 86_400_000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createDemoSeedData() {
  const subjects = [
    {
      id: 'sub-cs201',
      name: 'Data Structures & Algorithms',
      code: 'CS201',
      credits: 4,
      type: 'Theory',
      attended_classes: 33,
      total_classes: 38,
      target_percentage: 75,
    },
    {
      id: 'sub-cs301',
      name: 'Operating Systems',
      code: 'CS301',
      credits: 4,
      type: 'Theory',
      attended_classes: 23,
      total_classes: 33,
      target_percentage: 75,
    },
    {
      id: 'sub-cs304',
      name: 'Database Management Systems',
      code: 'CS304',
      credits: 3,
      type: 'Theory',
      attended_classes: 25,
      total_classes: 32,
      target_percentage: 75,
    },
    {
      id: 'sub-cs306',
      name: 'Computer Networks',
      code: 'CS306',
      credits: 3,
      type: 'Theory',
      attended_classes: 26,
      total_classes: 30,
      target_percentage: 75,
    },
    {
      id: 'sub-ma202',
      name: 'Linear Algebra & Probability',
      code: 'MA202',
      credits: 3,
      type: 'Theory',
      attended_classes: 21,
      total_classes: 29,
      target_percentage: 75,
    },
    {
      id: 'sub-cs301l',
      name: 'Operating Systems Lab',
      code: 'CS301L',
      credits: 2,
      type: 'Lab',
      attended_classes: 11,
      total_classes: 12,
      target_percentage: 75,
    },
  ];

  const marks = [
    { id: 'mk-1', subject_id: 'sub-cs201', exam_type: 'Mid-Term 1', score: 26, max_score: 30 },
    { id: 'mk-2', subject_id: 'sub-cs201', exam_type: 'Mid-Term 2', score: 27, max_score: 30 },
    { id: 'mk-3', subject_id: 'sub-cs201', exam_type: 'Internal', score: 18, max_score: 20 },
    { id: 'mk-4', subject_id: 'sub-cs301', exam_type: 'Mid-Term 1', score: 21, max_score: 30 },
    { id: 'mk-5', subject_id: 'sub-cs301', exam_type: 'Internal', score: 16, max_score: 20 },
    { id: 'mk-6', subject_id: 'sub-cs304', exam_type: 'Mid-Term 1', score: 24, max_score: 30 },
    { id: 'mk-7', subject_id: 'sub-cs304', exam_type: 'Mid-Term 2', score: 25, max_score: 30 },
    { id: 'mk-8', subject_id: 'sub-cs304', exam_type: 'Internal', score: 17, max_score: 20 },
    { id: 'mk-9', subject_id: 'sub-cs306', exam_type: 'Mid-Term 1', score: 25, max_score: 30 },
    { id: 'mk-10', subject_id: 'sub-cs306', exam_type: 'Internal', score: 19, max_score: 20 },
    { id: 'mk-11', subject_id: 'sub-ma202', exam_type: 'Mid-Term 1', score: 22, max_score: 30 },
    { id: 'mk-12', subject_id: 'sub-ma202', exam_type: 'Internal', score: 15, max_score: 20 },
    { id: 'mk-13', subject_id: 'sub-cs301l', exam_type: 'Lab', score: 46, max_score: 50 },
  ];

  // Generate 70 days of realistic study logs for heatmap and weekly KPI
  const studyPatterns = [
    { daysAgo: 0, subject_id: 'sub-cs301', duration_minutes: 95, notes: 'Process scheduling & deadlocks' },
    { daysAgo: 1, subject_id: 'sub-cs201', duration_minutes: 120, notes: 'Dynamic programming practice' },
    { daysAgo: 2, subject_id: 'sub-cs304', duration_minutes: 60, notes: 'B+ trees & indexing' },
    { daysAgo: 3, subject_id: 'sub-ma202', duration_minutes: 75, notes: 'Eigenvalues problem set' },
    { daysAgo: 4, subject_id: 'sub-cs306', duration_minutes: 90, notes: 'TCP congestion control' },
    { daysAgo: 5, subject_id: 'sub-cs201', duration_minutes: 110, notes: 'Graph shortest paths' },
    { daysAgo: 6, subject_id: 'sub-cs301l', duration_minutes: 50, notes: 'POSIX threads lab prep' },
    { daysAgo: 8, subject_id: 'sub-cs304', duration_minutes: 85, notes: 'BCNF normalization' },
    { daysAgo: 9, subject_id: 'sub-cs301', duration_minutes: 130, notes: 'Page replacement algorithms' },
    { daysAgo: 11, subject_id: 'sub-ma202', duration_minutes: 65, notes: 'Bayes theorem review' },
    { daysAgo: 12, subject_id: 'sub-cs201', duration_minutes: 150, notes: 'Segment trees & tries' },
    { daysAgo: 14, subject_id: 'sub-cs306', duration_minutes: 80, notes: 'OSPF & BGP routing' },
    { daysAgo: 15, subject_id: 'sub-cs301', duration_minutes: 95, notes: 'Semaphores & mutexes' },
    { daysAgo: 17, subject_id: 'sub-cs304', duration_minutes: 115, notes: 'Transaction isolation levels' },
    { daysAgo: 19, subject_id: 'sub-cs201', duration_minutes: 70, notes: 'AVL rotations' },
    { daysAgo: 21, subject_id: 'sub-ma202', duration_minutes: 90, notes: 'Orthogonal projections' },
    { daysAgo: 23, subject_id: 'sub-cs306', duration_minutes: 60, notes: 'Subnetting drills' },
    { daysAgo: 26, subject_id: 'sub-cs301', duration_minutes: 140, notes: 'Virtual memory & TLB' },
    { daysAgo: 29, subject_id: 'sub-cs201', duration_minutes: 100, notes: 'Red-Black trees' },
    { daysAgo: 32, subject_id: 'sub-cs304', duration_minutes: 75, notes: 'SQL query plans' },
    { daysAgo: 35, subject_id: 'sub-ma202', duration_minutes: 55, notes: 'Markov chains' },
    { daysAgo: 38, subject_id: 'sub-cs306', duration_minutes: 105, notes: 'HTTP/3 & QUIC notes' },
    { daysAgo: 42, subject_id: 'sub-cs201', duration_minutes: 125, notes: 'Heap sort & priority queues' },
    { daysAgo: 45, subject_id: 'sub-cs301', duration_minutes: 80, notes: 'CPU burst estimation' },
    { daysAgo: 49, subject_id: 'sub-cs304', duration_minutes: 95, notes: 'ER diagram translation' },
    { daysAgo: 54, subject_id: 'sub-cs201', duration_minutes: 110, notes: 'Recursion & backtracking' },
    { daysAgo: 60, subject_id: 'sub-ma202', duration_minutes: 70, notes: 'Vector spaces' },
    { daysAgo: 66, subject_id: 'sub-cs306', duration_minutes: 90, notes: 'OSI model & framing' },
  ];

  const study_logs = studyPatterns.map((entry, idx) => ({
    id: `sl-${idx + 1}`,
    subject_id: entry.subject_id,
    duration_minutes: entry.duration_minutes,
    date: daysAgoIsoDate(entry.daysAgo),
    notes: entry.notes,
  }));

  const deadlines = [
    {
      id: 'dl-1',
      subject_id: 'sub-cs301',
      title: 'Kernel Thread Scheduler Implementation',
      type: 'Lab',
      due_date: hoursFromNow(11),
      priority: 'High',
      status: 'Pending',
    },
    {
      id: 'dl-2',
      subject_id: 'sub-cs304',
      title: 'Query Optimization & Indexing Report',
      type: 'Assignment',
      due_date: hoursFromNow(34),
      priority: 'High',
      status: 'Pending',
    },
    {
      id: 'dl-3',
      subject_id: 'sub-ma202',
      title: 'Problem Set 4: Random Variables',
      type: 'Assignment',
      due_date: hoursFromNow(96),
      priority: 'Medium',
      status: 'Pending',
    },
    {
      id: 'dl-4',
      subject_id: 'sub-cs306',
      title: 'Socket Programming Quiz',
      type: 'Quiz',
      due_date: hoursFromNow(148),
      priority: 'Low',
      status: 'Pending',
    },
    {
      id: 'dl-5',
      subject_id: 'sub-cs201',
      title: 'Balanced Search Trees Benchmark',
      type: 'Project',
      due_date: hoursFromNow(-30),
      priority: 'Medium',
      status: 'Completed',
    },
  ];

  const notifications = [
    {
      id: 'notif-seed-1',
      title: 'Attendance threshold alert',
      message: 'CS301 Operating Systems is at 69.7% (attend next 7 classes to reach 75%).',
      severity: 'critical',
      is_read: false,
      created_at: hoursFromNow(-2),
    },
    {
      id: 'notif-seed-2',
      title: 'Upcoming submission window',
      message: 'Kernel Thread Scheduler Implementation is due within 24 hours.',
      severity: 'warning',
      is_read: false,
      created_at: hoursFromNow(-1),
    },
  ];

  const schedule = [
    { id: 'sch-1', subject_id: 'sub-cs201', day_of_week: 1, start_time: '09:00', end_time: '09:55', room: 'AB1-204' },
    { id: 'sch-2', subject_id: 'sub-cs301', day_of_week: 1, start_time: '10:05', end_time: '11:00', room: 'AB1-302' },
    { id: 'sch-3', subject_id: 'sub-ma202', day_of_week: 1, start_time: '11:15', end_time: '12:10', room: 'LH-101' },
    { id: 'sch-4', subject_id: 'sub-cs304', day_of_week: 2, start_time: '09:00', end_time: '09:55', room: 'AB2-108' },
    { id: 'sch-5', subject_id: 'sub-cs306', day_of_week: 2, start_time: '10:05', end_time: '11:00', room: 'AB1-210' },
    { id: 'sch-6', subject_id: 'sub-cs301l', day_of_week: 2, start_time: '14:00', end_time: '16:00', room: 'SysLab-2' },
    { id: 'sch-7', subject_id: 'sub-cs201', day_of_week: 3, start_time: '09:00', end_time: '09:55', room: 'AB1-204' },
    { id: 'sch-8', subject_id: 'sub-cs304', day_of_week: 3, start_time: '11:15', end_time: '12:10', room: 'AB2-108' },
    { id: 'sch-9', subject_id: 'sub-cs301', day_of_week: 4, start_time: '10:05', end_time: '11:00', room: 'AB1-302' },
    { id: 'sch-10', subject_id: 'sub-cs306', day_of_week: 4, start_time: '11:15', end_time: '12:10', room: 'AB1-210' },
    { id: 'sch-11', subject_id: 'sub-ma202', day_of_week: 5, start_time: '09:00', end_time: '09:55', room: 'LH-101' },
    { id: 'sch-12', subject_id: 'sub-cs201', day_of_week: 5, start_time: '10:05', end_time: '11:00', room: 'AB1-204' },
    { id: 'sch-13', subject_id: 'sub-cs301', day_of_week: 6, start_time: '10:00', end_time: '11:00', room: 'AB1-302' },
    { id: 'sch-14', subject_id: 'sub-cs304', day_of_week: 6, start_time: '11:15', end_time: '12:15', room: 'AB2-108' },
    { id: 'sch-15', subject_id: 'sub-cs301l', day_of_week: 6, start_time: '14:00', end_time: '16:00', room: 'SysLab-2' },
  ];

  const user_settings = {
    sync_token: 'cg_demo_8f42a9c1e7b03d52a61490ce88d17f02',
    auto_mark_present: false,
    auto_mark_log: {},
    default_target_percentage: 75,
    exam_weights: { ...DEFAULT_EXAM_WEIGHTS },
  };

  return { subjects, marks, study_logs, deadlines, notifications, schedule, user_settings };
}
