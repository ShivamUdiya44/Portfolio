// All site copy and facts. Everything here comes from Shivam's résumé: do not add claims that are not in it.
import campuskart from '../assets/screens/campuskart.webp'
import teachers from '../assets/screens/teachers-consultancy.webp'
import chatroom from '../assets/screens/chatroom.webp'
import campuskart2 from '../assets/screens/campuskart-2.webp'
import campuskart3 from '../assets/screens/campuskart-3.webp'
import teachers2 from '../assets/screens/teachers-consultancy-2.webp'
import teachers3 from '../assets/screens/teachers-consultancy-3.webp'
import chatroom2 from '../assets/screens/chatroom-2.webp'
import chatroom3 from '../assets/screens/chatroom-3.webp'

export const person = {
  name: 'Shivam Udiya',
  role: 'Full Stack Developer',
  college: 'IIT Kharagpur',
  email: 'shivamudiya.dev@gmail.com',
  github: 'https://github.com/ShivamUdiya44',
  codeforces: 'https://codeforces.com/profile/The_Forces',
  resume: '/Shivam-Udiya-Resume.pdf',
}

// Skill names in `stack` must match names in `skills` so the skills map can link them.
export const projects = [
  {
    slug: 'teachers-consultancy',
    name: 'Teachers Consultancy',
    date: 'December 2026',
    summary: 'A bilingual teacher recruitment platform for job discovery, applications and interviews.',
    image: teachers,
    screens: [teachers, teachers2, teachers3],
    alt: 'Teachers Consultancy home page with job search by subject and city',
    live: 'https://teacherconsultancy.onrender.com',
    source: null,
    slowStart: true,
    stack: ['React.js', 'Node.js', 'Express.js', 'MongoDB', 'Socket.IO', 'Google Gemini API', 'JWT', 'OAuth 2.0'],
    overview:
      'Teachers search vacancies, apply and prepare for interviews. Schools post jobs and manage candidates. The whole platform works in English and Hindi.',
    built: [
      { title: 'Data model', text: 'A 47-collection MongoDB architecture with more than 100 indexes. Key queries were checked with explain() to confirm index use and find search hotspots.' },
      { title: 'Security', text: 'JWT sessions, Google OAuth 2.0, role-based access control and CSRF protection.' },
      { title: 'AI assistance', text: 'Gemini helps schools write job posts, gives teachers interview practice and moderates chat.' },
      { title: 'Password hashing', text: 'Hashing moved to worker threads, which cut event-loop blocking to 20 ms.' },
    ],
    results: [
      { value: '700–900', label: 'job searches per second, about 170 ms at p95' },
      { value: '10,000', label: 'concurrent Socket.IO connections, about 22 ms message p95' },
      { value: '47', label: 'MongoDB collections with 100+ indexes' },
    ],
    resultsNote: 'Throughput and latency were measured in local load tests.',
  },
  {
    slug: 'campuskart',
    name: 'CampusKart',
    date: 'November to December 2026',
    summary: 'A campus marketplace with location-based discovery, real-time chat and deal management.',
    image: campuskart,
    screens: [campuskart, campuskart2, campuskart3],
    alt: 'CampusKart home page with product search and shopping categories',
    live: 'https://campuskart-sigma.vercel.app',
    source: null,
    stack: ['React.js', 'Node.js', 'Express.js', 'MongoDB', 'Socket.IO', 'Cloudinary'],
    overview:
      'Students buy and sell used items near them, with search, filters, wishlists, availability alerts, chat and deal tracking in one place.',
    built: [
      { title: 'Private location search', text: 'Geospatial search uses approximate coordinates and rounded distances, so buyers find nearby items without seeing exactly where a seller is.' },
      { title: 'Deals that cannot double up', text: 'Partial unique indexes stop two buyers from closing a deal on the same item.' },
      { title: 'Real-time chat', text: 'Media sharing, read receipts and notifications that persist.' },
      { title: 'Data model', text: 'A 13-collection MongoDB architecture.' },
    ],
    results: [
      { value: '~800', label: 'geospatial searches per second across 10,000 listings, about 80 ms at p95' },
      { value: '10,000', label: 'messages over 500 concurrent connections, with no duplicates' },
      { value: '100', label: 'simulated deal conflicts, with no duplicate deals' },
    ],
    resultsNote: 'Measured in local load tests.',
  },
  {
    slug: 'chatroom',
    name: 'ChatRoom',
    date: 'November 2026',
    summary: 'Real-time group and private messaging with media sharing and read receipts.',
    image: chatroom,
    screens: [chatroom, chatroom2, chatroom3],
    alt: 'ChatRoom interface with sample messages in the public chat',
    imageNote: 'Shown with sample messages.',
    live: 'https://chat-app-wna9.onrender.com',
    source: 'https://github.com/ShivamUdiya44/chat-app',
    slowStart: true,
    stack: ['JavaScript', 'Node.js', 'Express.js', 'Socket.IO', 'MongoDB', 'Mongoose', 'HTML', 'CSS', 'Cloudinary', 'JWT'],
    overview:
      'People talk in a public room, find each other by username, send contact requests and move to private chats once a request is accepted.',
    built: [
      { title: 'Permission-controlled chats', text: 'Private conversations open only between accepted contacts.' },
      { title: 'Nothing gets lost', text: 'Persistent history, offline message delivery, read receipts and online status.' },
      { title: 'Media sharing', text: 'Images and videos are uploaded through Cloudinary.' },
      { title: 'Account security', text: 'JWT in HTTP-only cookies, with passwords hashed by bcrypt.' },
    ],
    results: [
      { value: '2,500', label: 'messages delivered with 100% success' },
      { value: '100', label: 'concurrent users with zero errors' },
      { value: '<10 ms', label: 'median latency' },
    ],
    resultsNote: 'Measured in local load tests.',
  },
]

