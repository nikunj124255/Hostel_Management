export type AppLanguage = 'en' | 'hi';

export const translations = {
  // Common
  'common.save': { en: 'Save', hi: 'सहेजें' },
  'common.cancel': { en: 'Cancel', hi: 'रद्द करें' },
  'common.close': { en: 'Close', hi: 'बंद करें' },
  'common.edit': { en: 'Edit', hi: 'संपादित करें' },
  'common.delete': { en: 'Delete', hi: 'हटाएं' },
  'common.search': { en: 'Search', hi: 'खोजें' },
  'common.viewDetails': { en: 'View Details', hi: 'विवरण देखें' },
  'common.back': { en: 'Back', hi: 'वापस' },
  'common.signIn': { en: 'Sign In', hi: 'लॉग इन करें' },
  'common.signOut': { en: 'Sign Out', hi: 'लॉग आउट' },
  'common.loading': { en: 'Loading...', hi: 'लोड हो रहा है...' },
  'common.status': { en: 'Status', hi: 'स्थिति' },
  'common.actions': { en: 'Actions', hi: 'कार्रवाई' },
  'common.refresh': { en: 'Refresh', hi: 'रीफ्रेश करें' },

  // Brand & Greetings
  'brand.hostel': { en: 'Hostel', hi: 'हॉस्टल' },
  'brand.manager': { en: 'Manager', hi: 'प्रबंधक' },
  'brand.title': { en: 'Hostel Manager', hi: 'हॉस्टल प्रबंधक' },
  'greeting.morning': { en: 'Good Morning', hi: 'सुप्रभात' },
  'greeting.afternoon': { en: 'Good Afternoon', hi: 'नमस्कार' },
  'greeting.evening': { en: 'Good Evening', hi: 'शुभ संध्या' },

  // Sidebar Navigation (Admin & Staff)
  'nav.dashboard': { en: 'Dashboard', hi: 'डैशबोर्ड' },
  'nav.buildings': { en: 'Buildings & Rooms', hi: 'भवन और कमरे' },
  'nav.allocations': { en: 'Bed Allocation', hi: 'बेड आवंटन' },
  'nav.students': { en: 'Students', hi: 'छात्र' },
  'nav.studentPortal': { en: 'Student Portal Manager', hi: 'छात्र पोर्टल प्रबंधक' },
  'nav.billing': { en: 'Billing & Payments', hi: 'बिलिंग और भुगतान' },
  'nav.mess': { en: 'Mess Facility', hi: 'मेस सुविधा' },
  'nav.laundry': { en: 'Laundry Facility', hi: 'लॉन्ड्री सुविधा' },
  'nav.complaints': { en: 'Complaints & Maintenance', hi: 'शिकायतें और रखरखाव' },
  'nav.visitors': { en: 'Visitor Management', hi: 'आगंतुक प्रबंधन' },
  'nav.leaves': { en: 'Leave Management', hi: 'अवकाश प्रबंधन' },
  'nav.reports': { en: 'Reports & Analytics', hi: 'रिपोर्ट और विश्लेषण' },
  'nav.settings': { en: 'Settings & Roles', hi: 'सेटिंग्स और भूमिकाएं' },

  // Login Page
  'login.subtitle': {
    en: 'Sign in to Hostel Admin or Student Portal',
    hi: 'हॉस्टल एडमिन या छात्र पोर्टल में लॉग इन करें',
  },
  'login.email': { en: 'Email Address', hi: 'ईमेल पता' },
  'login.password': { en: 'Password', hi: 'पासवर्ड' },
  'login.authenticating': { en: 'Authenticating...', hi: 'सत्यापित हो रहा है...' },
  'login.staffAssist': { en: 'Admin & Staff Login Assist', hi: 'एडमिन और स्टाफ त्वरित लॉगिन' },
  'login.studentAssist': { en: 'Student Portal Login Assist', hi: 'छात्र पोर्टल त्वरित लॉगिन' },

  // Navbar
  'nav.searchBuildings': {
    en: 'Search buildings by name, code or type...',
    hi: 'नाम, कोड या प्रकार से भवन खोजें...',
  },
  'nav.notifications': { en: 'Notifications', hi: 'सूचनाएं' },
  'nav.noNotifications': { en: 'No pending notifications', hi: 'कोई लंबित सूचना नहीं' },

  // Dashboard
  'dash.title': { en: 'Executive Dashboard', hi: 'कार्यकारी डैशबोर्ड' },
  'dash.subtitle': {
    en: 'Real-time overview of occupancy, collections, and hostel operations',
    hi: 'कब्जे, संग्रह और हॉस्टल संचालन का वास्तविक समय विवरण',
  },
  'dash.totalBeds': { en: 'Total Beds', hi: 'कुल बेड' },
  'dash.occupiedBeds': { en: 'Occupied Beds', hi: 'भरे हुए बेड' },
  'dash.vacantBeds': { en: 'Vacant Beds', hi: 'खाली बेड' },
  'dash.occupancyRate': { en: 'Occupancy Rate', hi: 'कब्जा दर' },
  'dash.totalBilled': { en: 'Total Billed', hi: 'कुल बिल राशि' },
  'dash.collected': { en: 'Collected Revenue', hi: 'एकत्रित राजस्व' },
  'dash.pendingDues': { en: 'Pending Dues', hi: 'बकाया राशि' },
  'dash.partiallyPaid': { en: 'Partially Paid Students', hi: 'आंशिक भुगतान वाले छात्र' },
  'dash.upcomingMeal': { en: 'Upcoming Mess Meal', hi: 'आगामी मेस भोजन' },
  'dash.quickActions': { en: 'Quick Actions', hi: 'त्वरित कार्य' },

  // Buildings & Rooms
  'bld.title': { en: 'Buildings & Rooms', hi: 'भवन और कमरे' },
  'bld.subtitle': {
    en: 'Manage hostel buildings, room capacities, wardens, and bed availability',
    hi: 'हॉस्टल भवनों, कमरों की क्षमता, वार्डन और बेड उपलब्धता का प्रबंधन करें',
  },
  'bld.allBuildings': { en: 'All Buildings', hi: 'सभी भवन' },
  'bld.boysBuildings': { en: 'Boys Buildings', hi: 'लड़कों के भवन' },
  'bld.girlsBuildings': { en: 'Girls Buildings', hi: 'लड़कियों के भवन' },
  'bld.addBuilding': { en: 'Add Building', hi: 'नया भवन जोड़ें' },
  'bld.vacantRatio': { en: 'Vacant / Total Beds', hi: 'खाली / कुल बेड' },

  // Bed Allocation
  'alloc.title': { en: 'Bed Allocation & Contracts', hi: 'बेड आवंटन और अनुबंध' },
  'alloc.assignBed': { en: 'Assign Student Bed', hi: 'छात्र को बेड आवंटित करें' },
  'alloc.transferBed': { en: 'Transfer Student Bed', hi: 'बेड स्थानांतरण करें' },
  'alloc.vacateBed': { en: 'Vacate & Check Out', hi: 'बेड खाली करें / चेक आउट' },
  'alloc.step1': { en: '1. Select Building', hi: '1. भवन चुनें' },
  'alloc.step2': { en: '2. Select Bed(s)', hi: '2. बेड चुनें' },
  'alloc.step3': { en: '3. Student Details', hi: '3. छात्र विवरण' },
  'alloc.grandTotal': { en: 'Grand Total', hi: 'कुल योग' },
  'alloc.wholeRoom': {
    en: 'Only 1 Student Per Room (Whole Room • 2× Base Rent)',
    hi: 'प्रति कमरा केवल 1 छात्र (पूरा कमरा • 2× मूल किराया)',
  },

  // Billing & Payments
  'bill.title': { en: 'Billing & Payments', hi: 'बिलिंग और भुगतान' },
  'bill.subtitle': {
    en: 'Manage student invoices, split payment slips, and building-wise revenue',
    hi: 'छात्र चालान, विभाजित भुगतान पर्चियां और भवन-वार राजस्व प्रबंधित करें',
  },
  'bill.studentInvoices': { en: 'Student Invoices & Payment Slips', hi: 'छात्र चालान और भुगतान पर्चियां' },
  'bill.buildingRevenue': { en: 'All Building Revenue Monitor', hi: 'सभी भवन राजस्व मॉनिटर' },
  'bill.collectPayment': { en: 'Collect Payment', hi: 'भुगतान प्राप्त करें' },
  'bill.viewSlip': { en: 'View Slip', hi: 'पर्ची देखें' },

  // Students & Portal Manager
  'stu.title': { en: 'Students', hi: 'छात्र' },
  'stu.currentStudents': { en: 'Current Students in Hostel Manager', hi: 'वर्तमान निवासी छात्र' },
  'stu.allStudents': { en: 'All Students incl. Past', hi: 'सभी छात्र (पूर्व सहित)' },
  'spm.title': { en: 'Student Portal Manager', hi: 'छात्र पोर्टल प्रबंधक' },

  // Mess & Laundry
  'mess.title': { en: 'Mess Facility & Weekly Menu', hi: 'मेस सुविधा और साप्ताहिक मेनू' },
  'laundry.title': { en: 'Laundry Facility', hi: 'लॉन्ड्री सुविधा' },
  'laundry.subtitle': {
    en: 'Set weekly laundry days, drop-off & pick-up timings, and building batch notes',
    hi: 'साप्ताहिक लॉन्ड्री दिन, ड्रॉप-ऑफ और पिक-अप समय निर्धारित करें',
  },
  'laundry.requests': { en: 'Student Laundry Pickup Requests', hi: 'छात्र लॉन्ड्री पिक-अप अनुरोध' },
  'laundry.extractPdf': { en: 'Extract PDF', hi: 'पीडीएफ निकालें' },
  'laundry.saveSchedule': { en: 'Save Weekly Schedule', hi: 'साप्ताहिक समय-सारणी सहेजें' },

  // Other Admin Tabs
  'comp.title': { en: 'Complaints & Maintenance', hi: 'शिकायतें और रखरखाव' },
  'vis.title': { en: 'Visitor Management', hi: 'आगंतुक प्रबंधन' },
  'leave.title': { en: 'Leave Management', hi: 'अवकाश प्रबंधन' },
  'rep.title': { en: 'Reports & Analytics', hi: 'रिपोर्ट और विश्लेषण' },
  'set.title': { en: 'Settings & Role-Based Access', hi: 'सेटिंग्स और भूमिका-आधारित पहुंच' },
} as const;

export type TranslationKey = keyof typeof translations;
