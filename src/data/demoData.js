const people = [
  ['EMP-1001', 'Abhishek Gupta', 'Engineering', 'Frontend Developer', 'abhishek.gupta@seatsync.demo', '+91 98765 10001', '2024-03-18'],
  ['EMP-1002', 'Priya Sharma', 'Human Resources', 'HR Business Partner', 'priya.sharma@seatsync.demo', '+91 98765 10002', '2023-11-06'],
  ['EMP-1003', 'Rahul Sharma', 'Engineering', 'Backend Developer', 'rahul.sharma@seatsync.demo', '+91 98765 10003', '2022-08-22'],
  ['EMP-1004', 'Neha Verma', 'Design', 'Product Designer', 'neha.verma@seatsync.demo', '+91 98765 10004', '2024-01-15'],
  ['EMP-1005', 'Arjun Mehta', 'Finance', 'Financial Analyst', 'arjun.mehta@seatsync.demo', '+91 98765 10005', '2021-06-14'],
  ['EMP-1006', 'Ananya Singh', 'Marketing', 'Marketing Specialist', 'ananya.singh@seatsync.demo', '+91 98765 10006', '2023-04-03'],
  ['EMP-1007', 'Karan Patel', 'Engineering', 'QA Engineer', 'karan.patel@seatsync.demo', '+91 98765 10007', '2022-10-10'],
  ['EMP-1008', 'Sneha Iyer', 'Operations', 'Operations Associate', 'sneha.iyer@seatsync.demo', '+91 98765 10008', '2024-06-24'],
  ['EMP-1009', 'Vikram Joshi', 'Sales', 'Account Executive', 'vikram.joshi@seatsync.demo', '+91 98765 10009', '2021-09-13'],
  ['EMP-1010', 'Meera Nair', 'Customer Success', 'Customer Success Manager', 'meera.nair@seatsync.demo', '+91 98765 10010', '2023-02-20'],
  ['EMP-1011', 'Rohan Kapoor', 'Engineering', 'Software Engineer', 'rohan.kapoor@seatsync.demo', '+91 98765 10011', '2024-05-06'],
  ['EMP-1012', 'Ishita Rao', 'Design', 'UX Researcher', 'ishita.rao@seatsync.demo', '+91 98765 10012', '2022-03-28'],
  ['EMP-1013', 'Aditya Malhotra', 'Sales', 'Sales Manager', 'aditya.malhotra@seatsync.demo', '+91 98765 10013', '2020-12-07'],
  ['EMP-1014', 'Kavya Reddy', 'Human Resources', 'Talent Acquisition', 'kavya.reddy@seatsync.demo', '+91 98765 10014', '2024-07-01'],
  ['EMP-1015', 'Siddharth Jain', 'Finance', 'Accounts Executive', 'siddharth.jain@seatsync.demo', '+91 98765 10015', '2022-01-17'],
  ['EMP-1016', 'Tanya Das', 'Marketing', 'Content Strategist', 'tanya.das@seatsync.demo', '+91 98765 10016', '2023-09-11'],
  ['EMP-1017', 'Devansh Khanna', 'Engineering', 'DevOps Engineer', 'devansh.khanna@seatsync.demo', '+91 98765 10017', '2021-11-29'],
  ['EMP-1018', 'Pooja Menon', 'Operations', 'Office Administrator', 'pooja.menon@seatsync.demo', '+91 98765 10018', '2020-08-03'],
  ['EMP-1019', 'Nikhil Bansal', 'Customer Success', 'Support Specialist', 'nikhil.bansal@seatsync.demo', '+91 98765 10019', '2024-02-12'],
  ['EMP-1020', 'Aarav Chawla', 'Engineering', 'Data Engineer', 'aarav.chawla@seatsync.demo', '+91 98765 10020', '2023-07-17'],
  ['EMP-1021', 'Simran Kaur', 'Human Resources', 'People Operations', 'simran.kaur@seatsync.demo', '+91 98765 10021', '2024-08-05'],
  ['EMP-1022', 'Kabir Sethi', 'Marketing', 'Growth Associate', 'kabir.sethi@seatsync.demo', '+91 98765 10022', '2022-12-12'],
  ['EMP-1023', 'Diya Bose', 'Design', 'Visual Designer', 'diya.bose@seatsync.demo', '+91 98765 10023', '2023-05-22'],
  ['EMP-1024', 'Yash Agarwal', 'Sales', 'Business Development', 'yash.agarwal@seatsync.demo', '+91 98765 10024', '2024-04-08'],
];

const departments = ['Engineering', 'Human Resources', 'Design', 'Finance', 'Marketing', 'Operations', 'Sales', 'Customer Success'];
const seatLabels = Array.from({ length: 40 }, (_, index) => {
  const row = String.fromCharCode(65 + Math.floor(index / 5));
  return `${row}-${String((index % 5) + 1).padStart(2, '0')}`;
});

const employees = people.map((p, index) => ({
  id: p[0], name: p[1], department: p[2], designation: p[3], email: p[4], phone: p[5],
  joiningDate: p[6], seatNumber: index < 22 ? seatLabels[index] : null,
}));

const seats = seatLabels.map((seatNumber, index) => {
  const floor = index < 20 ? 1 : 2;
  const floorIndex = index % 20;
  const employee = employees.find((person) => person.seatNumber === seatNumber);
  const unavailable = [32, 38].includes(index);
  return {
    id: `seat-${index + 1}`, seatNumber, floor,
    section: (floorIndex < 10) ? 'North Wing' : 'South Wing',
    status: unavailable ? 'unavailable' : employee ? 'occupied' : 'available',
    employeeId: employee?.id ?? null,
  };
});

const activities = [
  { id: 1, action: 'Seat assigned', detail: 'Abhishek Gupta was assigned to A-01', by: 'Sarah Wilson', time: '10:42 AM', type: 'assign' },
  { id: 2, action: 'Seat reassigned', detail: 'Rahul Sharma moved from A-02 to A-03', by: 'Sarah Wilson', time: 'Yesterday', type: 'move' },
  { id: 3, action: 'Employee added', detail: 'Yash Agarwal was added to the directory', by: 'Michael Chen', time: 'Yesterday', type: 'employee' },
  { id: 4, action: 'Seat released', detail: 'Seat F-03 is now available', by: 'Sarah Wilson', time: 'Dec 07, 2026', type: 'release' },
  { id: 5, action: 'Employee updated', detail: 'Priya Sharma profile details were updated', by: 'Michael Chen', time: 'Dec 06, 2026', type: 'employee' },
];

export { departments, employees as initialEmployees, seats as initialSeats, activities as initialActivities };
