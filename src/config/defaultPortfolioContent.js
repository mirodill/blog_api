const defaultPortfolioContent = {
  profile: {
    name: 'Mirodil Mavlonov',
    title: 'Frontend Developer',
    tagline: 'I build accessible, responsive, and interactive web applications.',
    cv_url: '',
    cv_storage_path: '',
    about: [
      "Hello! I'm Mirodil, a software developer focused on building modern, responsive, and user-friendly web applications.",
      'My core strength is in Frontend Development using React.js, TypeScript, and Tailwind CSS, turning ideas into clean and efficient interfaces.',
      'I also specialize in Data Analytics, working with data to extract insights, and currently, I am actively diving into Machine Learning (ML) to build intelligent digital solutions.',
      'Always eager to learn, explore new technologies, and improve my craft every single day.'
    ]
  },
  education: [
    {
      id: 'software-engineering',
      degree: 'Software Engineering',
      education_type: 'education',
      institution: 'University',
      institution_url: '',
      institution_logo_url: '',
      faculty: 'Software Engineering',
      start_year: 2024,
      end_year: '',
      start_date: '',
      end_date: '',
      period: '2024 – Present',
      study_duration: '',
      status: 'Student',
      gpa: '',
      description: 'Studying software engineering fundamentals, algorithms, data structures, database systems, backend development, and modern software architecture. Building practical experience in web development, API design, and scalable application development.',
      certificate_url: '',
      certificate_file_url: '',
      certificate_storage_path: '',
      skills: ['JavaScript', 'Python', 'Data Structures', 'Algorithms', 'Database Systems', 'Software Architecture'],
      learning_skills: []
    },
    {
      id: 'data-analytics-course',
      degree: 'Data Analytics & Machine Learning Course',
      education_type: 'course',
      institution: 'Course',
      institution_url: '',
      institution_logo_url: '',
      faculty: 'Data Analytics & Machine Learning',
      start_year: 2026,
      end_year: '',
      start_date: '',
      end_date: '',
      period: '2026 – Present',
      study_duration: '',
      status: 'Student',
      gpa: '',
      description: 'Learning data analysis workflows, data preprocessing, statistical analysis, visualization techniques, and machine learning fundamentals. Working with real-world datasets to extract insights and build predictive models.',
      certificate_url: '',
      certificate_file_url: '',
      certificate_storage_path: '',
      skills: ['Python', 'Pandas', 'NumPy', 'SQL', 'Data Cleaning', 'Data Visualization', 'Machine Learning'],
      learning_skills: []
    }
  ],
  skills: [
    {
      id: 'frontend',
      title: 'Frontend Development',
      description: 'Building modern, responsive and interactive user interfaces with modern frontend technologies.',
      skills: [
        { name: 'HTML5', level: 'Advanced' },
        { name: 'CSS3', level: 'Advanced' },
        { name: 'JavaScript (ES6+)', level: 'Advanced' },
        { name: 'TypeScript', level: 'Intermediate' },
        { name: 'React.js', level: 'Advanced' },
        { name: 'Next.js', level: 'Intermediate' },
        { name: 'Tailwind CSS', level: 'Advanced' },
        { name: 'SCSS', level: 'Intermediate' },
        { name: 'Framer Motion', level: 'Intermediate' }
      ]
    },
    {
      id: 'backend',
      title: 'Backend Development',
      description: 'Developing scalable APIs, server-side applications and database systems.',
      skills: [
        { name: 'Node.js', level: 'Intermediate' },
        { name: 'Express.js', level: 'Intermediate' },
        { name: 'REST API', level: 'Advanced' },
        { name: 'PostgreSQL', level: 'Intermediate' },
        { name: 'MongoDB', level: 'Basic' },
        { name: 'Prisma ORM', level: 'Intermediate' },
        { name: 'JWT Authentication', level: 'Intermediate' }
      ]
    },
    {
      id: 'data-analytics',
      title: 'Data Analytics',
      description: 'Cleaning, analyzing and visualizing data to generate meaningful insights.',
      skills: [
        { name: 'Python', level: 'Intermediate' },
        { name: 'Pandas', level: 'Intermediate' },
        { name: 'NumPy', level: 'Intermediate' },
        { name: 'Matplotlib', level: 'Intermediate' },
        { name: 'Seaborn', level: 'Intermediate' },
        { name: 'SQL', level: 'Intermediate' },
        { name: 'Excel', level: 'Intermediate' },
        { name: 'Power BI', level: 'Intermediate' },
        { name: 'Data Cleaning', level: 'Advanced' },
        { name: 'Data Visualization', level: 'Intermediate' },
        { name: 'Statistics', level: 'Intermediate' }
      ]
    },
    {
      id: 'machine-learning',
      title: 'Machine Learning',
      description: 'Building predictive models and understanding machine learning algorithms.',
      skills: [
        { name: 'Scikit-learn', level: 'Basic' },
        { name: 'Regression', level: 'Basic' },
        { name: 'Classification', level: 'Basic' },
        { name: 'Feature Engineering', level: 'Basic' },
        { name: 'Model Evaluation', level: 'Basic' }
      ]
    },
    {
      id: 'tools',
      title: 'Tools & Technologies',
      description: 'Development tools and professional workflow technologies.',
      skills: [
        { name: 'Git', level: 'Advanced' },
        { name: 'GitHub', level: 'Advanced' },
        { name: 'VS Code', level: 'Advanced' },
        { name: 'Linux / Ubuntu', level: 'Intermediate' },
        { name: 'Docker', level: 'Basic' },
        { name: 'Postman', level: 'Intermediate' },
        { name: 'Figma', level: 'Intermediate' },
        { name: 'Jupyter Notebook', level: 'Intermediate' }
      ]
    },
    {
      id: 'languages',
      title: 'Languages',
      description: 'Communication skills for working in international environments.',
      skills: [
        { name: 'Uzbek (Native)', level: 'Native' },
        { name: 'English (Intermediate)', level: 'B1-B2' },
        { name: 'Russian (Basic)', level: 'A2' }
      ]
    }
  ],
  contactInfo: [
    { id: 'email', icon: 'mail', label: 'Email', value: 'mirodil.dev@gmail.com', href: 'mailto:mirodil.dev@gmail.com' },
    { id: 'phone', icon: 'phone', label: 'Phone', value: '+998 93 421 16 23', href: 'tel:+998934211623' },
    { id: 'location', icon: 'location', label: 'Location', value: 'Tashkent, Uzbekistan', href: 'https://maps.google.com/?q=Tashkent,Uzbekistan' }
  ],
  socialLinks: [
    { id: 'github', name: 'GitHub', icon: 'github', url: 'https://github.com/mirodill', isExternal: true },
    { id: 'linkedin', name: 'LinkedIn', icon: 'linkedin', url: 'https://www.linkedin.com/in/mirodil-mavlonov-34180128b/', isExternal: true },
    { id: 'telegram', name: 'Telegram', icon: 'telegram', url: 'https://t.me/mirodil_o1', isExternal: true },
    { id: 'youtube', name: 'YouTube', icon: 'youtube', url: 'https://www.youtube.com/@mirodil_mavlonov', isExternal: true },
    { id: 'instagram', name: 'Instagram', icon: 'instagram', url: 'https://instagram.com/mirodil_uz', isExternal: true },
    { id: 'email-social', name: 'Email', icon: 'email', url: 'mailto:mirodil.dev@gmail.com', isExternal: false }
  ]
};

export default defaultPortfolioContent;