export const skills = [
  { group: 'Languages', items: ['JavaScript', 'C++', 'Python'] },
  { group: 'Frontend', items: ['React.js', 'HTML', 'CSS', 'Tailwind CSS'] },
  { group: 'Backend', items: ['Node.js', 'Express.js', 'REST APIs', 'Socket.IO'] },
  { group: 'Databases', items: ['MongoDB', 'Mongoose'] },
  { group: 'Tools and integrations', items: ['Git', 'GitHub', 'Postman', 'Cloudinary', 'Nodemailer', 'Google Gemini API', 'OAuth 2.0', 'JWT'] },
]

export const fundamentals = ['Data Structures and Algorithms', 'Object-Oriented Programming', 'Database Management Systems', 'Operating Systems']

export const education = {
  school: 'IIT Kharagpur',
  degree: 'B.Tech. (Hons.) in Civil Engineering',
  detail: 'Class of 2028',
}

export const leadership = [
  {
    role: 'Head',
    org: "National Students' Space Challenge",
    place: 'IIT Kharagpur',
    stats: [
      { value: 600000, prefix: '₹', label: 'sponsorship secured from corporate partners' },
      { value: 140, suffix: '%', label: 'increase in fest participation, helped by college outreach' },
      { value: 25, label: 'teams mentored in rocketry and robotics' },
      { value: 4, label: 'college collaborations set up' },
    ],
  },
  {
    role: 'Senior Executive Member',
    org: "Space Technology Students' Society (SPATS)",
    place: 'Kalpana Chawla Space Technology Cell, IIT Kharagpur',
    stats: [
      { value: 200, suffix: '+', label: 'students at the Space Technology Awareness Camp I organised at Jadavpur University' },
      { value: 200, suffix: '+', label: 'participants in water rocketry and line-follower robotics sessions' },
    ],
    note: "Also coordinated Space Day with IIT Kharagpur's ISRO liaison.",
  },
]

export const beyond = [
  { title: 'Problem solving', text: 'More than 200 problems solved on LeetCode and Codeforces, covering trees, graphs, dynamic programming and more.', link: { href: 'https://codeforces.com/profile/The_Forces', label: 'Codeforces profile' } },
  { title: 'Teaching', text: 'NSS volunteer teaching underprivileged children in Talbagicha, near Kharagpur.' },
  { title: 'Mentoring', text: 'Mentor for JEE aspirants through Tharun Speaks.' },
  { title: 'Volleyball', text: 'Represented JCB Hall in the General Championship at IIT Kharagpur.' },
]

export const about = 'I study civil engineering at IIT Kharagpur and build web platforms from the database up: real-time features, search that stays fast under load, and data models that hold together when many people act at once.'

export const nav = [
  ['work', 'Work'],
  ['skills', 'Skills'],
  ['about', 'About'],
  ['leadership', 'Leadership'],
]
